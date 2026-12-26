import { useRef, useState } from 'react';
import { example, generate, proposal } from './paper';
import type { Paper } from './paper';
import './writer.css';

export default function ResearchLab() {
  const [problem, setProblem] = useState('');
  const [result, setResult] = useState<{ paper: Paper; ai: boolean }>();
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const preview = useRef<HTMLElement>(null);
  const label = result?.ai ? 'On-device AI draft' : 'Offline template draft';
  const status = label + ' · Proposed study · No results or sources verified';

  async function write() {
    if (!problem.trim() || busy) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setResult(undefined);
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const output = await generate(problem.trim(), controller.signal);
      if (request.current === controller) setResult(output);
    } catch {
      if (request.current === controller) setResult({ paper: proposal(problem.trim()), ai: false });
    } finally {
      clearTimeout(timer);
      if (request.current === controller) {
        setBusy(false);
        requestAnimationFrame(() => preview.current?.focus());
      }
    }
  }

  function download() {
    if (!result) return;
    const text = [status, ...Object.entries(result.paper).map(([name, body]) =>
      name === 'Title' ? '# ' + body : '## ' + name + '\n\n' + body)].join('\n\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    link.download = 'research-draft.md';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }

  return <section className="writer" aria-label="Paper writer">
    <form onSubmit={e => { e.preventDefault(); void write(); }}>
      <label htmlFor="problem">Problem statement</label>
      <textarea id="problem" rows={4} disabled={busy} maxLength={3000} value={problem}
        placeholder={example} onChange={e => { setProblem(e.target.value); setResult(undefined); }} />
      <div className="button-row">
        <button disabled={busy || !problem.trim()}>Generate paper</button>
        {busy ? <button type="button" onClick={() => { request.current?.abort(); request.current = null; setBusy(false); }}>Cancel</button>
          : <button type="button" onClick={() => { setProblem(example); setResult(undefined); }}>Try an example</button>}
      </div>
      <p className="muted" role="status">{busy ? 'Drafting your paper…' : 'Uses on-device AI when available, otherwise an offline template. Download your draft before leaving.'}</p>
    </form>
    {result && <article ref={preview} tabIndex={-1} aria-label="Research draft">
      <div className="button-row"><span className="eyebrow">{status}</span><button onClick={download}>Download Markdown</button></div>
      <h2>{result.paper.Title}</h2>
      {Object.entries(result.paper).slice(1).map(([name, body]) => <section key={name}><h3>{name}</h3><p>{body}</p></section>)}
    </article>}
  </section>;
}
