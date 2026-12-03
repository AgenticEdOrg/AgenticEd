import { useId } from 'react';
import type { CSSProperties, ReactNode } from 'react';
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

/** Editable numeric matrix. Each cell is a labelled number input, so it works with keyboard and screen readers. */
export function MatrixEditor({ name, caption, values, rowLabels, columnLabels, minimum, maximum, onChange }: {
  name: string; caption: string; values: string[][]; rowLabels: string[]; columnLabels: string[];
  minimum: number; maximum: number; onChange: (row: number, column: number, value: string) => void;
}) {
  const valid = (value: string) => value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= minimum && Number(value) <= maximum;
  return <div className="table-scroll matrix-editor" role="region" aria-label={caption} tabIndex={-1}>
    <table><caption>{caption}</caption>
      <thead><tr><th scope="col"><span className="sr-only">Token</span></th>{columnLabels.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{values.map((row, i) => <tr key={i}><th scope="row">{rowLabels[i]}</th>{row.map((value, j) =>
        <td key={j}><input type="number" inputMode="decimal" step="any" min={minimum} max={maximum} value={value}
          aria-label={`${name} row ${rowLabels[i]}, column ${columnLabels[j]}`} aria-invalid={!valid(value)}
          data-testid={`${name}-${i}-${j}`} onChange={event => onChange(i, j, event.target.value)} /></td>)}</tr>)}</tbody>
    </table>
  </div>;
}

/**
 * Matrix shown as a table whose cells are shaded by value. Numbers are always printed,
 * so colour never carries meaning on its own. A null value marks a masked position.
 */
export function Heatmap({ caption, values, rowLabels, columnLabels, format, scale, shaded = true, testId }: {
  caption: string; values: (number | null)[][]; rowLabels: string[]; columnLabels: string[];
  format: (value: number) => string; scale: 'unit' | 'diverging'; shaded?: boolean; testId: string;
}) {
  const finite = values.flat().filter((value): value is number => value !== null);
  const largest = Math.max(1e-12, ...finite.map(Math.abs));
  const shade = (value: number) => {
    const strength = scale === 'unit' ? Math.min(1, Math.max(0, value)) : Math.abs(value) / largest;
    return { strength, tone: scale === 'diverging' && value < 0 ? 'negative' : 'positive' };
  };
  return <div className="table-scroll" role="region" aria-label={caption} tabIndex={0}>
    <table className={shaded ? 'heatmap' : 'heatmap plain'}><caption>{caption}</caption>
      <thead><tr><th scope="col"><span className="sr-only">Query token</span></th>{columnLabels.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{values.map((row, i) => <tr key={i}><th scope="row">{rowLabels[i]}</th>{row.map((value, j) => {
        if (value === null) return <td key={j} className="masked-cell" data-testid={`${testId}-${i}-${j}`}><span aria-hidden="true">−∞</span><span className="sr-only">masked</span></td>;
        const { strength, tone } = shade(value);
        return <td key={j} data-testid={`${testId}-${i}-${j}`} className={`heat-${tone}${shaded && strength > 0.55 ? ' strong' : ''}`}
          style={shaded ? { '--heat': `${Math.round(strength * 85)}%` } as CSSProperties : undefined}>{format(value)}</td>;
      })}</tr>)}</tbody>
    </table>
  </div>;
}
