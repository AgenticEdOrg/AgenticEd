import { useEffect, useRef, useState } from 'react';
import { batchingLimits, BatchingInputSchema, policyDefinitions } from '@agenticed/experiment-core';
import type { BatchingInput } from '@agenticed/experiment-core';
import type { BatchPolicyResult, Stats } from '@agenticed/experiment-core/batching-engine';
import { batchingExperiment } from '@agenticed/experiment-registry';
import { BarList, DataTable, LineChart, SelectControl } from '@agenticed/visualization';
import { count, ExperimentFrame, FieldGrid, toNumbers, useTextFields, ValidationMessage, G } from './ExperimentFrame';
import type { WorkerReply, WorkerRequest } from './batching.worker';

const defaults = batchingExperiment.defaultParameters as BatchingInput;
const ms = (v: number) => v >= 1000 ? `${(v / 1000).toFixed(2)} s` : `${v.toFixed(1)} ms`;
const stat = (s: Stats, key: 'p50' | 'p95') => s ? ms(s[key]) : 'n/a';
const rate = (v: number | null, digits = 3) => v === null ? 'n/a' : v.toPrecision(digits);
const workloadFields = [{ key: 'seed', label: 'Seed' }, { key: 'requestCount', label: 'Requests' }, { key: 'arrivalRatePerSecond', label: 'Arrival rate' },
  { key: 'promptMin', label: 'Shortest prompt' }, { key: 'promptMax', label: 'Longest prompt' }, { key: 'outputMin', label: 'Shortest output' },
  { key: 'outputMax', label: 'Longest output' }, { key: 'maxRequestTokens', label: 'Largest allowed request' }] as const;
const schedulerFields = [{ key: 'maxBatchSize', label: 'Batch size' }, { key: 'batchTimeoutMs', label: 'Batch timeout (dynamic)' },
  { key: 'queueCapacity', label: 'Queue capacity' }, { key: 'queueTimeoutMs', label: 'Queue timeout' }] as const;
const costFields = [{ key: 'iterationOverheadMs', label: 'Overhead per iteration' }, { key: 'prefillMsPerToken', label: 'Prefill cost' },
  { key: 'decodeMsPerToken', label: 'Decode cost' }, { key: 'warmUpMs', label: 'Warm-up (excluded)' }, { key: 'horizonMs', label: 'Simulation horizon' }] as const;
const decimals = ['arrivalRatePerSecond', 'batchTimeoutMs', 'queueTimeoutMs', 'iterationOverheadMs', 'prefillMsPerToken', 'decodeMsPerToken', 'warmUpMs', 'horizonMs'] as const;
const stopText = { complete: 'all requests handled', horizon: 'stopped at horizon', 'event limit': 'stopped at event cap' } as const;

type RunState = { status: 'idle' } | { status: 'running'; id: number; policy: string; events: number } | { status: 'cancelled' } | { status: 'error'; message: string };

