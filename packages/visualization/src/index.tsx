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

/** Line chart drawn with SVG. Decorative only: callers must also give a table with the same numbers. */
export function LineChart({ label, xLabel, yLabel, series }: {
  label: string; xLabel: string; yLabel: string; series: readonly { name: string; points: readonly (readonly [number, number])[] }[];
}) {
  const all = series.flatMap(item => item.points);
  const xMax = Math.max(1, ...all.map(point => point[0]));
  const yMax = Math.max(1, ...all.map(point => point[1]));
  const width = 600, height = 220, left = 56, bottom = 30, top = 10, right = 12;
  const x = (value: number) => left + value / xMax * (width - left - right);
  const y = (value: number) => height - bottom - value / yMax * (height - bottom - top);
  // Keep at most about 400 points per line so long runs stay fast.
  const thin = (points: readonly (readonly [number, number])[]) => points.filter((_, i) => i % Math.ceil(points.length / 400) === 0 || i === points.length - 1);
  return <figure className="line-chart"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label}. The table below lists the same values.`}>
    <line x1={left} y1={height - bottom} x2={width - right} y2={height - bottom} className="axis" />
    <line x1={left} y1={top} x2={left} y2={height - bottom} className="axis" />
    <text x={left - 6} y={top + 8} textAnchor="end" className="tick">{yMax.toLocaleString('en-US')}</text>
    <text x={left - 6} y={height - bottom} textAnchor="end" className="tick">0</text>
    <text x={width - right} y={height - 8} textAnchor="end" className="tick">{xMax.toLocaleString('en-US')}</text>
    <text x={left} y={height - 8} className="tick">{xLabel}</text>
    {series.map((item, i) => <polyline key={item.name} className={`series-${i + 1} line`} fill="none" points={thin(item.points).map(point => `${x(point[0])},${y(point[1])}`).join(' ')} />)}
  </svg><figcaption><span className="muted small">{yLabel}</span><ul className="chart-legend">{series.map((item, i) => <li key={item.name}><span className={`legend-swatch series-${i + 1}`} aria-hidden="true" />{item.name}</li>)}</ul></figcaption></figure>;
}

/** Horizontal bars with the value printed beside each one, so color and length are never the only cue. */
export function BarList({ label, rows }: { label: string; rows: readonly { name: string; value: number; text: string }[] }) {
  const largest = Math.max(0, ...rows.map(row => row.value));
  return <div className="bar-list" role="group" aria-label={label}>{rows.map(row => <div className="bar-list-row" key={row.name}>
    <span className="token-label">{row.name}</span>
    <div className="bar-track" aria-hidden="true"><span style={{ width: `${largest > 0 ? row.value / largest * 100 : 0}%` }} /></div>
    <span className="bar-value">{row.text}</span></div>)}</div>;
}

/** Log-log roofline: attainable FLOP/s = min(compute ceiling, intensity x bandwidth). Callers also give a table. */
export function RooflineChart({ label, computeCeiling, bandwidth, points }: {
  label: string; computeCeiling: number; bandwidth: number; points: readonly { name: string; intensity: number }[];
}) {
  const width = 600, height = 260, left = 64, right = 16, top = 14, bottom = 40;
  const ridge = computeCeiling / bandwidth;
  const xs = [ridge, ...points.map(p => p.intensity)].filter(v => v > 0);
  const xMin = 10 ** Math.floor(Math.log10(Math.min(...xs)) - 1), xMax = 10 ** Math.ceil(Math.log10(Math.max(...xs)) + 1);
  const yMax = 10 ** Math.ceil(Math.log10(computeCeiling) + 0.3), yMin = Math.min(10 ** Math.floor(Math.log10(xMin * bandwidth)), yMax / 1e6);
  const x = (v: number) => left + (Math.log10(v) - Math.log10(xMin)) / (Math.log10(xMax) - Math.log10(xMin)) * (width - left - right);
  const y = (v: number) => height - bottom - (Math.log10(v) - Math.log10(yMin)) / (Math.log10(yMax) - Math.log10(yMin)) * (height - top - bottom);
  const attainable = (i: number) => Math.min(computeCeiling, i * bandwidth);
  const exp = (v: number) => `1e${Math.round(Math.log10(v))}`;
  return <figure className="line-chart"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label}. The table lists the same values.`}>
    <line x1={left} y1={height - bottom} x2={width - right} y2={height - bottom} className="axis" />
    <line x1={left} y1={top} x2={left} y2={height - bottom} className="axis" />
    <polyline className="series-4 line" fill="none" points={`${x(xMin)},${y(attainable(xMin))} ${x(ridge)},${y(computeCeiling)} ${x(xMax)},${y(computeCeiling)}`} />
    {points.map((point, i) => <g key={point.name}><circle cx={x(point.intensity)} cy={y(attainable(point.intensity))} r="6" className={`dot series-${i + 1}`} />
      <text x={x(point.intensity) + 9} y={y(attainable(point.intensity)) + 16 + i * 13} className="tick">{point.name}</text></g>)}
    <text x={left - 6} y={top + 10} textAnchor="end" className="tick">{exp(yMax)}</text>
    <text x={left - 6} y={height - bottom} textAnchor="end" className="tick">{exp(yMin)}</text>
    <text x={left} y={height - 22} className="tick">{exp(xMin)}</text>
    <text x={width - right} y={height - 22} textAnchor="end" className="tick">{exp(xMax)}</text>
    <text x={(left + width) / 2} y={height - 6} textAnchor="middle" className="tick">arithmetic intensity (FLOP per byte, log scale)</text>
  </svg><figcaption className="muted small">Attainable FLOP/s (log scale). The flat line is the compute ceiling; the slope is bandwidth × intensity. They meet at the machine balance, {ridge.toPrecision(3)} FLOP/byte.</figcaption></figure>;
}
