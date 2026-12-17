// Seeded discrete-event batching simulation. No Zod here, so a Web Worker can load it cheaply.
// Callers validate inputs first (see batching.ts). Time is simulated milliseconds, not wall-clock time.
import { randomInt, seededRandom } from './random.ts';

export type BatchPolicy = 'static' | 'dynamic' | 'continuous';
export const BATCH_POLICIES: readonly BatchPolicy[] = ['static', 'dynamic', 'continuous'];
/** Hard cap on processed events per policy, so no input can run forever. */
export const MAX_BATCH_EVENTS = 200_000;

export type WorkloadRequest = { arrivalMs: number; promptTokens: number; outputTokens: number };
export type BatchParams = {
  seed: number; requestCount: number; arrivalRatePerSecond: number;
  promptMin: number; promptMax: number; outputMin: number; outputMax: number; maxRequestTokens: number;
  maxBatchSize: number; batchTimeoutMs: number; queueCapacity: number; queueTimeoutMs: number;
  iterationOverheadMs: number; prefillMsPerToken: number; decodeMsPerToken: number;
  warmUpMs: number; horizonMs: number;
  /** Optional fixed workload that replaces the seeded one. */
  requests?: readonly WorkloadRequest[];
};
export type DropReason = 'oversized' | 'queue full' | 'timeout';
export type RequestRecord = {
  id: number; arrivalMs: number; promptTokens: number; outputTokens: number;
  status: 'not arrived' | 'queued' | 'running' | 'completed' | 'dropped'; dropReason: DropReason | null;
  startMs: number | null; firstTokenMs: number | null; finishMs: number | null; emitted: number;
};
export type Stats = { count: number; mean: number; p50: number; p95: number; max: number } | null;
export type BatchPolicyResult = {
  policy: BatchPolicy; stopReason: 'complete' | 'horizon' | 'event limit'; endMs: number; events: number;
  submitted: number; completed: number; queued: number; running: number; dropped: number; notReached: number;
  droppedBy: Record<DropReason, number>;
  windowMs: number; completedInWindow: number; requestsPerSecond: number | null; tokensPerSecond: number | null; utilization: number | null;
  latency: Stats; timeToFirstToken: Stats; queueWait: Stats; latencyHistogram: readonly { fromMs: number; toMs: number; count: number }[];
  timeline: readonly (readonly [number, number, number])[];
  requests: readonly RequestRecord[];
};

/** Arrivals follow a seeded Poisson process (exponential gaps); lengths are uniform whole numbers. */
export function generateWorkload(p: BatchParams): WorkloadRequest[] {
  if (p.requests) return [...p.requests].map(r => ({ ...r })).sort((a, b) => a.arrivalMs - b.arrivalMs);
  const random = seededRandom(p.seed);
  let time = 0;
  return Array.from({ length: p.requestCount }, () => {
    time += -Math.log(1 - random()) / p.arrivalRatePerSecond * 1000;
    return { arrivalMs: time, promptTokens: randomInt(random, p.promptMin, p.promptMax), outputTokens: randomInt(random, p.outputMin, p.outputMax) };
  });
}

/** Nearest-rank percentile of a sorted list. */
const percentile = (sorted: readonly number[], q: number) => sorted[Math.max(0, Math.ceil(q * sorted.length) - 1)];
function stats(values: number[]): Stats {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return { count: sorted.length, mean: sorted.reduce((a, b) => a + b, 0) / sorted.length, p50: percentile(sorted, 0.5), p95: percentile(sorted, 0.95), max: sorted.at(-1)! };
}

