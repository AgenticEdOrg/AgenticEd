import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ExperimentDefinition, ParameterLimit } from '@agenticed/experiment-core';
import { EvidenceBadge, NumberControl, ReferencePanel } from '@agenticed/visualization';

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
export function ExperimentFrame({ experiment, eyebrow, title, lead, children, challenge }: {
  experiment: ExperimentDefinition; eyebrow: string; title: ReactNode; lead: string; children: ReactNode;
  challenge: { question: string; hint: string; answers: readonly { label: string; feedback: string }[] };
}) {
  const [answer, setAnswer] = useState<number | null>(null);
  return <>
    <div className="breadcrumb"><a href="/studio/inferencelab/">InferenceLab</a><span aria-hidden="true">/</span><span>{experiment.title}</span></div>
    <header className="page-heading compact"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="lead">{lead}</p><EvidenceBadge type={experiment.evidenceType} /></header>
    <section className="prediction" aria-labelledby="prediction-title"><div><span className="step-label">PREDICT</span><h2 id="prediction-title">{challenge.question}</h2><p>{challenge.hint}</p></div>
      <div className="prediction-actions"><div className="button-row">{challenge.answers.map((item, i) => <button key={item.label} aria-pressed={answer === i} onClick={() => setAnswer(i)}>{item.label}</button>)}</div>
        <p className="feedback" role="status">{answer === null ? 'Choose an answer, then test it below.' : challenge.answers[answer].feedback}</p></div></section>
    {children}
    <div className="detail-grid"><section className="panel"><h2>Learning objectives</h2><ul>{experiment.learningObjectives.map(item => <li key={item}>{item}</li>)}</ul></section>
      <section className="panel"><h2>Assumptions & limits</h2><ul>{experiment.assumptions.map(item => <li key={item}>{item}</li>)}</ul><p className="table-note">{experiment.units} Version {experiment.version}. Reference fixtures tested; independent scientific review pending.</p></section></div>
    <ReferencePanel references={experiment.references} />
  </>;
}
