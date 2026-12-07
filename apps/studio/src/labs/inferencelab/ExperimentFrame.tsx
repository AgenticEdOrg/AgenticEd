import { useState } from 'react';
import type { ReactNode } from 'react';
import { createScenario, MAX_SCENARIO_BYTES, parseScenario, scenarioStorageKey, serializeScenario } from '@agenticed/experiment-core';
import type { ExperimentDefinition, ParameterLimit, z } from '@agenticed/experiment-core';
import { crossLabLinks, experiments, glossary } from '@agenticed/experiment-registry';
import type { GlossaryKey } from '@agenticed/experiment-registry';
import { EvidenceBadge, NumberControl, ReferencePanel, ScenarioFiles, Term, TermArea } from '@agenticed/visualization';

/** A glossary word on an InferenceLab page: press it to see a plain-English definition. */
export const G = ({ k, children }: { k: GlossaryKey; children: ReactNode }) => <Term definition={glossary[k]}>{children}</Term>;

/** Reviewer details per experiment: the PROPOSED decisions it depends on and where its tests live. */
const reviewNotes: Record<string, { decisions: string; tests: string }> = {
  'gpu-memory': { decisions: 'IL-D01 (model presets), IL-D11 (local saves)', tests: 'tests/studio/unit/memory.test.mts, tests/studio/unit/challenges.test.mts' },
  'kv-cache-paging': { decisions: 'IL-D06 (paging rules), IL-D10 (random numbers), IL-D11', tests: 'tests/studio/unit/kv-paging.test.mts, tests/studio/unit/challenges.test.mts' },
  'quantization': { decisions: 'IL-D03 (integer ranges and scale), IL-D04 (float rounding), IL-D05 (zero and underflow scales), IL-D11', tests: 'tests/studio/unit/quantization.test.mts, tests/studio/unit/challenges.test.mts' },
  'prefill-decode': { decisions: 'IL-D01, IL-D02 (example hardware), IL-D07 (work model), IL-D11', tests: 'tests/studio/unit/prefill-decode.test.mts, tests/studio/unit/challenges.test.mts' },
  'batching': { decisions: 'IL-D08 (scheduling), IL-D09 (caps), IL-D10, IL-D11', tests: 'tests/studio/unit/batching.test.mts, tests/studio/unit/challenges.test.mts' }
};

/** Collapsed details for reviewers. Assumptions and units stay visible on the page, as the plan requires. */
function ForReviewers({ experiment }: { experiment: ExperimentDefinition }) {
  const notes = reviewNotes[experiment.id];
  return <details className="panel for-reviewers"><summary>For reviewers</summary><dl>
    <dt>Experiment</dt><dd>{experiment.id}, version {experiment.version}</dd>
    <dt>Evidence</dt><dd>{experiment.evidenceType}; runs in the browser, no GPU or API</dd>
    <dt>Review status</dt><dd>{experiment.reviewStatus}: reference fixtures tested; independent scientific review pending</dd>
    {notes && <><dt>Proposed decisions</dt><dd>{notes.decisions} (docs/studio/INFERENCELAB_ASSESSMENT.md)</dd><dt>Tests</dt><dd>{notes.tests}</dd></>}
  </dl></details>;
}

/** What a page gives the frame so its inputs can be saved, exported and imported. */
export type ScenarioSupport<T> = {
  schema: z.ZodType<T>;
  /** Current valid inputs, or null while any input is invalid. */
  current: T | null;
  summary?: () => readonly (readonly [string, string])[];
  /** Put imported inputs into the form. Return an error message if this page cannot show them. */
  apply: (parameters: T) => string | null;
};

/** Links to experiments that come before or after this one, and ConceptLab experiments that share a concept. */
function RelatedLinks({ experiment }: { experiment: ExperimentDefinition }) {
  const links = [
    ...experiment.prerequisiteIds.flatMap(id => experiments.filter(item => item.id === id).map(item => ['Before this', item] as const)),
    ...experiments.filter(item => item.prerequisiteIds.includes(experiment.id)).map(item => ['Next', item] as const),
    ...experiments.filter(item => item.lab === 'conceptlab' && item.conceptIds.some(id => experiment.conceptIds.includes(id))).map(item => ['Concept', item] as const),
    // ConceptLab experiments that point here (for example Attention points to the KV cache).
    ...Object.entries(crossLabLinks).filter(([, link]) => link?.lab === 'inferencelab' && experiment.conceptIds.includes(link.concept))
      .flatMap(([id]) => experiments.filter(item => item.id === id).map(item => ['Concept', item] as const))
  ];
  const unique = links.filter(([kind, item], i) => links.findIndex(([k, other]) => k === kind && other.id === item.id) === i);
  return <nav className="panel panel-gap" aria-labelledby="related-title"><h2 id="related-title">Where to go next</h2>
    <ul className="related-links">{unique.map(([kind, item]) => <li key={`${kind}-${item.id}`}>{kind}: <a href={item.route}>{item.title}</a></li>)}
      <li><a href="/studio/inferencelab/">All InferenceLab experiments</a></li><li><a href="/studio/">AI Studio catalog</a></li></ul></nav>;
}

/** Text typed in a form becomes a number; empty text becomes NaN so validation rejects it. */
export const toNumber = (text: string) => text.trim() === '' ? NaN : Number(text);
export const count = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 2 });
export const toNumbers = <K extends string>(fields: Record<K, string>) =>
  Object.fromEntries(Object.entries<string>(fields).map(([key, value]) => [key, toNumber(value)])) as Record<K, number>;

