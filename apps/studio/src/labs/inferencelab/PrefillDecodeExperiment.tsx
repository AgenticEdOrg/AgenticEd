import { useState } from 'react';
import { modelPrefillDecode, prefillLimits, PrefillInputSchema } from '@agenticed/experiment-core';
import type { PrefillInput, PrefillResult, StageWork } from '@agenticed/experiment-core';
import { modelPresets, prefillExperiment } from '@agenticed/experiment-registry';
import { DataTable, RooflineChart, ScenarioComparison, SelectControl, StackedBar } from '@agenticed/visualization';
import { ExperimentFrame, FieldGrid, toNumbers, useTextFields, ValidationMessage, G } from './ExperimentFrame';

const defaults = prefillExperiment.defaultParameters as PrefillInput;
const sci = (v: number) => v.toExponential(3);
export const seconds = (s: number) => s >= 1 ? `${s.toFixed(3)} s` : s >= 1e-3 ? `${(s * 1e3).toFixed(3)} ms` : `${(s * 1e6).toFixed(3)} µs`;
const modelFields = [{ key: 'parameterCount', label: 'Parameters' }, { key: 'layers', label: 'Layers' }, { key: 'kvHeads', label: 'KV heads' }, { key: 'headDim', label: 'Head dimension' }] as const;
const workFields = [{ key: 'promptTokens', label: 'Prompt tokens' }, { key: 'outputTokens', label: 'Output tokens' }, { key: 'batchSize', label: 'Batch size' }] as const;
const hardwareFields = [{ key: 'peakFlops', label: 'Peak compute (FLOP/s)' }, { key: 'bandwidth', label: 'Memory bandwidth (bytes/s)' }, { key: 'computeEfficiency', label: 'Compute efficiency' }, { key: 'bandwidthEfficiency', label: 'Bandwidth efficiency' }, { key: 'prefillOverheadSeconds', label: 'Prefill overhead (s)' }, { key: 'stepOverheadSeconds', label: 'Overhead per decode step (s)' }] as const;
const decimals = ['peakFlops', 'bandwidth', 'computeEfficiency', 'bandwidthEfficiency', 'prefillOverheadSeconds', 'stepOverheadSeconds'] as const;
const stageRow = (name: string, w: StageWork) => [name, sci(w.flops), sci(w.bytes), seconds(w.computeSeconds), seconds(w.memorySeconds), w.intensity.toPrecision(4), w.bottleneck];
const summary = (r: PrefillResult) => [['Time to first token', seconds(r.ttftSeconds)], ['Mean time per output token', r.meanInterTokenSeconds === null ? 'n/a (one token)' : seconds(r.meanInterTokenSeconds)], ['Total time', seconds(r.totalSeconds)], ['Output tokens per second', r.outputTokensPerSecond.toPrecision(4)]] as const;

