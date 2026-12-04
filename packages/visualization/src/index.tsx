import { useId } from 'react';
import type { ReactNode } from 'react';
import type { Evidence, Reference } from '@agenticed/experiment-core';

export function EvidenceBadge({ type }: { type: Evidence }) {
  return <span className={`evidence-badge evidence-${type}`}>{type === 'illustrative' ? 'Illustrative inputs · calculated results' : type === 'simulated' ? 'Simulated result' : 'Measured result'}</span>;
}

export function NumberControl({ label, value, onChange, minimum, maximum, unit, integer = false }: {
  label: string; value: string; onChange: (value: string) => void; minimum: number; maximum: number; unit?: string; integer?: boolean;
}) {
  const id = useId();
  const valid = value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= minimum && Number(value) <= maximum && (!integer || Number.isInteger(Number(value)));
  return <div className="number-control">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="number" value={value} min={minimum} max={maximum} step="any"
      aria-invalid={!valid} aria-describedby={`${id}-hint`} onChange={event => onChange(event.target.value)} />
    <span id={`${id}-hint`} className={valid ? 'control-hint' : 'control-hint invalid'}>
      {valid ? `${minimum} to ${maximum}${unit ? ` ${unit}` : ''}` : `Enter a ${integer ? 'whole ' : ''}number from ${minimum} to ${maximum}.`}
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

export function SelectControl({ label, value, options, onChange }: {
  label: string; value: string; options: readonly { value: string; label: string }[]; onChange: (value: string) => void;
}) {
  const id = useId();
  return <div className="select-control"><label htmlFor={id}>{label}</label>
    <select id={id} value={value} onChange={event => onChange(event.target.value)}>{options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>;
}

/** One bar split into parts. The visible legend carries every value, so color is never the only cue. */
export function StackedBar({ label, parts, total }: {
  label: string; parts: readonly { name: string; value: number; text: string }[]; total: number;
}) {
  return <div className="stacked-chart" role="group" aria-label={label}>
    <div className="stacked-bar" aria-hidden="true">{parts.map((part, i) => <span key={part.name} className={`series-${i + 1}`} style={{ width: `${total > 0 ? part.value / total * 100 : 0}%` }} />)}</div>
    <ul className="chart-legend">{parts.map((part, i) => <li key={part.name}><span className={`legend-swatch series-${i + 1}`} aria-hidden="true" />{part.name}: <strong>{part.text}</strong> ({total > 0 ? (part.value / total * 100).toFixed(1) : '0.0'}%)</li>)}</ul>
  </div>;
}

/** Side-by-side table of a pinned scenario and the current one. */
export function ScenarioComparison({ caption, rows, onPin, onClear, pinned, disabled = false }: {
  caption: string; rows: readonly { name: string; pinned: string; current: string }[]; onPin: () => void; onClear: () => void; pinned: boolean; disabled?: boolean;
}) {
  return <div className="scenario-comparison"><div className="button-row"><button onClick={onPin} disabled={disabled}>{pinned ? 'Replace scenario A' : 'Save as scenario A'}</button>{pinned && <button onClick={onClear}>Clear comparison</button>}</div>
    {pinned ? <DataTable caption={caption} columns={['Quantity', 'Scenario A', 'Current']} rows={rows.map(row => [row.name, row.pinned, row.current])} /> : <p>Save the current inputs as scenario A. Then change something to compare.</p>}</div>;
}
