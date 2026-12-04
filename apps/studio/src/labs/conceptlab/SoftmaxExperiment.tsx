import { useState } from 'react';
import { softmax, SoftmaxInputSchema } from '@agenticed/experiment-core';
import { softmaxExperiment } from '@agenticed/experiment-registry';
import { DataTable, EvidenceBadge, NumberControl, ReferencePanel } from '@agenticed/visualization';
import { ScenarioPanel } from '../../shell/ScenarioPanel';

const names = ['A', 'B', 'C'];
const defaults = ['2', '1', '0'];
const format = (value: number) => value !== 0 && Math.abs(value) < 0.0001 ? value.toExponential(4) : value.toFixed(4);

export function SoftmaxExperiment() {
  const [values, setValues] = useState(defaults);
  const [prediction, setPrediction] = useState<string | null>(null);
  const parsed = SoftmaxInputSchema.safeParse({ scores: values.map(value => value.trim() === '' ? NaN : Number(value)) });
  const result = parsed.success ? softmax(parsed.data) : null;
  const setPreset = (preset: string[]) => setValues([...preset]);
  return <>
    <div className="breadcrumb"><a href="/studio/conceptlab/">ConceptLab</a><span aria-hidden="true">/</span><span>Foundation experiment</span></div>
    <header className="page-heading compact"><p className="eyebrow">SOFTMAX · BEGINNER · BROWSER CALCULATION</p>
      <h1>Scores to <em>probabilities.</em></h1><p className="lead">A score is relative. A probability is a share of the whole. Change three scores and watch the connection.</p>
      <EvidenceBadge type={softmaxExperiment.evidenceType} />
    </header>
    <section className="prediction" aria-labelledby="prediction-title"><div><span className="step-label">01 / PREDICT</span><h2 id="prediction-title">What if all three scores are equal?</h2><p>Choose a prediction, then try the equal-scores preset.</p></div>
      <div className="prediction-actions"><div className="button-row">
        <button aria-pressed={prediction === 'equal'} onClick={() => setPrediction('equal')}>Equal probabilities</button>
        <button aria-pressed={prediction === 'first'} onClick={() => setPrediction('first')}>A gets everything</button>
      </div><p className="feedback" role="status">{prediction === 'equal' ? 'Yes. Equal scores give equal exponential weights, so each gets one third.' : prediction === 'first' ? 'Softmax does not break ties by position. Equal scores receive equal shares.' : 'Make a prediction before changing the inputs.'}</p></div>
    </section>
    <div className="experiment-layout">
      <section className="panel controls-panel" aria-labelledby="controls-title"><span className="step-label">02 / CHANGE</span><h2 id="controls-title">Set your scores</h2><p className="muted">Three dimensionless inputs. No model or API involved.</p>
        <div className="score-inputs">{names.map((name, i) => <NumberControl key={name} label={`Score ${name}`} value={values[i]} minimum={-20} maximum={20} onChange={value => setValues(current => current.map((item, index) => index === i ? value : item))} />)}</div>
        <div className="preset-list"><span className="small-label">TRY A COMPARISON</span><button onClick={() => setPreset(['0', '0', '0'])}>Equal scores <span>0 / 0 / 0</span></button><button onClick={() => setPreset(['5', '0', '0'])}>One clear leader <span>5 / 0 / 0</span></button><button onClick={() => setPreset(['12', '11', '10'])}>Same differences <span>12 / 11 / 10</span></button></div>
        <button className="text-button" onClick={() => { setPreset(defaults); setPrediction(null); }}>Reset experiment</button>
      </section>
      <section className="panel result-panel" aria-labelledby="results-title"><div className="section-top"><div><span className="step-label">03 / OBSERVE</span><h2 id="results-title">The probability distribution</h2></div><span className="live-label">Calculated locally</span></div>
        {result ? <><div className="probability-chart" aria-label="Calculated probabilities">{result.probabilities.map((probability, i) => <div className="probability-row" key={names[i]}><span className="token-label">{names[i]}</span><div className="bar-track" aria-hidden="true"><span style={{ width: `${probability * 100}%` }} /></div><output data-testid={`probability-${names[i]}`} aria-label={`Probability ${names[i]}`}>{(probability * 100).toFixed(2)}%</output></div>)}</div>
          <div className="result-summary" role="status" aria-live="polite" aria-atomic="true"><span>Total probability <strong data-testid="probability-total">{result.sum.toFixed(6)}</strong></span><span>A: {(result.probabilities[0] * 100).toFixed(2)}% · B: {(result.probabilities[1] * 100).toFixed(2)}% · C: {(result.probabilities[2] * 100).toFixed(2)}%</span></div>
          <p className="insight">Try adding the same amount to every score. The probabilities stay the same: <strong>the differences are what matter.</strong></p>
        </> : <div className="validation-message" role="alert"><h3>Check your scores</h3><p>Each score must be a finite number from −20 to 20. Results are hidden until all three inputs are valid.</p></div>}
      </section>
    </div>
    <section className="panel mathematics" aria-labelledby="math-title"><span className="step-label">04 / EXPLAIN</span><h2 id="math-title">Follow every step</h2>
      <p>Subtract the maximum, take exponentials, then divide each weight by the total. Subtracting the same value from every score preserves the result and keeps exponentials bounded.</p>
      <div className="formula" aria-label="Probability i equals exponential of score i minus the maximum score, divided by the sum of all such exponentials">pᵢ = exp(sᵢ − max(s)) / Σⱼ exp(sⱼ − max(s))</div>
      {result && parsed.success ? <><DataTable caption="Calculation matrix · scores, weights and normalized probabilities" columns={['Input', 'Score', 'Score − max', 'Exponential weight', 'Probability']} rows={names.map((name, i) => [name, parsed.data.scores[i], format(result.shifted[i]), format(result.exponentials[i]), format(result.probabilities[i])])} /><p className="table-note">Maximum score: {result.maximum}. Sum of exponential weights: {format(result.denominator)}. Displayed numbers are rounded.</p></> : <p>Enter valid scores to inspect the calculation matrix.</p>}
    </section>
    <ScenarioPanel experimentId="scores-to-probabilities" parameters={parsed.success ? parsed.data : null}
      onRestore={value => { const restored = SoftmaxInputSchema.safeParse(value); if (restored.success) setValues(restored.data.scores.map(String)); }} />
    <div className="detail-grid"><section className="panel"><h2>Where this idea appears</h2><p>Softmax is used to normalize scores in classification and attention. This experiment isolates that operation; it does not run a classifier, an attention layer or a language model.</p><h3>Learning objectives</h3><ul>{softmaxExperiment.learningObjectives.map(objective => <li key={objective}>{objective}</li>)}</ul></section>
      <section className="panel"><h2>Assumptions & limits</h2><ul>{softmaxExperiment.assumptions.map(assumption => <li key={assumption}>{assumption}</li>)}</ul><p className="table-note">{softmaxExperiment.units} Version {softmaxExperiment.version}. Reference fixtures tested; independent scientific review pending.</p></section></div>
    <ReferencePanel references={softmaxExperiment.references} />
  </>;
}
