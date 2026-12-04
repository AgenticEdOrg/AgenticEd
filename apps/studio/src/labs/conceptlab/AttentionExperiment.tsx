import { useState } from 'react';
import { attention, AttentionInputSchema, ATTENTION_LIMITS } from '@agenticed/experiment-core';
import type { AttentionResult } from '@agenticed/experiment-core';
import { attentionExperiment } from '@agenticed/experiment-registry';
import { EvidenceBadge, Heatmap, MatrixEditor, ReferencePanel } from '@agenticed/visualization';
import { ScenarioPanel } from '../../shell/ScenarioPanel';

type MaskKind = 'none' | 'causal' | 'custom';
type Scenario = { labels: string[]; q: string[][]; k: string[][]; v: string[][]; mask: MaskKind; custom: boolean[][] };

const { minimum, maximum, maxTokens, maxDimension } = ATTENTION_LIMITS;
const text = (matrix: number[][]) => matrix.map(row => row.map(String));
const allAllowed = (n: number) => Array.from({ length: n }, () => Array.from({ length: n }, () => true));
const defaultLabels = (n: number) => Array.from({ length: n }, (_, i) => `T${i + 1}`);

const defaults = attentionExperiment.defaultParameters as { queries: number[][]; keys: number[][]; values: number[][] };
const defaultScenario: Scenario = { labels: defaultLabels(3), q: text(defaults.queries), k: text(defaults.keys), v: text(defaults.values), mask: 'none', custom: allAllowed(3) };

const presets: { name: string; detail: string; scenario: Scenario }[] = [
  { name: 'Zero queries', detail: 'every score is 0', scenario: { ...defaultScenario, q: text([[0, 0], [0, 0], [0, 0]]) } },
  { name: 'Causal mask', detail: 'no looking ahead', scenario: { ...defaultScenario, mask: 'causal' } },
  { name: 'Extreme scores', detail: 'scores near ±141', scenario: { labels: defaultLabels(3), q: text([[10, 10], [10, 10], [10, 10]]),
    k: text([[10, 10], [-10, -10], [0, 0]]), v: text([[1, 0], [0, 1], [5, 5]]), mask: 'none', custom: allAllowed(3) } },
  { name: 'A pronoun looks back', detail: 'The cat sat · it', scenario: { labels: ['The', 'cat', 'sat', 'it'],
    q: text([[0, 0], [0, 1], [1, 0], [4, 0]]), k: text([[0, 0], [2, 0], [0, 2], [1, 0]]),
    v: text([[0, 0], [1, 0], [0, 1], [0.5, 0]]), mask: 'causal', custom: allAllowed(4) } },
  { name: 'Fully masked row', detail: 'T1 may attend to nothing', scenario: { ...defaultScenario, mask: 'custom',
    custom: [[false, false, false], [true, true, false], [true, true, true]] } }
];

const stages = [
  { name: 'Scores', title: 'Raw scores · Q Kᵀ', note: 'Each cell is the dot product of one query row with one key row. Larger means the query and key point in a more similar direction.' },
  { name: 'Scaled', title: 'Scaled scores · Q Kᵀ ÷ √dₖ', note: 'Dividing by √dₖ keeps scores from growing with the number of columns, so softmax does not saturate as easily.' },
  { name: 'Masked', title: 'Masked scores', note: 'Blocked positions become −∞, so their exponential is exactly zero. Allowed positions keep their scaled score.' },
  { name: 'Weights', title: 'Attention weights · row-wise softmax', note: 'Each row subtracts its largest allowed score, exponentiates and divides by the row total. Every row with at least one allowed position sums to one.' },
  { name: 'Output', title: 'Output · weights × V', note: 'Each output row is a weighted average of the value rows, using that row’s attention weights.' }
] as const;

