import { useState } from 'react';
import { estimateMemory, memoryLimits, MemoryInputSchema, toGB, toGiB, BYTES_PER_MIB } from '@agenticed/experiment-core';
import type { MemoryInput, MemoryResult } from '@agenticed/experiment-core';
import { memoryExperiment, modelPresets } from '@agenticed/experiment-registry';
import { DataTable, ScenarioComparison, SelectControl, StackedBar } from '@agenticed/visualization';
import { count, ExperimentFrame, FieldGrid, toNumber, toNumbers, useTextFields, ValidationMessage, G } from './ExperimentFrame';

const defaults = memoryExperiment.defaultParameters as MemoryInput;
const gib = (bytes: number) => `${toGiB(bytes).toFixed(3)} GiB`;
const gb = (bytes: number) => `${toGB(bytes).toFixed(3)} GB`;
const shapeFields = [{ key: 'parameterCount', label: 'Parameters' }, { key: 'layers', label: 'Layers' }, { key: 'attentionHeads', label: 'Attention heads' }, { key: 'kvHeads', label: 'KV heads' }, { key: 'headDim', label: 'Head dimension' }] as const;
const workFields = [{ key: 'activeRequests', label: 'Active requests' }, { key: 'cachedTokensPerRequest', label: 'Cached tokens per request' }] as const;
const extraFields = [{ key: 'quantizationMetadataBytes', label: 'Quantization metadata' }, { key: 'runtimeOverheadBytes', label: 'Runtime overhead' }, { key: 'budgetBytes', label: 'Memory budget' }] as const;
const weightOptions = [['32', 'FP32 (32 bits)'], ['16', 'FP16 or BF16 (16 bits)'], ['8', 'INT8 (8 bits)'], ['4', 'INT4 (4 bits)']].map(([value, label]) => ({ value, label }));
const cacheOptions = [['4', '4 bytes'], ['2', '2 bytes'], ['1', '1 byte']].map(([value, label]) => ({ value, label }));
const partsOf = (r: MemoryResult) => [['Weights', r.weightBytes], ['KV cache', r.kvBytes], ['Quantization metadata', r.quantizationMetadataBytes], ['Runtime overhead', r.runtimeOverheadBytes]] as const;
const rowsOf = (r: MemoryResult) => [...partsOf(r), ['Total', r.totalBytes] as const];

