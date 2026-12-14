import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runBatching, BatchingInputSchema, createBatchSimulation, MAX_BATCH_EVENTS } from '@agenticed/experiment-core';
import type { BatchPolicyResult } from '@agenticed/experiment-core';
import { batchingExperiment } from '@agenticed/experiment-registry';

const base = batchingExperiment.defaultParameters as Record<string, unknown>;
// Every iteration costs exactly 1 ms, so hand traces are easy.
const unit = { ...base, iterationOverheadMs: 1, prefillMsPerToken: 0, decodeMsPerToken: 0, warmUpMs: 0, horizonMs: 100_000, queueTimeoutMs: 0, queueCapacity: 500 };
const finishes = (r: BatchPolicyResult) => r.requests.map(x => x.finishMs);
const byPolicy = (input: unknown) => Object.fromEntries(runBatching(input).map(r => [r.policy, r]));
const conserve = (r: BatchPolicyResult) => assert.equal(r.submitted, r.completed + r.queued + r.running + r.dropped, `${r.policy} conservation`);

test('batching: hand trace where continuous batching refills a freed slot', () => {
  // A needs 4 tokens, B and C need 1. Batch size 2, all arrive at 0 ms.
  const r = byPolicy({ ...unit, maxBatchSize: 2, requests: [{ arrivalMs: 0, promptTokens: 1, outputTokens: 4 }, { arrivalMs: 0, promptTokens: 1, outputTokens: 1 }, { arrivalMs: 0, promptTokens: 1, outputTokens: 1 }] });
  assert.deepEqual(finishes(r.static), [4, 1, 5]);      // C waits for A to finish the whole batch
  assert.deepEqual(finishes(r.dynamic), [4, 1, 5]);
  assert.deepEqual(finishes(r.continuous), [4, 1, 2]);  // C takes B's slot at 1 ms
});

test('batching: hand trace where dynamic batching starts early after its timeout', () => {
  // A arrives at 0 ms, B at 10 ms, batch size 2, dynamic timeout 3 ms.
  const r = byPolicy({ ...unit, maxBatchSize: 2, batchTimeoutMs: 3, requests: [{ arrivalMs: 0, promptTokens: 1, outputTokens: 1 }, { arrivalMs: 10, promptTokens: 1, outputTokens: 1 }] });
  assert.deepEqual(finishes(r.static), [11, 11]);       // waits for a full batch
  // A starts alone at 3 ms. B arrives at 10 ms as the last request, so it starts at once (no 3 ms wait).
  assert.deepEqual(finishes(r.dynamic), [4, 11]);
  assert.deepEqual(finishes(r.continuous), [1, 11]);
});

test('batching: iteration cost formula (overhead + prefill per token + decode per request)', () => {
  const r = runBatching({ ...unit, iterationOverheadMs: 2, prefillMsPerToken: 0.5, decodeMsPerToken: 1, requests: [{ arrivalMs: 0, promptTokens: 10, outputTokens: 2 }] })[0];
  // First iteration: 2 + 0.5 * 10 = 7 ms -> first token at 7. Second: 2 + 1 * 1 = 3 ms -> done at 10.
  assert.equal(r.requests[0].firstTokenMs, 7);
  assert.equal(r.requests[0].finishMs, 10);
  assert.equal(r.utilization, 1);
});

test('batching: oversized, queue-full and timeout drops are explicit', () => {
  const r = byPolicy({ ...unit, maxRequestTokens: 10, maxBatchSize: 1, queueCapacity: 1, queueTimeoutMs: 5, requests: [
    { arrivalMs: 0, promptTokens: 8, outputTokens: 8 },   // 16 tokens > 10: oversized
    { arrivalMs: 0, promptTokens: 1, outputTokens: 9 },   // runs for 9 ms
    { arrivalMs: 1, promptTokens: 1, outputTokens: 1 },   // queued, then times out at 6 ms
    { arrivalMs: 2, promptTokens: 1, outputTokens: 1 }] }); // queue is full: dropped
  for (const policy of ['static', 'dynamic', 'continuous']) {
    assert.deepEqual(r[policy].droppedBy, { oversized: 1, 'queue full': 1, timeout: 1 }, policy);
    assert.equal(r[policy].completed, 1);
    conserve(r[policy]);
  }
});