/** Number inputs stay as text while typing, so half-typed values are never replaced. */
export function useTextFields<T extends object>(defaults: T) {
  type K = Extract<keyof T, string>;
  const toText = (values: object) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value)])) as Record<K, string>;
  const [fields, setFields] = useState(() => toText(defaults));
  return {
    fields,
    set: (key: K, value: string) => setFields(current => ({ ...current, [key]: value })),
    merge: (values: Partial<T>) => setFields(current => ({ ...current, ...toText(values) })),
    reset: () => setFields(toText(defaults))
  };
}

export function FieldGrid<K extends string>({ fields, set, items, limits, decimals = [] }: {
  fields: Record<K, string>; set: (key: K, value: string) => void; items: readonly { key: K; label: string }[];
  limits: Readonly<Record<string, Readonly<ParameterLimit>>>; decimals?: readonly K[];
}) {
  return <div className="field-grid">{items.map(({ key, label }) => <NumberControl key={key} label={label} value={fields[key]} integer={!decimals.includes(key)}
    minimum={limits[key].minimum} maximum={limits[key].maximum} unit={limits[key].unit} onChange={value => set(key, value)} />)}</div>;
}

export function ValidationMessage({ issues }: { issues: readonly { path: readonly PropertyKey[]; message: string }[] }) {
  return <div className="validation-message" role="alert"><h3>Check your inputs</h3><p>Results are hidden until every input is valid.</p>
    <ul>{issues.slice(0, 5).map((issue, i) => <li key={i}>{issue.path.map(String).join(' ') || 'Input'}: {issue.message}</li>)}</ul></div>;
}

/** Shared layout for every InferenceLab experiment page. */
export type Challenge = {
  question: string;
  /** Shown only after a wrong answer, so the hint responds to the learner's attempt. */
  hint: ReactNode;
  answers: readonly { label: string; feedback: string; correct: boolean }[];
  /** Short "What you just learned" card shown after the correct answer. */
  learned: string;
};

export function ExperimentFrame<T extends object>({ experiment, eyebrow, title, lead, why, children, challenge, scenario }: {
  experiment: ExperimentDefinition; eyebrow: string; title: ReactNode; lead: ReactNode; why: ReactNode; children: ReactNode;
  challenge: Challenge; scenario?: ScenarioSupport<T>;
}) {
  const [answer, setAnswer] = useState<number | null>(null);
  const [tried, setTried] = useState<readonly number[]>([]);
  const chosen = answer === null ? null : challenge.answers[answer];
  const wrongTries = tried.filter(i => !challenge.answers[i].correct).length;
  const choose = (i: number) => { setAnswer(i); setTried(current => current.includes(i) ? current : [...current, i]); };
  return <>
    <div className="breadcrumb"><a href="/studio/inferencelab/">InferenceLab</a><span aria-hidden="true">/</span><span>{experiment.title}</span></div>
    <header className="page-heading compact"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><TermArea><p className="lead">{lead}</p><p className="why-line" data-testid="why-line"><strong>Why this matters:</strong> {why}</p></TermArea><EvidenceBadge type={experiment.evidenceType} /></header>
    <section className="prediction" aria-labelledby="prediction-title"><div><span className="step-label">PREDICT</span><h2 id="prediction-title">{challenge.question}</h2></div>
      <div className="prediction-actions"><div className="button-row">{challenge.answers.map((item, i) => <button key={item.label} aria-pressed={answer === i}
        className={tried.includes(i) && !item.correct && answer !== i ? 'tried' : undefined} onClick={() => choose(i)}>{item.label}</button>)}</div>
        <div role="status" data-testid="challenge-feedback">
          <p className="feedback">{chosen === null ? 'Choose an answer, then test it below.' : chosen.feedback}</p>
          {chosen && !chosen.correct && <TermArea><p className="hint-note"><strong>Hint:</strong> {challenge.hint} {wrongTries > 1 ? 'Change the inputs below and watch the numbers, then try again.' : 'Try another answer.'}</p></TermArea>}
          {chosen?.correct && <div className="learned-card"><h3>What you just learned</h3><p>{challenge.learned}</p>{wrongTries > 0 && <p>Found after {wrongTries} wrong {wrongTries === 1 ? 'guess' : 'guesses'}. Wrong guesses are part of learning by prediction.</p>}</div>}
        </div></div></section>
    {children}
    {scenario && <section className="panel panel-gap" aria-labelledby="files-title"><h2 id="files-title">Save, export or import inputs</h2>
      <ScenarioFiles fileName={`agenticed-${experiment.id}-scenario.json`} storageKey={scenarioStorageKey(experiment.id)} maxBytes={MAX_SCENARIO_BYTES} disabled={scenario.current === null}
        getFile={() => scenario.current === null ? null : serializeScenario(createScenario(experiment, scenario.current, scenario.summary?.()))}
        onLoad={text => { const result = parseScenario(text, experiment, scenario.schema); return result.ok ? scenario.apply(result.parameters) : result.error; }} /></section>}
    <div className="detail-grid"><section className="panel"><h2>Learning objectives</h2><ul>{experiment.learningObjectives.map(item => <li key={item}>{item}</li>)}</ul></section>
      <section className="panel"><h2>Assumptions & limits</h2><ul>{experiment.assumptions.map(item => <li key={item}>{item}</li>)}</ul><p className="table-note">{experiment.units}</p></section></div>
    <ReferencePanel references={experiment.references} />
    <ForReviewers experiment={experiment} />
    <RelatedLinks experiment={experiment} />
  </>;
}
