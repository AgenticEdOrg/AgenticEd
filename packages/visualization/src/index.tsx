import { useId } from 'react';
import type { ReactNode } from 'react';
import type { Evidence, Reference } from '@agenticed/experiment-core';

export function EvidenceBadge({ type }: { type: Evidence }) {
  return <span className={`evidence-badge evidence-${type}`}>{type === 'illustrative' ? 'Illustrative inputs · calculated results' : type === 'simulated' ? 'Simulated result' : 'Measured result'}</span>;
}

export function NumberControl({ label, value, onChange, minimum, maximum }: {
  label: string; value: string; onChange: (value: string) => void; minimum: number; maximum: number;
}) {
  const id = useId();
  const valid = value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= minimum && Number(value) <= maximum;
  return <div className="number-control">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="number" value={value} min={minimum} max={maximum} step="any"
      aria-invalid={!valid} aria-describedby={`${id}-hint`} onChange={event => onChange(event.target.value)} />
    <span id={`${id}-hint`} className={valid ? 'control-hint' : 'control-hint invalid'}>
      {valid ? `${minimum} to ${maximum}` : `Enter a number from ${minimum} to ${maximum}.`}
    </span>
  </div>;
}

export function DataTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: ReactNode[][] }) {
  return <div className="table-scroll" role="region" aria-label={caption} tabIndex={0}>
    <table><caption>{caption}</caption><thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{cell}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}

export function ReferencePanel({ references }: { references: readonly Reference[] }) {
  return <section className="reference-panel" aria-labelledby="reference-title"><h2 id="reference-title">References</h2>
    <ul>{references.map(reference => <li key={reference.url}><a href={reference.url} rel="noreferrer">{reference.title} <span aria-hidden="true">↗</span></a><p>{reference.note}</p></li>)}</ul>
  </section>;
}
