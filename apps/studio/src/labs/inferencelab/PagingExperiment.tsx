import { useEffect, useMemo, useState } from 'react';
import { advancePaging, createPagingState, headComparison, pagingLimits, pagingTotals, PagingInputSchema, BYTES_PER_MIB } from '@agenticed/experiment-core';
import type { PagingInput, PagingState } from '@agenticed/experiment-core';
import { pagingExperiment } from '@agenticed/experiment-registry';
import { DataTable, LineChart, SelectControl } from '@agenticed/visualization';
import { count, ExperimentFrame, FieldGrid, toNumbers, useTextFields, ValidationMessage, G } from './ExperimentFrame';

const defaults = pagingExperiment.defaultParameters as PagingInput;
const workloadFields = [{ key: 'seed', label: 'Seed' }, { key: 'requestCount', label: 'Requests' }, { key: 'maxPromptTokens', label: 'Longest prompt' }, { key: 'maxOutputTokens', label: 'Longest output' }, { key: 'arrivalSpread', label: 'Arrivals spread over' }] as const;
const poolFields = [{ key: 'blockSize', label: 'Block size' }, { key: 'capacityBlocks', label: 'Blocks in pool' }] as const;
const modelFields = [{ key: 'layers', label: 'Layers' }, { key: 'attentionHeads', label: 'Attention heads' }, { key: 'gqaKvHeads', label: 'GQA KV heads' }, { key: 'headDim', label: 'Head dimension' }] as const;
type Point = { step: number; logical: number; allocated: number };

