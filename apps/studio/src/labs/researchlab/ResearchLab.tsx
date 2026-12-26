import { useEffect, useRef, useState } from 'react';
import { generate, topic } from './paper';
import type { Preview, Result } from './paper';
import workflow from '../../../../../.agents/skills/research-paper-writer/references/workflow.json';
import './writer.css';

function download(result: Result) {
  const text = ['DRAFT · ' + result.mode, 'No measured results · ' + result.search,
    ...Object.entries(result.paper).map(([name, body]) => name === 'Title' ? '# ' + body : '## ' + name + '\n\n' + body)];
  if (result.sources.length) text.push('## Search candidates · Unverified\n\n' + result.query,
    ...result.sources.map(s => s.title + ' — https://doi.org/' + s.doi));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text.join('\n\n')],{type:'text/plain;charset=utf-8'}));
  link.download = result.paper.Abstract ? 'research-proposal.md' : 'research-brief.md';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function LiveProgress({stage, live}: {stage: string; live?: Preview}) {
  const [seconds, setSeconds] = useState(0);
  const index = workflow.findIndex(item => item.stage === stage);
  useEffect(() => {
    const start = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now()-start)/1000)),1000);
    return () => window.clearInterval(timer);
  }, []);
  return <section className="live-progress" aria-label="Research progress">
    <div className="live-heading">
      <strong role="status">{stage}</strong>
      <span>{index >= 0 ? 'Stage ' + (index+1) + ' of ' + workflow.length : 'Preparing'} · {seconds}s elapsed</span>
    </div>
    <progress aria-label="Writing stages completed" max={workflow.length} value={index < 0 ? undefined : index} />
    {live && <div className="live-text">
      <strong>{live.section} · Draft in progress</strong>
      <p>{live.text}</p>
    </div>}
  </section>;
}

export default function ResearchLab() {
  const [problem, setProblem] = useState('');
  const [result, setResult] = useState<Result>();
  const [stage, setStage] = useState('');
  const [live, setLive] = useState<Preview>();
  const [error, setError] = useState('');
  const [online, setOnline] = useState(false);
  const request = useRef<AbortController | null>(null);
  const preview = useRef<HTMLElement>(null);
  async function write(install = false, resume?: Result) {
    if (!problem.trim() || stage) return;
    const controller = new AbortController();
    request.current = controller;
    setError('');
    if (!resume) setResult(undefined);
    let timer: number;
    function progress(message: string) {
      if (request.current !== controller) return;
      setStage(message);
      setLive(undefined);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (request.current !== controller) return;
        request.current = null;
        controller.abort();
        setStage('');
        setError(message + ' timed out. Any completed stages are still available below.');
      }, install && message === 'Preparing the browser model' ? 600000 : 180000);
    }
    progress('Reading the research question');
    try {
      const output = await generate(problem.trim(), controller.signal, online, progress, workflow, install, checkpoint => {
        if (request.current === controller) setResult(checkpoint);
      }, resume, partial => {
        if (request.current === controller) setLive(partial);
      });
      if (request.current === controller) setResult(output);
    } catch (failure) {
      if (request.current === controller) setError(failure instanceof Error ? failure.message : 'The local writer could not start.');
    } finally {
      window.clearTimeout(timer!);
      if (request.current === controller) {
        setStage('');
        request.current = null;
        requestAnimationFrame(() => preview.current?.focus());
      }
    }
  }

  return <section className="writer" aria-label="Paper writer">
    <form onSubmit={e => { e.preventDefault(); void write(); }}>
      <label htmlFor="problem">Problem statement</label>
      <textarea id="problem" rows={3} disabled={!!stage} maxLength={3000} value={problem}
        placeholder="Describe the question or problem you want to investigate…" onChange={e => { setProblem(e.target.value); setResult(undefined); setError(''); }} />
      <label className="consent"><input type="checkbox" checked={online} disabled={!!stage}
        onChange={e => {setOnline(e.target.checked); setResult(undefined);}} /> Search Crossref for additional papers</label>
      {online && <p className="muted">External search sends this query to Crossref. Omit private information. <strong>{topic(problem).slice(0,240)}</strong></p>}
      <div className="button-row">
        <button disabled={!!stage || !problem.trim()}>Start research</button>
        {stage ? <button type="button" onClick={() => { request.current?.abort(); request.current = null; setStage(''); }}>Cancel</button>
          : null}
      </div>
      {stage ? <LiveProgress stage={stage} live={live} /> :
        <p className="muted" role="status">{error || (result ? result.mode : 'One question starts the study. Manuscript writing requires an available browser model.')}</p>}
    </form>
    {result && <article ref={preview} tabIndex={-1} aria-label="Research draft">
      <div className="button-row"><span className="eyebrow">{result.mode}</span><button onClick={() => download(result)}>Download Markdown</button></div>
      <h2>{result.paper.Title}</h2>
      <div className="record">{result.search} · No experiments run · Human review pending</div>
      {!stage && result.download && <button onClick={() => void write(true,result)}>Download browser model and write paper</button>}
      {!stage && !result.download && (result.completed || result.mode === 'Literature search') && <button onClick={() => void write(false,result)}>Resume writing</button>}
      {result.sources.length > 0 && <details><summary>Crossref candidates · Relevance unverified</summary>
        <div>Search query · {result.query}. Check each paper before citing it. Only the first three available abstracts are passed to the writer.</div>
        {result.sources.map(s => <div key={s.doi}><a href={'https://doi.org/' + s.doi} target="_blank" rel="noreferrer">{s.title}</a> · {s.abstract ? 'Abstract available' : 'Metadata only'}</div>)}
      </details>}
      {Object.entries(result.paper).slice(1).map(([name, body]) => <section key={name}>
        <h3>{name}</h3><p>{body}</p>
      </section>)}
    </article>}
  </section>;
}