export default function BatchingExperiment() {
  const { fields, set, merge, reset } = useTextFields<BatchingInput>(defaults);
  const [results, setResults] = useState<{ key: string; data: BatchPolicyResult[] } | null>(null);
  const [run, setRun] = useState<RunState>({ status: 'idle' });
  const [selected, setSelected] = useState('continuous');
  const worker = useRef<Worker | null>(null);
  const nextId = useRef(0);
  const parsed = BatchingInputSchema.safeParse(toNumbers(fields));
  const key = parsed.success ? JSON.stringify(parsed.data) : '';

  const start = () => {
    if (!parsed.success || !worker.current) return;
    const id = ++nextId.current;
    const runKey = key;
    worker.current.onmessage = (event: MessageEvent<WorkerReply>) => {
      const reply = event.data;
      if (reply.id !== id) return;
      if (reply.type === 'progress') setRun({ status: 'running', id, policy: reply.policy, events: reply.events });
      else if (reply.type === 'done') { setResults({ key: runKey, data: reply.results }); setRun({ status: 'idle' }); }
      else if (reply.type === 'cancelled') setRun({ status: 'cancelled' });
      else setRun({ status: 'error', message: reply.message });
    };
    setRun({ status: 'running', id, policy: 'static', events: 0 });
    worker.current.postMessage({ type: 'run', id, params: parsed.data } satisfies WorkerRequest);
  };
  const cancel = () => { if (run.status === 'running') worker.current?.postMessage({ type: 'cancel', id: run.id } satisfies WorkerRequest); };

  useEffect(() => {
    worker.current = new Worker(new URL('./batching.worker.ts', import.meta.url), { type: 'module' });
    start(); // first run with the default inputs
    return () => { worker.current?.terminate(); worker.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const data = results?.data ?? [];
  const stale = results !== null && results.key !== key;
  const focus = data.find(r => r.policy === selected) ?? data[0];
  const running = run.status === 'running';
  return <ExperimentFrame experiment={batchingExperiment} scenario={{ schema: BatchingInputSchema, current: parsed.success ? parsed.data : null,
    summary: () => results && !stale ? results.data.map(r => [`${r.policy}: completed / p95 latency`, `${r.completed} / ${stat(r.latency, 'p95')}`] as const) : [],
    apply: ({ requests, ...p }) => { if (requests) return 'This file has a fixed request list. This page only shows seeded workloads, so it was not loaded.'; merge(p); return null; } }} eyebrow="BATCHING · ADVANCED · SIMULATION" title={<>Batching <em>and queues.</em></>}
    lead={<>The same seeded stream of requests goes through three schedulers that form a <G k="batch">batch</G> in different ways. Watch who waits, who finishes, and who is dropped.</>}
    why={<>How a server groups requests decides how long people wait (<G k="p95">p95 latency</G>) and how much work it finishes per second (<G k="throughput">throughput</G>).</>}
    challenge={{ question: 'With the default inputs, which scheduler has the lowest 95th-percentile latency?', hint: 'Think about a short request stuck behind a long one in the same batch. Then check the p95 column below.', learned: 'Continuous batching lets finished requests leave and queued ones join at every step, so short requests are not held back by long ones. Here that gives the lowest p95 latency.', answers: [
      { label: 'Continuous', correct: true, feedback: 'Yes. With the default inputs, continuous batching has the lowest p95 latency in the table below: a finished request leaves at once and a queued one joins.' },
      { label: 'Static', correct: false, feedback: 'Not with the default inputs. Static batching waits to fill a batch and holds every slot until the longest request in it is done. Compare the p95 column.' },
      { label: 'Dynamic', correct: false, feedback: 'Not with the default inputs. Dynamic batching stops waiting after a timeout, but still holds slots until the whole batch is done. Compare the p95 column.' }] }}>
    <div className="experiment-layout wide-controls">
      <section className="panel" aria-labelledby="controls-title"><span className="step-label">CHANGE</span><h2 id="controls-title">Workload, scheduler, costs</h2>
        <h3>Workload (seeded, illustrative)</h3>
        <FieldGrid fields={fields} set={set} items={workloadFields} limits={batchingLimits} decimals={decimals} />
        <h3>Scheduler</h3>
        <FieldGrid fields={fields} set={set} items={schedulerFields} limits={batchingLimits} decimals={decimals} />
        <h3>Costs and measuring window (example values, not a real device)</h3>
        <FieldGrid fields={fields} set={set} items={costFields} limits={batchingLimits} decimals={decimals} />
        <div className="button-row">
          <button onClick={start} disabled={!parsed.success || running}>Run simulation</button>
          <button onClick={cancel} disabled={!running}>Cancel</button>
          <button className="text-button" onClick={() => reset()} disabled={running}>Reset inputs</button>
        </div>
        <p className="status-note" role="status" data-testid="run-status">{
          running ? `Running ${run.policy} batching… ${count(run.events)} events so far.`
          : run.status === 'cancelled' ? 'Run cancelled. Earlier results (if any) are unchanged.'
          : run.status === 'error' ? `The simulation stopped with an error: ${run.message}`
          : results ? 'Run finished.' : 'Not run yet.'}</p>
      </section>
      <section className="panel" aria-labelledby="results-title"><div className="section-top"><h2 id="results-title">Simulated results</h2><span className="live-label">Simulation, not a measurement</span></div>
        {!parsed.success && <ValidationMessage issues={parsed.error.issues} />}
        {stale && <p className="status-note" data-testid="stale-note">Inputs changed. These results are from the previous run; press Run simulation to update them.</p>}
        {data.length > 0 && <>
          <DataTable caption="Per-policy results · latency in simulated time, rates after warm-up" columns={['Policy', 'Completed', 'Dropped', 'Queued at end', 'Running at end', 'p50 latency', 'p95 latency', 'p50 first token', 'Requests/s', 'Tokens/s', 'Busy share', 'Stopped because']}
            rows={data.map(r => [r.policy, r.completed, r.dropped, r.queued, r.running, stat(r.latency, 'p50'), stat(r.latency, 'p95'), stat(r.timeToFirstToken, 'p50'), rate(r.requestsPerSecond), rate(r.tokensPerSecond, 4), r.utilization === null ? 'n/a' : `${(r.utilization * 100).toFixed(1)}%`, stopText[r.stopReason]])} />
          <p className="table-note" data-testid="conservation">{data.map(r => `${r.policy}: ${r.submitted} arrived = ${r.completed} completed + ${r.dropped} dropped + ${r.queued} queued + ${r.running} running${r.submitted === r.completed + r.dropped + r.queued + r.running ? ' ✓' : ' ✗ (mismatch)'}`).join(' · ')}. {data[0].notReached} requests had not arrived by the horizon.</p>
          <p className="table-note">Drops · {data.map(r => `${r.policy}: ${r.droppedBy.oversized} too large, ${r.droppedBy['queue full']} queue full, ${r.droppedBy.timeout} timed out`).join(' · ')}.</p>
        </>}
      </section>
    </div>
    {data.length > 0 && focus && <section className="panel mathematics" aria-labelledby="detail-title"><span className="step-label">EXPLAIN</span><h2 id="detail-title">Inside one run</h2>
      <LineChart label="Queue length over simulated time for each policy" xLabel="simulated ms" yLabel="Requests waiting in the queue" series={data.map(r => ({ name: r.policy, points: r.timeline.map(([t, q]) => [t, q] as const) }))} />
      <details><summary>Queue length table</summary>
        <DataTable caption="Queue length samples · simulated ms" columns={['Policy', 'Time', 'Queued', 'Running']} rows={data.flatMap(r => r.timeline.filter((_, i) => i % Math.ceil(r.timeline.length / 20) === 0).map(([t, q, n]) => [r.policy, ms(t), q, n]))} /></details>
      <SelectControl label="Policy to inspect" value={focus.policy} onChange={setSelected} options={data.map(r => ({ value: r.policy, label: r.policy }))} />
      <BarList label={`Latency histogram for ${focus.policy} batching`} rows={focus.latencyHistogram.map(b => ({ name: `${ms(b.fromMs)}–${ms(b.toMs)}`, value: b.count, text: `${b.count} requests` }))} />
      <details><summary>Requests for {focus.policy} batching (first 50)</summary>
        <DataTable caption={`Request records · ${focus.policy}`} columns={['ID', 'Arrival', 'Prompt', 'Output', 'Status', 'Start', 'First token', 'Finish']}
          rows={focus.requests.slice(0, 50).map(r => [r.id, ms(r.arrivalMs), r.promptTokens, r.outputTokens, r.dropReason ? `dropped (${r.dropReason})` : r.status, r.startMs === null ? '—' : ms(r.startMs), r.firstTokenMs === null ? '—' : ms(r.firstTokenMs), r.finishMs === null ? '—' : ms(r.finishMs)])} /></details>
      <div className="formula">iteration time = overhead + prefill cost × prompt tokens of new requests + decode cost × requests already generating</div>
      <div className="formula">latency = finish − arrival · first-token time = first token − arrival · percentiles use the nearest-rank method</div>
      <ul>{Object.values(policyDefinitions).map(text => <li key={text}>{text}</li>)}</ul>
    </section>}
  </ExperimentFrame>;
}