export default function PrefillDecodeExperiment() {
  const { fields, set, merge, reset } = useTextFields<PrefillInput>(defaults);
  const [pinned, setPinned] = useState<PrefillResult | null>(null);
  const parsed = PrefillInputSchema.safeParse(toNumbers(fields));
  const result = parsed.success ? modelPrefillDecode(parsed.data) : null;
  const ideal = parsed.success && parsed.data.computeEfficiency === 1 && parsed.data.bandwidthEfficiency === 1 && parsed.data.prefillOverheadSeconds === 0 && parsed.data.stepOverheadSeconds === 0;
  return <ExperimentFrame experiment={prefillExperiment} scenario={{ schema: PrefillInputSchema, current: parsed.success ? parsed.data : null,
    summary: () => result ? summary(result) : [], apply: p => { merge(p); return null; } }} eyebrow="PREFILL & DECODE · INTERMEDIATE · ANALYTIC MODEL" title={<>Prefill <em>and decode.</em></>}
    lead={<>Reading the prompt (<G k="prefill">prefill</G>) does lots of math on many tokens at once. Writing each new token (<G k="decode">decode</G>) re-reads all the weights for very little math. Different limits apply, as the <G k="roofline">roofline</G> shows.</>}
    why={<>It explains why the first token can take a while (<G k="ttft">time to first token</G>) while later tokens stream steadily, and which hardware limit matters for each.</>}
    challenge={{ question: 'You double the memory bandwidth. Which time improves most?', hint: <>Look at the “Limited by” column. Which stage has low <G k="arithmetic-intensity">arithmetic intensity</G>?</>, learned: 'With these inputs, prefill on the prompt is limited by compute and each decode step is limited by memory bandwidth, so extra bandwidth mostly speeds up decode.', answers: [
      { label: 'Time per output token', correct: true, feedback: 'Yes. Decode steps are limited by moving bytes here, so more bandwidth helps them most. Try it below.' },
      { label: 'Time to first token', correct: false, feedback: 'Not with these inputs. The long prompt makes prefill compute-bound, so bandwidth matters less there. Try it below.' }] }}>
    <div className="experiment-layout wide-controls">
      <section className="panel" aria-labelledby="controls-title"><span className="step-label">CHANGE</span><h2 id="controls-title">Model, workload, hardware</h2>
        <SelectControl label="Model shape preset" value="" onChange={id => { const preset = modelPresets.find(item => item.id === id); if (preset) merge({ parameterCount: preset.shape.parameterCount, layers: preset.shape.layers, kvHeads: preset.shape.kvHeads, headDim: preset.shape.headDim }); }}
          options={[{ value: '', label: 'Choose to fill model fields…' }, ...modelPresets.map(item => ({ value: item.id, label: item.name }))]} />
        <FieldGrid fields={fields} set={set} items={modelFields} limits={prefillLimits} />
        <div className="field-grid"><SelectControl label="Weight precision" value={fields.weightBits} onChange={v => set('weightBits', v)} options={[['32', '32 bits'], ['16', '16 bits'], ['8', '8 bits'], ['4', '4 bits']].map(([value, label]) => ({ value, label }))} />
          <SelectControl label="Cache bytes per element" value={fields.cacheBytesPerElement} onChange={v => set('cacheBytesPerElement', v)} options={[['4', '4 bytes'], ['2', '2 bytes'], ['1', '1 byte']].map(([value, label]) => ({ value, label }))} /></div>
        <FieldGrid fields={fields} set={set} items={workFields} limits={prefillLimits} />
        <h3>Hardware (example values, not a real device)</h3>
        <FieldGrid fields={fields} set={set} items={hardwareFields} limits={prefillLimits} decimals={decimals} />
        <button className="text-button" onClick={() => { reset(); setPinned(null); }}>Reset experiment</button>
      </section>
      <section className="panel" aria-labelledby="results-title"><div className="section-top"><h2 id="results-title">Modeled timing</h2><span className="live-label">Not a measurement</span></div>
        {result ? <>
          <p className="status-note" data-testid="model-label">{ideal ? 'Modeled lower bound, not a measurement.' : 'Modeled time with your efficiencies and overheads, not a measurement.'}</p>
          <div className="stat-row" data-testid="timing">{summary(result).map(([name, value]) => <div key={name}><strong>{value}</strong><span>{name}</span></div>)}</div>
          <StackedBar label="Where the modeled time goes" total={result.totalSeconds} parts={[{ name: 'Prefill (roofline)', value: result.prefill.boundSeconds, text: seconds(result.prefill.boundSeconds) }, { name: 'Decode (roofline)', value: result.decode.boundSeconds, text: seconds(result.decode.boundSeconds) }, { name: 'Overheads you entered', value: result.ttftSeconds - result.prefill.boundSeconds + result.decode.overheadSeconds, text: seconds(result.ttftSeconds - result.prefill.boundSeconds + result.decode.overheadSeconds) }]} />
          <DataTable caption="Work by stage · FLOPs, bytes and seconds" columns={['Stage', 'FLOPs', 'Bytes', 'Compute time', 'Memory time', 'FLOP/byte', 'Limited by']}
            rows={[stageRow('Prefill', result.prefill), ...(result.firstDecodeStep ? [stageRow('First decode step', result.firstDecodeStep), stageRow('Last decode step', result.lastDecodeStep!)] : [])]} />
          <p className="table-note">Machine balance: {result.machineBalance.toPrecision(4)} FLOP/byte. Work above it is compute-bound; below it, bandwidth-bound. {result.decode.steps} decode steps in total.</p>
        </> : <ValidationMessage issues={parsed.error!.issues} />}
      </section>
    </div>
    {result && parsed.success && <section className="panel mathematics" aria-labelledby="math-title"><span className="step-label">EXPLAIN</span><h2 id="math-title">Roofline view</h2>
      <RooflineChart label="Roofline with prefill and decode points" computeCeiling={parsed.data.peakFlops * parsed.data.computeEfficiency} bandwidth={parsed.data.bandwidth * parsed.data.bandwidthEfficiency}
        points={[{ name: 'Prefill', intensity: result.prefill.intensity }, ...(result.firstDecodeStep ? [{ name: 'Decode step', intensity: result.firstDecodeStep.intensity }] : [])]} />
      <div className="formula">prefill FLOPs = 2 × parameters × batch × prompt tokens · decode step FLOPs = 2 × parameters × batch</div>
      <div className="formula">stage time = max(FLOPs ÷ usable FLOP/s, bytes ÷ usable bytes/s) · arithmetic intensity = FLOPs ÷ bytes</div>
      <p>A decode step reads every weight to make only a few tokens, so its intensity is low and memory speed limits it. Bigger batches share one read of the weights across more tokens and raise the intensity.</p></section>}
    <section className="panel panel-gap" aria-labelledby="compare-title"><h2 id="compare-title">Compare two scenarios</h2>
      <ScenarioComparison caption="Scenario comparison · modeled times" pinned={pinned !== null} disabled={!result} onPin={() => setPinned(result)} onClear={() => setPinned(null)}
        rows={pinned ? summary(pinned).map(([name, value], i) => ({ name, pinned: value, current: result ? summary(result)[i][1] : 'Invalid input' })) : []} /></section>
  </ExperimentFrame>;
}