export default function PagingExperiment() {
  const { fields, set, merge, reset } = useTextFields<PagingInput>(defaults);
  const parsed = PagingInputSchema.safeParse(toNumbers(fields));
  const key = parsed.success ? JSON.stringify(parsed.data) : '';
  const start = useMemo(() => parsed.success ? createPagingState(parsed.data) : null, [key]);
  const [state, setState] = useState<PagingState | null>(start);
  const [history, setHistory] = useState<Point[]>([]);
  const [playing, setPlaying] = useState(false);
  // New inputs start a new run from step 0.
  useEffect(() => { setState(start); setHistory([]); setPlaying(false); }, [start]);
  const advance = (current: PagingState) => {
    const next = advancePaging(current);
    const totals = pagingTotals(next);
    setHistory(points => [...points, { step: next.step, logical: totals.logicalTokens, allocated: totals.allocatedTokens }]);
    setState(next);
    if (next.done) setPlaying(false);
  };
  useEffect(() => {
    if (!playing || !state || state.done) return;
    const timer = window.setTimeout(() => advance(state), 250);
    return () => window.clearTimeout(timer);
  }, [playing, state]);
  const runToEnd = () => { if (!state) return; let current = state; const points: Point[] = []; while (!current.done) { current = advancePaging(current); const t = pagingTotals(current); points.push({ step: current.step, logical: t.logicalTokens, allocated: t.allocatedTokens }); } setHistory(h => [...h, ...points]); setState(current); setPlaying(false); };
  const totals = state ? pagingTotals(state) : null;
  const owners = new Map<number, { index: number; id: string; partial: boolean }>();
  state?.requests.forEach((request, index) => request.blocks.forEach((block, i) => owners.set(block, { index, id: request.id, partial: i === request.blocks.length - 1 && request.tokens % state.blockSize !== 0 })));
  const heads = parsed.success && totals ? headComparison(parsed.data, totals.logicalTokens) : [];
  return <ExperimentFrame experiment={pagingExperiment} scenario={{ schema: PagingInputSchema, current: parsed.success ? parsed.data : null,
    apply: ({ requests, ...p }) => { if (requests) return 'This file has a fixed request list. This page only shows seeded workloads, so it was not loaded.'; merge(p); return null; } }} eyebrow="KV CACHE · INTERMEDIATE · SEEDED SIMULATION" title={<>KV cache growth <em>and paging.</em></>}
    lead={<>Each request saves notes (its <G k="kv-cache">KV cache</G>) for every <G k="token">token</G>. Memory is handed out in fixed-size <G k="block">blocks</G>, like pages in a notebook. Step through and watch.</>}
    why={<>Memory that is handed out but not used (<G k="fragmentation">fragmentation</G>) means fewer requests fit at once. Paging keeps that waste to part of one block per request.</>}
    challenge={{ question: 'A request has 17 tokens and blocks hold 16. How many token slots does it take?', hint: 'A block cannot be shared between requests, and a request only gets whole blocks.', learned: 'Memory comes in whole blocks, so a request’s last block is often partly empty. Smaller blocks waste less but need more bookkeeping.', answers: [
      { label: '17 slots', correct: false, feedback: 'Not quite. The 17th token needs a whole new block, so 32 slots are taken and 15 stay unused.' },
      { label: '32 slots', correct: true, feedback: 'Yes. Two blocks of 16. The 15 empty slots in the second block are unused capacity (internal fragmentation).' }] }}>
    <div className="experiment-layout wide-controls">
      <section className="panel" aria-labelledby="controls-title"><span className="step-label">CHANGE</span><h2 id="controls-title">Workload and pool</h2>
        <FieldGrid fields={fields} set={set} items={workloadFields} limits={pagingLimits} />
        <FieldGrid fields={fields} set={set} items={poolFields} limits={pagingLimits} />
        <h3>Model shape for the byte comparison</h3><FieldGrid fields={fields} set={set} items={modelFields} limits={pagingLimits} />
        <SelectControl label="Bytes per cache element" value={fields.bytesPerElement} onChange={value => set('bytesPerElement', value)} options={[['4', '4 bytes'], ['2', '2 bytes'], ['1', '1 byte']].map(([value, label]) => ({ value, label }))} />
        <button className="text-button" onClick={reset}>Reset experiment</button>
      </section>
      <section className="panel" aria-labelledby="results-title"><div className="section-top"><h2 id="results-title">Block pool</h2><span className="live-label">Simulated locally</span></div>
        {state && totals && parsed.success ? <>
          <div className="button-row" role="group" aria-label="Simulation controls">
            <button onClick={() => setPlaying(!playing)} disabled={state.done}>{playing ? 'Pause' : 'Play'}</button>
            <button onClick={() => advance(state)} disabled={state.done || playing}>Step</button>
            <button onClick={runToEnd} disabled={state.done}>Run to end</button>
            <button onClick={() => { setState(start); setHistory([]); setPlaying(false); }}>Restart run</button></div>
          <p role="status" data-testid="paging-status">Step {state.step}. {state.done ? (state.capped ? 'Stopped at the step limit.' : 'All requests finished or rejected.') : `${state.requests.filter(r => r.status === 'running').length} running, ${state.requests.filter(r => r.status === 'waiting').length} waiting.`}</p>
          <div className="stat-row" data-testid="paging-totals"><div><strong>{count(totals.logicalTokens)}</strong><span>logical tokens</span></div><div><strong>{count(totals.allocatedTokens)}</strong><span>allocated token slots</span></div><div><strong>{count(totals.unusedTokens)}</strong><span>unused slots</span></div><div><strong>{totals.freeBlocks} / {state.capacityBlocks}</strong><span>free blocks</span></div></div>
          <div className="block-grid" aria-hidden="true">{Array.from({ length: state.capacityBlocks }, (_, block) => { const owner = owners.get(block); return <span key={block} className={owner ? `owned owner-${owner.index % 4}${owner.partial ? ' partial' : ''}` : ''}>{owner?.id ?? ''}</span>; })}</div>
          <p className="table-note">Each square is one block of {state.blockSize} tokens, labeled with its request. A dark outline marks a partly filled block. Dashed squares are free.</p>
          <DataTable caption="Requests at this step" columns={['Request', 'Arrives at step', 'Prompt', 'Output', 'Status', 'Tokens', 'Blocks', 'Unused slots']} rows={state.requests.map(r => [r.id, r.arrivalStep, r.promptTokens, r.outputTokens, r.status, r.tokens, r.blocks.length, r.blocks.length * state.blockSize - (r.blocks.length ? r.tokens : 0)])} />
        </> : <ValidationMessage issues={parsed.error?.issues ?? []} />}
      </section>
    </div>
    {state && totals && <section className="panel mathematics" aria-labelledby="timeline-title"><span className="step-label">OBSERVE</span><h2 id="timeline-title">Tokens over time</h2>
      {history.length > 0 ? <><LineChart label="Logical tokens and allocated token slots by step" xLabel="step" yLabel="Tokens" series={[{ name: 'Allocated token slots', points: [[0, 0], ...history.map(p => [p.step, p.allocated] as const)] }, { name: 'Logical tokens', points: [[0, 0], ...history.map(p => [p.step, p.logical] as const)] }]} />
        <details><summary>Show the timeline as a table</summary><DataTable caption="Timeline · tokens by step" columns={['Step', 'Logical tokens', 'Allocated slots', 'Unused slots']} rows={history.slice(-200).map(p => [p.step, p.logical, p.allocated, p.allocated - p.logical])} /><p className="table-note">Shows the latest 200 steps at most.</p></details></>
        : <p>Press Step or Play to draw the timeline.</p>}
      <div className="formula">allocated slots = Σ ceil(tokens per request ÷ block size) × block size</div>
      <DataTable caption="Same logical tokens under three head layouts · KV cache only" columns={['Layout', 'KV heads', 'Bytes', 'MiB']} rows={heads.map(h => [h.name, h.kvHeads, count(h.bytes), count(h.bytes / BYTES_PER_MIB)])} />
      <p className="table-note">MHA gives every attention head its own key/value head, GQA shares one per group, and MQA shares a single one. Fewer KV heads means a smaller cache for the same tokens.</p></section>}
  </ExperimentFrame>;
}
