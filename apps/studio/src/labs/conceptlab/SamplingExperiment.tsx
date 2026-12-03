import { useState } from 'react';
import { sample, SamplingInputSchema, SAMPLING_LIMITS } from '@agenticed/experiment-core';
import type { SamplingResult } from '@agenticed/experiment-core';
import { samplingExperiment } from '@agenticed/experiment-registry';
import { DataTable, EvidenceBadge, ReferencePanel } from '@agenticed/visualization';
import { ScenarioPanel } from '../../shell/ScenarioPanel';

type Settings = { tokens: string[]; logits: string[]; temperature: string; topK: string; topP: string; seed: string; draws: string };
const defaults = samplingExperiment.defaultParameters as { tokens: string[]; logits: number[]; temperature: number; topK: number; topP: number; seed: number; draws: number };
const defaultSettings: Settings = { tokens: [...defaults.tokens], logits: defaults.logits.map(String), temperature: String(defaults.temperature),
  topK: String(defaults.topK), topP: String(defaults.topP), seed: String(defaults.seed), draws: String(defaults.draws) };
const presets: { name: string; detail: string; change: Partial<Settings> }[] = [
  { name: 'Greedy', detail: 'temperature 0', change: { temperature: '0', topK: '0', topP: '1' } },
  { name: 'Sharper', detail: 'temperature 0.5', change: { temperature: '0.5', topK: '0', topP: '1' } },
  { name: 'Flatter', detail: 'temperature 2', change: { temperature: '2', topK: '0', topP: '1' } },
  { name: 'Top-k 2', detail: 'keep 2 tokens', change: { temperature: '1', topK: '2', topP: '1' } },
  { name: 'Top-p 0.9', detail: 'nucleus 90%', change: { temperature: '1', topK: '0', topP: '0.9' } },
  { name: 'A tie', detail: 'mat = sofa', change: { logits: ['2', '2', '1', '0', '-1'], temperature: '1', topK: '0', topP: '1' } }
];
const statusLabel: Record<SamplingResult['status'][number], string> = { kept: 'Kept', 'removed-by-top-k': 'Removed by top-k',
  'removed-by-top-p': 'Removed by top-p', 'removed-by-greedy': 'Not the top token (greedy)' };
const percent = (value: number) => `${(value * 100).toFixed(2)}%`;
const toNumber = (value: string) => value.trim() === '' ? NaN : Number(value);
type Snapshot = { label: string; settings: string; probabilities: number[]; tokens: string[] };

