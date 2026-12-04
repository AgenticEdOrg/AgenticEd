import { useState } from 'react';
import type { ReactNode } from 'react';
import { createScenario, MAX_SCENARIO_BYTES, parseScenario, scenarioStorageKey, serializeScenario } from '@agenticed/experiment-core';
import type { ExperimentDefinition, ParameterLimit, z } from '@agenticed/experiment-core';
import { experiments } from '@agenticed/experiment-registry';
import { EvidenceBadge, NumberControl, ReferencePanel, ScenarioFiles } from '@agenticed/visualization';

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
    ...experiments.filter(item => item.lab === 'conceptlab' && item.conceptIds.some(id => experiment.conceptIds.includes(id))).map(item => ['Concept', item] as const)
  ];
  return <nav className="panel panel-gap" aria-labelledby="related-title"><h2 id="related-title">Where to go next</h2>
    <ul className="related-links">{links.map(([kind, item]) => <li key={`${kind}-${item.id}`}>{kind}: <a href={item.route}>{item.title}</a></li>)}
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
export function ExperimentFrame<T extends object>({ experiment, eyebrow, title, lead, children, challenge, scenario }: {
  experiment: ExperimentDefinition; eyebrow: string; title: ReactNode; lead: string; children: ReactNode;
  challenge: { question: string; hint: string; answers: readonly { label: string; feedback: string }[] };
  scenario?: ScenarioSupport<T>;
}) {
  const [answer, setAnswer] = useState<number | null>(null);
  return <>
    <div className="breadcrumb"><a href="/studio/inferencelab/">InferenceLab</a><span aria-hidden="true">/</span><span>{experiment.title}</span></div>
    <header className="page-heading compact"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="lead">{lead}</p><EvidenceBadge type={experiment.evidenceType} /></header>
    <section className="prediction" aria-labelledby="prediction-title"><div><span className="step-label">PREDICT</span><h2 id="prediction-title">{challenge.question}</h2><p>{challenge.hint}</p></div>
      <div className="prediction-actions"><div className="button-row">{challenge.answers.map((item, i) => <button key={item.label} aria-pressed={answer === i} onClick={() => setAnswer(i)}>{item.label}</button>)}</div>
        <p className="feedback" role="status">{answer === null ? 'Choose an answer, then test it below.' : challenge.answers[answer].feedback}</p></div></section>
    {children}
    {scenario && <section className="panel panel-gap" aria-labelledby="files-title"><h2 id="files-title">Save, export or import inputs</h2>
      <ScenarioFiles fileName={`agenticed-${experiment.id}-scenario.json`} storageKey={scenarioStorageKey(experiment.id)} maxBytes={MAX_SCENARIO_BYTES} disabled={scenario.current === null}
        getFile={() => scenario.current === null ? null : serializeScenario(createScenario(experiment, scenario.current, scenario.summary?.()))}
        onLoad={text => { const result = parseScenario(text, experiment, scenario.schema); return result.ok ? scenario.apply(result.parameters) : result.error; }} /></section>}
    <div className="detail-grid"><section className="panel"><h2>Learning objectives</h2><ul>{experiment.learningObjectives.map(item => <li key={item}>{item}</li>)}</ul></section>
      <section className="panel"><h2>Assumptions & limits</h2><ul>{experiment.assumptions.map(item => <li key={item}>{item}</li>)}</ul><p className="table-note">{experiment.units} Version {experiment.version}. Reference fixtures tested; independent scientific review pending.</p></section></div>
    <ReferencePanel references={experiment.references} />
    <RelatedLinks experiment={experiment} />
  </>;
}