const format = (value: number) => value !== 0 && Math.abs(value) < 1e-3 ? value.toExponential(2) : value.toFixed(4);
const resize = (matrix: string[][], rows: number, columns: number) =>
  Array.from({ length: rows }, (_, i) => Array.from({ length: columns }, (_, j) => matrix[i]?.[j] ?? '0'));
const parseCell = (value: string) => value.trim() === '' ? NaN : Number(value);

function stageMatrix(result: AttentionResult, stage: number) {
  return [result.scores, result.scaled, result.masked, result.weights, result.output][stage];
}

function workedExample(result: AttentionResult, scenario: Scenario, q: number[][], k: number[][], stage: number) {
  const i = result.tokens - 1;
  const j = 0;
  const from = scenario.labels[i];
  const to = scenario.labels[j];
  if (stage === 0) return `${from} → ${to}: ${q[i].map((value, c) => `${value}×${k[j][c]}`).join(' + ')} = ${format(result.scores[i][j])}`;
  if (stage === 1) return `${from} → ${to}: ${format(result.scores[i][j])} × 1/√${result.keyDimension} = ${format(result.scaled[i][j])}`;
  if (stage === 2) return `${from} → ${to}: ${result.allowed[i][j] ? `allowed, keeps ${format(result.scaled[i][j])}` : 'blocked, becomes −∞'}`;
  if (stage === 3) return result.rowStatus[i] === 'fully-masked' ? `${from} has no allowed positions, so its weights are all zero.`
    : `${from} → ${to}: exp(${format(result.masked[i][j] ?? NaN)} − ${format(result.rowMaximum[i] ?? NaN)}) ÷ row total = ${format(result.weights[i][j])}`;
  return `${from}, first output column: ${result.weights[i].map((weight, r) => `${format(weight)}×v${r + 1}`).join(' + ')} = ${format(result.output[i][0])}`;
}