export function SamplingExperiment() {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [prediction, setPrediction] = useState<string | null>(null);
  const [runs, setRuns] = useState<Snapshot[]>([]);
  const [runNumber, setRunNumber] = useState(1);
  const update = (change: Partial<Settings>) => setSettings(current => ({ ...current, ...change }));
  const candidate = { tokens: settings.tokens, logits: settings.logits.map(toNumber), temperature: toNumber(settings.temperature),
    topK: toNumber(settings.topK), topP: toNumber(settings.topP), seed: toNumber(settings.seed), draws: toNumber(settings.draws) };
  const parsed = SamplingInputSchema.safeParse(candidate);
  const result = parsed.success ? sample(parsed.data) : null;
  const n = settings.tokens.length;
  const setCount = (count: number) => setSettings(current => ({ ...current,
    tokens: Array.from({ length: count }, (_, i) => current.tokens[i] ?? `token${i + 1}`),
    logits: Array.from({ length: count }, (_, i) => current.logits[i] ?? '0'),
    topK: String(Math.min(count, Number(current.topK) || 0)) }));
  const describe = () => parsed.success ? `T=${parsed.data.temperature}, top-k=${parsed.data.topK || 'off'}, top-p=${parsed.data.topP === 1 ? 'off' : parsed.data.topP}` : '';
  const kept = result ? result.status.filter(status => status === 'kept').length : 0;
  const top = result ? Math.max(...result.finalProbabilities) : 0;
  const challengeDone = result !== null && kept === 2 && top >= 0.6 && top <= 0.8;
  const reset = () => { setSettings(defaultSettings); setPrediction(null); setRuns([]); setRunNumber(1); };

  return <>
    <div className="breadcrumb"><a href="/studio/conceptlab/">ConceptLab</a><span aria-hidden="true">/</span><span>Text generation</span></div>
    <header className="page-heading compact"><p className="eyebrow">TEXT GENERATION · INTERMEDIATE · BROWSER CALCULATION</p>
      <h1>Choosing the <em>next token.</em></h1>
      <p className="lead">A language model gives every possible next token a score (a logit). Decoding settings decide which tokens stay possible and how likely each one is. Change them and draw samples.</p>
      <EvidenceBadge type={samplingExperiment.evidenceType} />
      <p className="synthetic-label" data-testid="synthetic-label">Synthetic scores: you type the candidate tokens and logits. No language model is running.</p>
    </header>

    <section className="prediction" aria-labelledby="prediction-title"><div><span className="step-label">01 / PREDICT</span>
      <h2 id="prediction-title">Lower the temperature from 1 to 0.5. What happens to “mat”, the most likely token?</h2><p>Choose, then try the “Sharper” preset.</p></div>
      <div className="prediction-actions"><div className="button-row">
        <button aria-pressed={prediction === 'up'} onClick={() => setPrediction('up')}>Its probability goes up</button>
        <button aria-pressed={prediction === 'down'} onClick={() => setPrediction('down')}>It goes down</button>
        <button aria-pressed={prediction === 'same'} onClick={() => setPrediction('same')}>It stays the same</button>
      </div><p className="feedback" role="status">{prediction === 'up' ? 'Yes. Dividing logits by a number below 1 stretches the gaps between them, so the leader gains (from 61.5% to 85.9% here).'
        : prediction ? 'Not quite. A lower temperature stretches the gaps between logits, so the most likely token becomes even more likely.' : 'Make a prediction before changing the settings.'}</p></div>
    </section>

    <div className="experiment-layout">
      <section className="panel controls-panel" aria-labelledby="controls-title"><span className="step-label">02 / CHANGE</span>
        <h2 id="controls-title">Settings</h2>
        <p className="muted">Context: “The cat sat on the …” (illustrative).</p>
        <div className="dimension-row"><label>Candidate tokens<select aria-label="Candidate tokens" value={n} onChange={event => setCount(Number(event.target.value))}>
          {Array.from({ length: SAMPLING_LIMITS.maxTokens - SAMPLING_LIMITS.minTokens + 1 }, (_, i) => i + SAMPLING_LIMITS.minTokens).map(value => <option key={value} value={value}>{value}</option>)}</select></label></div>
        <div className="logit-grid">{settings.tokens.map((token, i) => <div className="logit-row" key={i}>
          <input className="small-input" aria-label={`Token ${i + 1} label`} value={token} maxLength={12} onChange={event => update({ tokens: settings.tokens.map((item, j) => j === i ? event.target.value : item) })} />
          <input className="small-input" type="number" step="any" min={SAMPLING_LIMITS.minLogit} max={SAMPLING_LIMITS.maxLogit} aria-label={`Logit for token ${i + 1}`} value={settings.logits[i]}
            aria-invalid={!Number.isFinite(toNumber(settings.logits[i])) || Math.abs(toNumber(settings.logits[i])) > 20} onChange={event => update({ logits: settings.logits.map((item, j) => j === i ? event.target.value : item) })} />
        </div>)}</div>
        <label className="range-control">Temperature <output data-testid="temperature-value">{settings.temperature}</output>
          <input type="range" aria-label="Temperature slider" aria-valuetext={`Temperature ${settings.temperature}`} min={0} max={SAMPLING_LIMITS.maxTemperature} step={0.1} value={Number(settings.temperature) || 0} onChange={event => update({ temperature: event.target.value })} /></label>
        <div className="dimension-row">
          <label>Temperature (exact)<input className="small-input" type="number" step="any" min={0} max={5} value={settings.temperature} onChange={event => update({ temperature: event.target.value })} /></label>
          <label>Top-k (0 = off)<input className="small-input" type="number" step={1} min={0} max={n} value={settings.topK} onChange={event => update({ topK: event.target.value })} /></label>
          <label>Top-p (1 = off)<input className="small-input" type="number" step={0.05} min={0.01} max={1} value={settings.topP} onChange={event => update({ topP: event.target.value })} /></label>
          <label>Seed<input className="small-input" type="number" step={1} min={0} value={settings.seed} onChange={event => update({ seed: event.target.value })} /></label>
          <label>Draws<input className="small-input" type="number" step={1} min={1} max={SAMPLING_LIMITS.maxDraws} value={settings.draws} onChange={event => update({ draws: event.target.value })} /></label>
        </div>
        <div className="preset-list"><span className="small-label">TRY A PRESET</span>{presets.map(preset =>
          <button key={preset.name} onClick={() => update(preset.change)}>{preset.name} <span>{preset.detail}</span></button>)}</div>
        <button className="text-button" onClick={reset}>Reset experiment</button>
      </section>

      <section className="panel result-panel" aria-labelledby="results-title"><div className="section-top"><div><span className="step-label">03 / OBSERVE</span>
        <h2 id="results-title">Probabilities and samples</h2></div><span className="live-label">Synthetic · calculated locally</span></div>
        {result && parsed.success ? <>
          <p className="table-note">{result.mode === 'greedy' ? 'Greedy decoding: every draw picks the top token.' : `${kept} of ${n} tokens can be sampled.`} Bars show the final probability; the thin line shows how often each token was drawn in {parsed.data.draws} draws (seed {parsed.data.seed}).</p>
          <div className="probability-chart" aria-label="Final probabilities and sample frequencies (synthetic)">{settings.tokens.map((token, i) =>
            <div className={`probability-row${result.status[i] === 'kept' ? '' : ' removed'}`} key={i}><span className="token-label">{token}</span>
              <div className="bar-track" aria-hidden="true"><span style={{ width: `${result.finalProbabilities[i] * 100}%` }} /><i style={{ width: `${result.counts[i] / parsed.data.draws * 100}%` }} /></div>
              <output data-testid={`final-${i}`}>{percent(result.finalProbabilities[i])}</output></div>)}</div>
          <DataTable caption="Synthetic logits through each step: after temperature, filter decision, final probability and sample count" columns={['Token', 'Logit', 'After temperature', 'Filter', 'Final', 'Drawn']}
            rows={settings.tokens.map((token, i) => [token, parsed.data.logits[i], percent(result.temperatureProbabilities[i]),
              <span data-testid={`status-${i}`}>{statusLabel[result.status[i]]}</span>, percent(result.finalProbabilities[i]), <span data-testid={`count-${i}`}>{result.counts[i]}</span>])} />
          <p className="table-note" data-testid="sequence">First draws: {result.sequence.slice(0, 20).map(i => settings.tokens[i]).join(' · ')}</p>
          <div className="button-row" style={{ marginTop: 12 }}>
            <button onClick={() => { setRuns(current => [...current.slice(-2), { label: `Run ${runNumber}`, settings: describe(), probabilities: result.finalProbabilities, tokens: [...settings.tokens] }]); setRunNumber(value => value + 1); }}>Save this run to compare</button>
            {runs.length > 0 && <button onClick={() => setRuns([])}>Clear saved runs</button>}
          </div>
          {runs.length > 0 && <DataTable caption="Saved runs (synthetic logits) · final probability per token" columns={['Run', 'Settings', ...runs[runs.length - 1].tokens]}
            rows={runs.map(run => [run.label, run.settings, ...runs[runs.length - 1].tokens.map((_, i) => run.probabilities[i] === undefined ? '—' : percent(run.probabilities[i]))])} />}
        </> : <div className="validation-message" role="alert"><h3>Check your settings</h3>
          <p>Logits must be from −20 to 20, temperature 0 to 5, top-k a whole number up to the number of tokens, top-p above 0 and at most 1, and draws 1 to 1,000. Labels must be different and not empty.</p>
          <ul>{parsed.error?.issues.slice(0, 3).map((issue, i) => <li key={i}>{issue.message}</li>)}</ul></div>}
      </section>
    </div>

    <section className="panel challenge" aria-labelledby="challenge-title"><span className="step-label">04 / CHALLENGE</span>
      <h2 id="challenge-title">Exactly two choices, no runaway leader</h2>
      <p>Set the controls so that <strong>exactly two</strong> tokens can be sampled and the most likely one has <strong>between 60% and 80%</strong>.</p>
      <p className="feedback" role="status" data-testid="challenge-feedback">{!result ? 'Fix the settings to check your answer.' : challengeDone
        ? `Challenge complete. Two tokens remain and the leader has ${percent(top)}.` : `Not yet. ${kept} token${kept === 1 ? '' : 's'} can be sampled and the leader has ${percent(top)}.`}</p>
      <details><summary>Hint</summary><p>Top-k 2 keeps two tokens. Then change the temperature to move the leader’s share into the range.</p></details>
    </section>

    <ScenarioPanel experimentId="decoding-sampling" parameters={parsed.success ? parsed.data : null} challengeComplete={challengeDone}
      onRestore={value => { const restored = SamplingInputSchema.safeParse(value); if (!restored.success) return; const data = restored.data;
        setSettings({ tokens: [...data.tokens], logits: data.logits.map(String), temperature: String(data.temperature), topK: String(data.topK), topP: String(data.topP), seed: String(data.seed), draws: String(data.draws) }); }} />
    <section className="panel mathematics" aria-labelledby="math-title"><span className="step-label">05 / EXPLAIN</span><h2 id="math-title">The order of operations</h2>
      <ol className="steps-list"><li><strong>Temperature:</strong> divide every logit by T. T below 1 stretches gaps; above 1 shrinks them. T = 0 skips sampling and takes the top token.</li>
        <li><strong>Softmax:</strong> turn the scaled logits into probabilities that sum to one.</li>
        <li><strong>Top-k:</strong> keep only the k most probable tokens (ties keep the earlier token).</li>
        <li><strong>Top-p (nucleus):</strong> from the most probable down, keep tokens until their combined probability reaches p.</li>
        <li><strong>Renormalize and sample:</strong> rescale the kept probabilities to sum to one, then draw with the seeded generator.</li></ol>
      <div className="formula">pᵢ = exp(zᵢ / T) / Σⱼ exp(zⱼ / T), then filter and renormalize over the kept tokens</div>
      <p>Changing the order changes results. For example, top-p measured before or after top-k can keep different tokens. This page always uses the order above, which matches the default order in Hugging Face Transformers.</p>
    </section>
    <div className="detail-grid"><section className="panel"><h2>Assumptions & limits</h2><ul>{samplingExperiment.assumptions.map(assumption => <li key={assumption}>{assumption}</li>)}</ul>
      <p className="table-note">{samplingExperiment.units} Version {samplingExperiment.version}. Reference-tested; independent scientific review pending.</p></section>
      <section className="panel"><h2>Learning objectives</h2><ul>{samplingExperiment.learningObjectives.map(objective => <li key={objective}>{objective}</li>)}</ul>
        <p>Softmax itself is explained in <a href="/studio/conceptlab/softmax/">Scores to probabilities</a>.</p></section></div>
    <ReferencePanel references={samplingExperiment.references} />
  </>;
}