export default function MemoryExperiment() {
  const { fields, set, merge, reset } = useTextFields<MemoryInput>(defaults);
  const [presetId, setPresetId] = useState('example');
  const [pinned, setPinned] = useState<MemoryResult | null>(null);
  const parsed = MemoryInputSchema.safeParse(toNumbers(fields));
  const result = parsed.success ? estimateMemory(parsed.data) : null;
  const preset = modelPresets.find(item => item.id === presetId)!;
  const edited = Object.entries(preset.shape).some(([key, value]) => toNumber(fields[key as keyof MemoryInput]) !== value);
  return <ExperimentFrame experiment={memoryExperiment} scenario={{ schema: MemoryInputSchema, current: parsed.success ? parsed.data : null,
    summary: () => result ? rowsOf(result).map(([name, bytes]) => [name, `${bytes} bytes (${gib(bytes)})`] as const) : [],
    apply: p => { merge(p); return null; } }} eyebrow="GPU MEMORY · BEGINNER · BROWSER CALCULATION" title={<>GPU memory <em>estimator.</em></>}
    lead={<>A model needs room for its <G k="weights">weights</G> (the numbers it learned) and its <G k="kv-cache">KV cache</G> (saved notes about the text so far). See how much, in both <G k="gib">GB and GiB</G>.</>}
    why="GPU memory limits which models a machine can hold and how many requests it can serve at the same time."
    challenge={{ question: 'What if you double the number of active requests?', hint: 'Weights are shared by every request. Is the KV cache shared too?', learned: 'Weights are stored once and shared by every request. The KV cache grows with every request and every cached token.', answers: [
      { label: 'Only the KV cache doubles', correct: true, feedback: 'Yes. Every request needs its own cache, while all requests use the same weights.' },
      { label: 'Everything doubles', correct: false, feedback: 'Not quite. The weights are stored once, so only the KV cache doubles.' }] }}>
    <div className="experiment-layout wide-controls">
      <section className="panel" aria-labelledby="controls-title"><span className="step-label">CHANGE</span><h2 id="controls-title">Model and workload</h2>
        <SelectControl label="Model preset" value={presetId} options={modelPresets.map(item => ({ value: item.id, label: item.name }))}
          onChange={id => { setPresetId(id); merge(modelPresets.find(item => item.id === id)!.shape); }} />
        <p className="table-note">{edited ? 'Edited: these numbers no longer match the preset. ' : ''}{preset.source}{preset.urls.length > 0 && ` Source opened ${preset.accessed}.`}</p>
        <FieldGrid fields={fields} set={set} items={shapeFields} limits={memoryLimits} />
        <div className="field-grid"><SelectControl label="Weight precision" value={fields.weightBits} onChange={value => set('weightBits', value)} options={weightOptions} />
          <SelectControl label="Cache precision" value={fields.cacheBytesPerElement} onChange={value => set('cacheBytesPerElement', value)} options={cacheOptions} /></div>
        <FieldGrid fields={fields} set={set} items={workFields} limits={memoryLimits} />
        <h3>Extra bytes you enter</h3><FieldGrid fields={fields} set={set} items={extraFields} limits={memoryLimits} />
        <button className="text-button" onClick={() => { reset(); setPresetId('example'); setPinned(null); }}>Reset experiment</button>
      </section>
      <section className="panel" aria-labelledby="results-title"><div className="section-top"><h2 id="results-title">Estimated memory</h2><span className="live-label">Calculated locally</span></div>
        {result ? <><p className="big-number" role="status" data-testid="memory-total">{gib(result.totalBytes)} <span className="muted small">= {gb(result.totalBytes)}</span></p>
          <StackedBar label="Memory breakdown" total={result.totalBytes} parts={partsOf(result).map(([name, value]) => ({ name, value, text: gib(value) }))} />
          <DataTable caption="Memory breakdown · bytes, GB (10^9) and GiB (2^30)" columns={['Part', 'Bytes', 'GB', 'GiB']} rows={rowsOf(result).map(([name, value]) => [name, count(value), toGB(value).toFixed(3), toGiB(value).toFixed(3)])} />
          <p className="table-note" data-testid="kv-mib">KV cache: {count(result.kvBytes / BYTES_PER_MIB)} MiB for {count(result.totalCachedTokens)} cached tokens. {count(result.kvBytesPerToken)} bytes per token. Head layout: {result.attentionType}.</p>
          {result.budgetShare !== null && <p className="status-note" data-testid="budget-note">The estimate is {(result.budgetShare * 100).toFixed(1)}% of your budget. This does not tell you whether the model will run: real systems need extra memory that is not modeled here.</p>}
        </> : <ValidationMessage issues={parsed.error!.issues} />}
      </section>
    </div>
    <section className="panel mathematics" aria-labelledby="math-title"><span className="step-label">EXPLAIN</span><h2 id="math-title">The two formulas</h2>
      <div className="formula">weight bytes = parameters × bits per weight ÷ 8</div>
      <div className="formula">KV bytes = 2 × layers × KV heads × head dimension × total cached tokens × bytes per element</div>
      <p>The 2 is there because each token saves one key and one value. GB and GiB describe the same bytes with different-sized units, so the GiB number is smaller.</p>
      {result && parsed.success && <p className="table-note">Now: 2 × {parsed.data.layers} × {parsed.data.kvHeads} × {parsed.data.headDim} × {count(result.totalCachedTokens)} × {parsed.data.cacheBytesPerElement} = {count(result.kvBytes)} bytes.</p>}</section>
    <section className="panel panel-gap" aria-labelledby="compare-title"><h2 id="compare-title">Compare two scenarios</h2>
      <ScenarioComparison caption="Scenario comparison · GiB" pinned={pinned !== null} disabled={!result} onPin={() => setPinned(result)} onClear={() => setPinned(null)}
        rows={pinned ? rowsOf(pinned).map(([name, value], i) => ({ name, pinned: gib(value), current: result ? gib(rowsOf(result)[i][1]) : 'Invalid input' })) : []} /></section>
  </ExperimentFrame>;
}