test('batching: conservation, monotonic records and nonnegative waits for 25 seeds', () => {
  for (let seed = 0; seed < 25; seed++) {
    for (const r of runBatching({ ...base, seed, requestCount: 120, arrivalRatePerSecond: 2 + seed, queueCapacity: 20, queueTimeoutMs: seed % 2 ? 3000 : 0, horizonMs: 30_000 })) {
      conserve(r);
      assert.equal(r.submitted + r.notReached, r.requests.length);
      for (const x of r.requests) {
        const times = [x.arrivalMs, x.startMs, x.firstTokenMs, x.finishMs].filter((t): t is number => t !== null);
        times.forEach((t, i) => i && assert.ok(t >= times[i - 1], `${r.policy} request ${x.id} times out of order`));
        assert.ok(x.finishMs === null || x.finishMs <= r.endMs);
      }
      for (const [i, point] of r.timeline.entries()) if (i) assert.ok(point[0] >= r.timeline[i - 1][0]);
      if (r.queueWait) assert.ok(r.queueWait.p50 >= 0 && r.queueWait.max >= r.queueWait.p95);
    }
  }
});

test('batching: identical seed replays identically and all policies share one workload', () => {
  const a = runBatching(base), b = runBatching(base);
  assert.deepEqual(a, b);
  const arrivals = a.map(r => r.requests.map(x => [x.arrivalMs, x.promptTokens, x.outputTokens]));
  assert.deepEqual(arrivals[0], arrivals[1]);
  assert.deepEqual(arrivals[0], arrivals[2]);
  assert.notDeepEqual(runBatching({ ...base, seed: 43 })[0].requests[0], a[0].requests[0]);
});

test('batching: warm-up and horizon windows report unfinished work honestly', () => {
  const r = runBatching({ ...base, horizonMs: 5000, warmUpMs: 1000 })[2];
  assert.equal(r.stopReason, 'horizon');
  assert.equal(r.endMs, 5000);
  assert.equal(r.windowMs, 4000);
  assert.ok(r.queued + r.running > 0, 'some work should still be unfinished at the horizon');
  // Latency statistics only include completed requests that arrived after warm-up.
  assert.equal(r.latency?.count ?? 0, r.requests.filter(x => x.status === 'completed' && x.arrivalMs >= 1000).length);
  conserve(r);
});

test('batching: event limit stops oversized work and still conserves requests', () => {
  const sim = createBatchSimulation(BatchingInputSchema.parse({ ...base, requestCount: 500, arrivalRatePerSecond: 1000, promptMin: 1, promptMax: 1, outputMin: 4000, outputMax: 4000,
    maxBatchSize: 1, queueCapacity: 500, queueTimeoutMs: 0, horizonMs: 3_600_000, iterationOverheadMs: 0.001, decodeMsPerToken: 0, prefillMsPerToken: 0 }), 'static');
  let chunks = 0;
  while (!sim.advance(10_000)) chunks += 1;
  const r = sim.result();
  assert.equal(r.stopReason, 'event limit');
  assert.ok(r.events >= MAX_BATCH_EVENTS && r.events < MAX_BATCH_EVENTS + 600);
  assert.ok(chunks >= 19);
  conserve(r);
});

test('batching: rejects inputs beyond the caps or inconsistent ranges', () => {
  for (const change of [{ requestCount: 501 }, { promptMax: 4097 }, { maxRequestTokens: 5000 }, { maxBatchSize: 0 }, { arrivalRatePerSecond: 0 },
    { promptMin: 50, promptMax: 10 }, { outputMin: 50, outputMax: 10 }, { warmUpMs: 9e5, horizonMs: 1e5 }, { seed: -1 }, { extra: 1 }]) {
    assert.equal(BatchingInputSchema.safeParse({ ...base, ...change }).success, false, JSON.stringify(change));
  }
});