export function createBatchSimulation(p: BatchParams, policy: BatchPolicy) {
  const reqs: RequestRecord[] = generateWorkload(p).filter(w => w.arrivalMs <= p.horizonMs).map((w, i) => ({
    id: i + 1, ...w, status: 'not arrived', dropReason: null, startMs: null, firstTokenMs: null, finishMs: null, emitted: 0 }));
  let now = 0, nextArrival = 0, events = 0, busyMs = 0;
  let stop: BatchPolicyResult['stopReason'] | null = null;
  const queue: RequestRecord[] = [];
  let batch: RequestRecord[] = [];
  let iteration: { endMs: number; costMs: number } | null = null;
  const timeline: [number, number, number][] = [[0, 0, 0]];
  const tokenEvents: [number, number][] = [];
  const runningCount = () => batch.filter(r => r.status === 'running').length;

  const arrive = (r: RequestRecord) => {
    if (r.promptTokens + r.outputTokens > p.maxRequestTokens) { r.status = 'dropped'; r.dropReason = 'oversized'; }
    else if (queue.length >= p.queueCapacity) { r.status = 'dropped'; r.dropReason = 'queue full'; }
    else { r.status = 'queued'; queue.push(r); }
  };
  const dropTimeouts = () => {
    while (p.queueTimeoutMs > 0 && queue.length && queue[0].arrivalMs + p.queueTimeoutMs <= now) {
      const r = queue.shift()!; r.status = 'dropped'; r.dropReason = 'timeout';
    }
  };
  const take = (count: number) => { for (const r of queue.splice(0, count)) { r.status = 'running'; r.startMs = now; batch.push(r); } };
  const admit = () => {
    if (policy === 'continuous') { take(p.maxBatchSize - batch.length); return; }
    if (batch.length > 0 || queue.length === 0) return;
    const noMoreArrivals = nextArrival >= reqs.length;
    const timerDue = policy === 'dynamic' && now >= queue[0].arrivalMs + p.batchTimeoutMs;
    if (queue.length >= p.maxBatchSize || noMoreArrivals || timerDue) take(p.maxBatchSize);
  };
  /** Cost = overhead + prefill cost per prompt token of newly admitted requests + decode cost per request already generating. */
  const startIteration = () => {
    const running = batch.filter(r => r.status === 'running');
    if (!running.length) return;
    const prefillTokens = running.filter(r => r.emitted === 0).reduce((sum, r) => sum + r.promptTokens, 0);
    const decoding = running.filter(r => r.emitted > 0).length;
    const costMs = p.iterationOverheadMs + p.prefillMsPerToken * prefillTokens + p.decodeMsPerToken * decoding;
    iteration = { endMs: now + costMs, costMs };
  };
  const endIteration = () => {
    let tokens = 0;
    for (const r of batch) {
      if (r.status !== 'running') continue;
      r.emitted += 1; tokens += 1;
      if (r.emitted === 1) r.firstTokenMs = now;
      if (r.emitted === r.outputTokens) { r.status = 'completed'; r.finishMs = now; }
    }
    tokenEvents.push([now, tokens]);
    busyMs += iteration!.costMs;
    iteration = null;
    // Continuous batching frees a slot at once; static and dynamic hold slots until the whole batch is done.
    batch = policy === 'continuous' ? batch.filter(r => r.status === 'running') : runningCount() ? batch : [];
  };

  function advance(maxEvents: number): boolean {
    let budget = maxEvents;
    while (!stop && budget > 0) {
      const candidates: number[] = [];
      if (iteration) candidates.push(iteration.endMs);
      if (nextArrival < reqs.length) candidates.push(reqs[nextArrival].arrivalMs);
      if (p.queueTimeoutMs > 0 && queue.length) candidates.push(queue[0].arrivalMs + p.queueTimeoutMs);
      if (policy === 'dynamic' && !batch.length && queue.length) candidates.push(queue[0].arrivalMs + p.batchTimeoutMs);
      if (!candidates.length) { stop = 'complete'; break; }
      const t = Math.min(...candidates);
      if (t > p.horizonMs) { now = p.horizonMs; stop = 'horizon'; break; }
      if (t < now) throw new Error('Simulated time went backwards');
      now = t;
      events += 1; budget -= 1;
      if (iteration && iteration.endMs <= now) endIteration();
      while (nextArrival < reqs.length && reqs[nextArrival].arrivalMs <= now) { arrive(reqs[nextArrival++]); events += 1; budget -= 1; }
      dropTimeouts();
      if (!iteration) { admit(); startIteration(); }
      const last = timeline.at(-1)!;
      if (last[1] !== queue.length || last[2] !== runningCount()) timeline.push([now, queue.length, runningCount()]);
      if (events >= MAX_BATCH_EVENTS) stop = 'event limit';
    }
    return stop !== null;
  }

  function result(): BatchPolicyResult {
    const arrived = reqs.slice(0, nextArrival);
    const count = (status: RequestRecord['status']) => arrived.filter(r => r.status === status).length;
    const droppedBy = { oversized: 0, 'queue full': 0, timeout: 0 } as Record<DropReason, number>;
    arrived.forEach(r => { if (r.dropReason) droppedBy[r.dropReason] += 1; });
    const windowMs = now - p.warmUpMs;
    const measured = arrived.filter(r => r.status === 'completed' && r.arrivalMs >= p.warmUpMs);
    const latencies = measured.map(r => r.finishMs! - r.arrivalMs);
    const maxLatency = Math.max(0, ...latencies);
    const width = maxLatency / 10 || 1;
    const completedInWindow = arrived.filter(r => r.finishMs !== null && r.finishMs >= p.warmUpMs).length;
    const tokensInWindow = tokenEvents.filter(([t]) => t >= p.warmUpMs).reduce((sum, [, n]) => sum + n, 0);
    const every = Math.ceil(timeline.length / 300);
    return {
      policy, stopReason: stop ?? 'event limit', endMs: now, events,
      submitted: arrived.length, completed: count('completed'), queued: count('queued'), running: count('running'), dropped: count('dropped'),
      notReached: reqs.length - arrived.length, droppedBy,
      windowMs: Math.max(0, windowMs), completedInWindow,
      requestsPerSecond: windowMs > 0 ? completedInWindow / (windowMs / 1000) : null,
      tokensPerSecond: windowMs > 0 ? tokensInWindow / (windowMs / 1000) : null,
      utilization: now > 0 ? Math.min(1, busyMs / now) : null,
      latency: stats(latencies), timeToFirstToken: stats(measured.map(r => r.firstTokenMs! - r.arrivalMs)), queueWait: stats(measured.map(r => r.startMs! - r.arrivalMs)),
      latencyHistogram: latencies.length ? Array.from({ length: 10 }, (_, i) => ({ fromMs: i * width, toMs: (i + 1) * width,
        count: latencies.filter(l => (i === 9 ? l >= i * width : l >= i * width && l < (i + 1) * width)).length })) : [],
      timeline: timeline.filter((_, i) => i % every === 0 || i === timeline.length - 1),
      requests: reqs.map(r => ({ ...r }))
    };
  }
  return { advance, result, events: () => events };
}
