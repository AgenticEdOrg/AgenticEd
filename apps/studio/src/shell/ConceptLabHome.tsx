import { useRef, useState } from 'react';
import { experiments } from '@agenticed/experiment-registry';
import { exportProgress, importProgress } from '@agenticed/experiment-registry/progress';
import { clearProgress, useProgress, writeProgress } from './progressStore';

// Suggested learning path through the implemented ConceptLab experiments.
const path = ['scores-to-probabilities', 'tokenizer-comparison', 'embedding-similarity', 'attention-qkv', 'decoding-sampling'];
const conceptLab = path.map(id => experiments.find(item => item.id === id)!).filter(Boolean);

export function ConceptLabHome() {
  const { state, available, problem, update } = useProgress();
  const [difficulty, setDifficulty] = useState('all');
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const shown = conceptLab.filter(item => (difficulty === 'all' || item.difficulty === difficulty)
    && `${item.title} ${item.description} ${item.conceptIds.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()));
  const completed = conceptLab.filter(item => state.challenges[item.id]).length;
  const download = () => {
    const blob = new Blob([exportProgress(state, new Date())], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'agenticed-conceptlab-progress.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setMessage('Exported your saved scenarios and challenge progress as a file.');
  };
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    const result = importProgress(state, await file.text());
    if (result.error) setMessage(`Import failed: ${result.error}`);
    else setMessage(writeProgress(result.state) ? `Imported ${result.imported} scenario${result.imported === 1 ? '' : 's'}${result.skipped ? `; skipped ${result.skipped} that were invalid, out of date or already saved` : ''}.` : 'Import failed: this browser blocked storage.');
    if (fileInput.current) fileInput.current.value = '';
  };
  return <>
    <section aria-labelledby="path-heading"><div className="section-top"><div><p className="eyebrow">SUGGESTED PATH</p><h2 id="path-heading">ConceptLab experiments</h2></div>
      <span className="muted" data-testid="challenge-total">{completed} of {conceptLab.length} challenges completed{available ? '' : ' (progress cannot be saved in this browser)'}</span></div>
      <div className="dimension-row">
        <label>Difficulty<select aria-label="Difficulty" value={difficulty} onChange={event => setDifficulty(event.target.value)}>
          <option value="all">All</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option></select></label>
        <label>Filter by concept<input className="small-input" type="search" value={query} placeholder="e.g. attention" onChange={event => setQuery(event.target.value)} /></label>
      </div>
      <p className="sr-only" role="status">{shown.length} experiments shown</p>
      <ol className="path-list">{shown.map(item => {
        const prerequisites = item.prerequisiteIds.map(id => experiments.find(other => other.id === id)).filter(Boolean);
        const saved = state.scenarios.filter(scenario => scenario.experimentId === item.id).length;
        return <li key={item.id} className="path-item" data-testid={`path-${item.id}`}>
          <span className="lab-number" aria-hidden="true">{String(path.indexOf(item.id) + 1).padStart(2, '0')}</span>
          <div><h3><a href={item.route}>{item.title}</a></h3><p className="muted">{item.description}</p>
            <p className="table-note">{item.difficulty[0].toUpperCase() + item.difficulty.slice(1)} · {prerequisites.length ? <>Builds on {prerequisites.map((other, i) => <span key={other!.id}>{i ? ', ' : ''}<a href={other!.route}>{other!.title}</a></span>)}</> : 'No prerequisites'}
              {' · '}{saved} saved scenario{saved === 1 ? '' : 's'} · <span data-testid={`challenge-${item.id}`}>{state.challenges[item.id] ? 'Challenge completed' : 'Challenge open'}</span></p></div>
        </li>;
      })}</ol>
      {!shown.length && <div className="empty-state"><h3>No experiment matches</h3><button onClick={() => { setQuery(''); setDifficulty('all'); }}>Clear filters</button></div>}
    </section>
    <section className="panel" aria-labelledby="data-heading" style={{ marginTop: 24 }}><h2 id="data-heading">Your saved work</h2>
      <p>Saved scenarios and challenge progress stay in this browser under a Studio-only key. Academy lesson and quiz progress is separate and is never changed here.</p>
      {problem && <p className="row-warning" role="status">{problem}</p>}
      {!available ? <p className="row-warning">This browser blocks local storage, so saving, export and import are unavailable. The experiments still work.</p> : <>
        <div className="button-row">
          <button onClick={download}>Export saved work</button>
          <button onClick={() => fileInput.current?.click()}>Import saved work</button>
          <input ref={fileInput} className="sr-only" type="file" accept="application/json,.json" aria-label="Choose an exported ConceptLab file" tabIndex={-1} onChange={event => void importFile(event.target.files?.[0])} />
          {!confirmClear ? <button onClick={() => setConfirmClear(true)}>Clear saved work</button>
            : <><button className="danger" onClick={() => { setMessage(clearProgress() ? 'Cleared saved ConceptLab work from this browser.' : 'Could not clear storage.'); setConfirmClear(false); }}>Confirm: clear everything</button>
              <button onClick={() => setConfirmClear(false)}>Keep it</button></>}
        </div>
        <p className="table-note" role="status" data-testid="data-message">{message || `${state.scenarios.length} saved scenario${state.scenarios.length === 1 ? '' : 's'}.`}</p>
      </>}
    </section>
  </>;
}
