import { useId, useState } from 'react';
import { parseValueList, quantize, QuantizationInputSchema, quantizationLimits } from '@agenticed/experiment-core';
import type { FormatResult } from '@agenticed/experiment-core';
import { quantizationExperiment, quantizationPresets } from '@agenticed/experiment-registry';
import { BarList, DataTable, NumberControl, SelectControl } from '@agenticed/visualization';
import { count, ExperimentFrame, toNumber, ValidationMessage, G } from './ExperimentFrame';

const defaultText: string = quantizationPresets[0].values;
const show = (value: number | null) => value === null ? 'overflow' : value === 0 ? '0' : Math.abs(value) >= 1e6 || Math.abs(value) < 1e-4 ? value.toExponential(6) : String(Number(value.toPrecision(10)));
const err = (value: number | null) => value === null ? 'n/a (overflow)' : value === 0 ? '0' : value.toExponential(3);

export default function QuantizationExperiment() {
  const id = useId();
  const [text, setText] = useState(defaultText);
  const [clipOn, setClipOn] = useState(false);
  const [clip, setClip] = useState('0.5');
  const [focus, setFocus] = useState<FormatResult['id']>('int8');
  const values = parseValueList(text);
  const parsed = QuantizationInputSchema.safeParse({ values: values ?? [], clipThreshold: clipOn ? toNumber(clip) : null });
  const results = parsed.success ? quantize(parsed.data) : null;
  const chosen = results?.find(r => r.id === focus);
  const issues = values === null ? [{ path: ['values'], message: 'Use numbers separated by commas or spaces.' }] : parsed.error?.issues ?? [];
  return <ExperimentFrame experiment={quantizationExperiment} scenario={{ schema: QuantizationInputSchema, current: parsed.success ? parsed.data : null,
    apply: p => { setText(p.values.join(', ')); setClipOn(p.clipThreshold !== null); if (p.clipThreshold !== null) setClip(String(p.clipThreshold)); return null; } }} eyebrow="QUANTIZATION · INTERMEDIATE · BROWSER CALCULATION" title={<>Quantization <em>and number formats.</em></>}
    lead={<><G k="quantization">Quantization</G>: fewer bits save memory but round numbers more coarsely. Type some numbers and see exactly what each format stores, from FP32 to <G k="float-16">FP16 and BF16</G> to INT8 and INT4.</>}
    why="Fewer bits per weight let a larger model fit in the same memory. The price is rounding error, and this page shows exactly how much."
    challenge={{ question: 'Add one large outlier to small weights. What happens to the small values in INT8?', hint: <>One <G k="scale">scale</G> is shared by the whole vector. What does a large value do to it?</>, learned: 'Integer formats share one scale across the vector, so a single large value makes every rounding step coarser for all the other values.', answers: [
      { label: 'They get less precise', correct: true, feedback: 'Yes. The outlier stretches the range, so each integer step gets bigger and small values round more coarsely. Try the "One large outlier" preset.' },
      { label: 'Nothing changes', correct: false, feedback: 'Not quite. The shared scale grows with the outlier, so small values lose precision. Try the "One large outlier" preset.' }] }}>
    <div className="experiment-layout wide-controls">
      <section className="panel" aria-labelledby="controls-title"><span className="step-label">CHANGE</span><h2 id="controls-title">Your numbers</h2>
        <label className="text-label" htmlFor={id}>Values (up to {quantizationLimits.maxValues}, separated by commas)</label>
        <textarea id={id} value={text} aria-invalid={!parsed.success} onChange={event => setText(event.target.value)} />
        <div className="preset-list"><span className="small-label">TRY A PRESET</span>{quantizationPresets.map(preset => <button key={preset.id} onClick={() => setText(preset.values)}>{preset.name}</button>)}</div>
        <h3>Integer range</h3>
        <div className="button-row" role="group" aria-label="Integer range"><button aria-pressed={!clipOn} onClick={() => setClipOn(false)}>Largest value (absmax)</button><button aria-pressed={clipOn} onClick={() => setClipOn(true)}>My clip threshold</button></div>
        {clipOn && <NumberControl label="Clip threshold" value={clip} onChange={setClip} minimum={1e-30} maximum={quantizationLimits.maxMagnitude} />}
        <button className="text-button" onClick={() => { setText(defaultText); setClipOn(false); setFocus('int8'); }}>Reset experiment</button>
      </section>
      <section className="panel" aria-labelledby="results-title"><div className="section-top"><h2 id="results-title">Error and size by format</h2><span className="live-label">Calculated locally</span></div>
        {results && parsed.success ? <>
          <DataTable caption="Format summary · bytes and absolute error" columns={['Format', 'Value bytes', 'Scale bytes', 'Total bytes', 'Max error', 'Mean error', 'Overflow', 'Clipped']}
            rows={results.map(r => [r.name, count(r.payloadBytes), r.metadataBytes, count(r.totalBytes), err(r.maxAbsError), err(r.meanAbsError), r.overflowCount, r.clippedCount])} />
          <div className="field-grid"><SelectControl label="Inspect format" value={focus} onChange={value => setFocus(value as FormatResult['id'])} options={results.map(r => ({ value: r.id, label: r.name }))} /></div>
          {chosen && <><p className="table-note" data-testid="format-note">{chosen.name}: {chosen.note}{chosen.scale !== null && ` Scale = ${show(chosen.scale)}.`}</p>
            <BarList label={`Absolute error per value in ${chosen.name}`} rows={parsed.data.values.map((v, i) => ({ name: `#${i + 1}`, value: chosen.errors[i] ?? 0, text: err(chosen.errors[i]) }))} />
            <DataTable caption={`${chosen.name} · each value`} columns={['#', 'Input', 'Stored', chosen.id.startsWith('int') ? 'Code' : 'Bits and status', 'Absolute error']}
              rows={parsed.data.values.map((v, i) => [i + 1, show(v), show(chosen.stored[i]), chosen.detail[i], err(chosen.errors[i])])} /></>}
          <p className="status-note">These are rounding errors for your numbers. They do not measure how accurate a quantized model would be.</p>
        </> : <ValidationMessage issues={issues} />}
      </section>
    </div>
    <section className="panel mathematics" aria-labelledby="math-title"><span className="step-label">EXPLAIN</span><h2 id="math-title">How each format rounds</h2>
      <p>Floating-point formats keep a sign, an exponent (how big) and a mantissa (how precise). FP16 has 5 exponent and 10 mantissa bits; BF16 has 8 and 7. Same 2 bytes, different trade-off: BF16 reaches much bigger numbers, FP16 keeps more digits.</p>
      <div className="formula">INT: scale = range ÷ largest code (127 or 7) · code = round_half_even(x ÷ scale), limited to ±largest code · stored = code × scale</div>
      <p>Rounding half to even sends an exact half to the even neighbour (2.5 → 2, 3.5 → 4), so ties do not all drift the same way.</p></section>
  </ExperimentFrame>;
}