export function AttentionExperiment() {
  const [scenario, setScenario] = useState<Scenario>(defaultScenario);
  const [stage, setStage] = useState(0);
  const [shaded, setShaded] = useState(true);
  const [prediction, setPrediction] = useState<string | null>(null);
  const { labels, q, k, v, mask, custom } = scenario;
  const tokens = q.length;
  const keyDimension = q[0].length;
  const valueDimension = v[0].length;
  const numbers = { queries: q.map(row => row.map(parseCell)), keys: k.map(row => row.map(parseCell)), values: v.map(row => row.map(parseCell)) };
  const parsed = AttentionInputSchema.safeParse({ ...numbers,
    mask: mask === 'custom' ? { kind: 'custom', allowed: custom } : { kind: mask } });
  const result = parsed.success ? attention(parsed.data) : null;

  const update = (change: Partial<Scenario>) => setScenario(current => ({ ...current, ...change }));
  const edit = (name: 'q' | 'k' | 'v') => (row: number, column: number, value: string) => setScenario(current => {
    const next: Scenario = { ...current };
    next[name] = current[name].map((cells, i) => i === row ? cells.map((cell, j) => j === column ? value : cell) : cells);
    return next;
  });
  const setTokens = (n: number) => setScenario(current => ({ ...current, labels: Array.from({ length: n }, (_, i) => current.labels[i] ?? `T${i + 1}`),
    q: resize(current.q, n, keyDimension), k: resize(current.k, n, keyDimension), v: resize(current.v, n, valueDimension),
    custom: Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => current.custom[i]?.[j] ?? true)) }));
  const setKeyDimension = (d: number) => update({ q: resize(q, tokens, d), k: resize(k, tokens, d) });
  const setValueDimension = (d: number) => update({ v: resize(v, tokens, d) });
  const load = (next: Scenario) => { setScenario({ ...next, custom: next.custom.map(row => [...row]) }); };
  const reset = () => { load(defaultScenario); setStage(0); setPrediction(null); setShaded(true); };

  const keyColumns = Array.from({ length: keyDimension }, (_, c) => `d${c + 1}`);
  const valueColumns = Array.from({ length: valueDimension }, (_, c) => `v${c + 1}`);
  const fullyMasked = result ? labels.filter((_, i) => result.rowStatus[i] === 'fully-masked') : [];
  const challengeWeight = result && tokens >= 3 ? result.weights[2][0] : null;
  const sizeSelect = (label: string, value: number, limit: number, onChange: (n: number) => void) =>
    <label>{label}<select aria-label={label} value={value} onChange={event => onChange(Number(event.target.value))}>
      {Array.from({ length: limit }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>;

  return <>
    <div className="breadcrumb"><a href="/studio/conceptlab/">ConceptLab</a><span aria-hidden="true">/</span><span>Attention</span></div>
    <header className="page-heading compact"><p className="eyebrow">ATTENTION · INTERMEDIATE · BROWSER CALCULATION</p>
      <h1>Attention, <em>step by step.</em></h1>
      <p className="lead">Every token asks a question (its query), compares it with every token’s label (its key), and collects a mix of their content (their values). Edit the matrices and follow each stage.</p>
      <EvidenceBadge type={attentionExperiment.evidenceType} />
    </header>

    <section className="prediction" aria-labelledby="prediction-title"><div><span className="step-label">01 / PREDICT</span>
      <h2 id="prediction-title">With a causal mask, how much weight can T1 give to T3?</h2><p>Choose an answer, then load the causal mask preset and look at the weights.</p></div>
      <div className="prediction-actions"><div className="button-row">
        <button aria-pressed={prediction === 'zero'} onClick={() => setPrediction('zero')}>Exactly 0%</button>
        <button aria-pressed={prediction === 'third'} onClick={() => setPrediction('third')}>About a third</button>
        <button aria-pressed={prediction === 'depends'} onClick={() => setPrediction('depends')}>It depends on the scores</button>
      </div><p className="feedback" role="status">{prediction === 'zero' ? 'Yes. T3 comes after T1, so it is masked to −∞ and gets exactly zero weight, whatever the scores are.'
        : prediction ? 'Not quite. A causal mask blocks later positions before softmax, so T1’s weight on T3 is exactly zero for any scores.'
        : 'Make a prediction before changing the inputs.'}</p></div>
    </section>

    <section className="panel" aria-labelledby="inputs-title"><span className="step-label">02 / CHANGE</span>
      <h2 id="inputs-title">Set Q, K and V</h2>
      <p className="muted">Numbers you choose, from {minimum} to {maximum}. No model or API is involved.</p>
      <div className="dimension-row">
        {sizeSelect('Tokens', tokens, maxTokens, setTokens)}
        {sizeSelect('Key size dₖ', keyDimension, maxDimension, setKeyDimension)}
        {sizeSelect('Value size dᵥ', valueDimension, maxDimension, setValueDimension)}
      </div>
      <div className="matrix-grid">
        <MatrixEditor name="Q" caption="Q · queries (one row per token)" values={q} rowLabels={labels} columnLabels={keyColumns} minimum={minimum} maximum={maximum} onChange={edit('q')} />
        <MatrixEditor name="K" caption="K · keys (one row per token)" values={k} rowLabels={labels} columnLabels={keyColumns} minimum={minimum} maximum={maximum} onChange={edit('k')} />
        <MatrixEditor name="V" caption="V · values (one row per token)" values={v} rowLabels={labels} columnLabels={valueColumns} minimum={minimum} maximum={maximum} onChange={edit('v')} />
      </div>
      <fieldset className="button-row" style={{ border: 0, padding: 0 }}><legend className="small-label">MASK</legend>
        {([['none', 'No mask'], ['causal', 'Causal mask'], ['custom', 'Custom mask']] as const).map(([kind, name]) =>
          <button key={kind} aria-pressed={mask === kind} onClick={() => update({ mask: kind })}>{name}</button>)}
      </fieldset>
      {mask === 'custom' && <div className="table-scroll mask-toggle" role="region" aria-label="Custom mask" tabIndex={-1}><table>
        <caption>Custom mask · choose which keys each query may attend to</caption>
        <thead><tr><th scope="col"><span className="sr-only">Query token</span></th>{labels.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{custom.map((row, i) => <tr key={i}><th scope="row">{labels[i]}</th>{row.map((open, j) => <td key={j}>
          <button aria-pressed={open} aria-label={`Allow ${labels[i]} to attend to ${labels[j]}`}
            onClick={() => update({ custom: custom.map((cells, r) => r === i ? cells.map((cell, c) => c === j ? !cell : cell) : cells) })}>{open ? 'Allowed' : 'Blocked'}</button></td>)}</tr>)}</tbody>
      </table></div>}
      <div className="preset-list" style={{ marginTop: 18 }}><span className="small-label">TRY A PRESET</span>
        {presets.map(preset => <button key={preset.name} onClick={() => load(preset.scenario)}>{preset.name} <span>{preset.detail}</span></button>)}</div>
      <button className="text-button" onClick={reset}>Reset experiment</button>
    </section>

    <section className="panel mathematics" aria-labelledby="stages-title"><div className="section-top"><div><span className="step-label">03 / OBSERVE</span>
      <h2 id="stages-title">Follow every stage</h2></div><span className="live-label">Calculated locally</span></div>
      <div className="formula" aria-label="Attention of Q, K and V equals softmax of Q K transpose divided by the square root of d k, plus the mask, multiplied by V">Attention(Q, K, V) = softmax(Q Kᵀ / √dₖ + M) · V</div>
      {result ? <>
        <div className="stage-tabs" role="group" aria-label="Calculation stage">{stages.map((item, i) =>
          <button key={item.name} aria-pressed={stage === i} onClick={() => setStage(i)}>{i + 1}. {item.name}</button>)}</div>
        <h3>{stages[stage].title}</h3>
        <p className="stage-explainer">{stages[stage].note}</p>
        <Heatmap caption={`${stages[stage].title} · rows are queries${stage === 4 ? ', columns are value dimensions' : ', columns are keys'}`}
          values={stageMatrix(result, stage)} rowLabels={labels} columnLabels={stage === 4 ? valueColumns : labels}
          format={format} scale={stage === 3 ? 'unit' : 'diverging'} shaded={shaded} testId={['scores', 'scaled', 'masked', 'weights', 'output'][stage]} />
        {stage === 3 && <p className="table-note" role="status">Row sums: {labels.map((label, i) =>
          <span key={label}>{i ? ' · ' : ''}{label} <strong data-testid={`row-sum-${i}`}>{result.rowSums[i].toFixed(6)}</strong></span>)}</p>}
        <p className="table-note" data-testid="worked-example">Worked example · {workedExample(result, scenario, numbers.queries, numbers.keys, stage)}</p>
        {fullyMasked.length > 0 && <p className="row-warning" role="status" data-testid="fully-masked-warning">{fullyMasked.join(', ')} {fullyMasked.length === 1 ? 'has' : 'have'} nothing to attend to: every position in the row is masked. Softmax is undefined there, so this experiment shows zero weights and a zero output instead of dividing by zero.</p>}
        <div className="stage-nav">
          <button onClick={() => setStage(current => Math.max(0, current - 1))} disabled={stage === 0}>← Previous stage</button>
          <button onClick={() => setStage(current => Math.min(stages.length - 1, current + 1))} disabled={stage === stages.length - 1}>Next stage →</button>
          <button aria-pressed={!shaded} onClick={() => setShaded(current => !current)}>Plain table</button>
        </div>
        <p className="table-note">dₖ = {result.keyDimension}, scale = 1/√{result.keyDimension} = {format(result.scale)}. Displayed numbers are rounded; colour shading repeats the printed numbers.</p>
      </> : <div className="validation-message" role="alert"><h3>Check your matrices</h3>
        <p>Every cell must be a number from {minimum} to {maximum}. Results are hidden until all inputs are valid.</p>
        <ul>{parsed.error?.issues.slice(0, 3).map((issue, i) => <li key={i}>{issue.message}</li>)}</ul></div>}
    </section>

    <section className="panel challenge" aria-labelledby="challenge-title"><span className="step-label">04 / CHALLENGE</span>
      <h2 id="challenge-title">Make T3 look at T1</h2>
      <p>Change only Q or K so that T3 puts <strong>at least 80%</strong> of its attention weight on T1. You need at least 3 tokens.</p>
      <p className="feedback" role="status" data-testid="challenge-feedback">{challengeWeight === null
        ? (result ? 'Add a third token to try this challenge.' : 'Fix the highlighted inputs to check your answer.')
        : challengeWeight >= 0.8 ? `Challenge complete. T3 gives ${(challengeWeight * 100).toFixed(2)}% of its weight to T1.`
        : `Not yet. T3 currently gives ${(challengeWeight * 100).toFixed(2)}% of its weight to T1.`}</p>
      <details><summary>Hint</summary><p>A query scores highest against keys that point the same way. Try making T3’s query similar to T1’s key and different from the others, or make T1’s key larger in that direction.</p></details>
    </section>

    <ScenarioPanel experimentId="attention-qkv" parameters={parsed.success ? parsed.data : null} challengeComplete={challengeWeight !== null && challengeWeight >= 0.8}
      onRestore={value => { const restored = AttentionInputSchema.safeParse(value); if (!restored.success) return; const { queries, keys, values, mask } = restored.data;
        load({ labels: defaultLabels(queries.length), q: text(queries), k: text(keys), v: text(values), mask: mask.kind, custom: mask.kind === 'custom' ? mask.allowed : allAllowed(queries.length) }); }} />
    <div className="detail-grid">
      <section className="panel"><h2>Where this appears</h2>
        <p>In a language model, each token’s query is compared with the keys of the tokens it can see. In text generation a causal mask stops a token from using words that come after it. The “pronoun looks back” preset shows the idea with hand-picked numbers: “it” has a query that matches the key of “cat”. Those vectors are illustrative, not taken from a trained model.</p>
        <h3>Learning objectives</h3><ul>{attentionExperiment.learningObjectives.map(objective => <li key={objective}>{objective}</li>)}</ul></section>
      <section className="panel"><h2>Multi-head attention</h2>
        <p>This page shows one head. A transformer layer runs several heads side by side. Each head has its own learned projections W<sub>Q</sub>, W<sub>K</sub> and W<sub>V</sub>, so it builds its own Q, K and V from the same tokens.</p>
        <p>Heads are independent: each computes its own scores and its own softmax, and each head’s rows sum to one separately. Their outputs are joined (concatenated) and multiplied by an output matrix W<sub>O</sub>.</p>
        <div className="formula">MultiHead(X) = Concat(head₁, …, headₕ) · W<sub>O</sub></div>
        <p>In the original Transformer, 8 heads each used dₖ = 64 so the total cost was close to one large head. To feel this here, write down one head’s weights, then change Q and K to model a second head and compare.</p></section>
    </div>
    <div className="detail-grid"><section className="panel"><h2>Assumptions & limits</h2><ul>{attentionExperiment.assumptions.map(assumption => <li key={assumption}>{assumption}</li>)}</ul>
      <p className="table-note">{attentionExperiment.units} Version {attentionExperiment.version}. Tested against hand-worked fixtures; independent scientific review pending.</p></section>
      <section className="panel"><h2>Before you start</h2><p>This builds on <a href="/studio/conceptlab/softmax/">Scores to probabilities</a>. Attention applies that same softmax to each row of scores.</p></section></div>
    <ReferencePanel references={attentionExperiment.references} />
  </>;
}
