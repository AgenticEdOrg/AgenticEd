import { useEffect, useState } from 'react';
import { completeChallenge, removeScenario, saveScenario } from '@agenticed/experiment-registry/progress';
import { crossLabLinks, experiments, labs } from '@agenticed/experiment-registry';
import { DataTable } from '@agenticed/visualization';
import { newId, useProgress } from './progressStore';

type ExperimentId = Parameters<typeof saveScenario>[1];
const preview = (value: unknown) => { const text = typeof value === 'string' ? value : JSON.stringify(value); return text.length > 80 ? `${text.slice(0, 77)}…` : text; };

/** Save/restore/compare scenarios and record challenge completion for one experiment, all in local storage. */
export function ScenarioPanel({ experimentId, parameters, onRestore, challengeComplete }: {
  experimentId: ExperimentId; parameters: unknown | null; onRestore: (parameters: unknown) => void; challengeComplete?: boolean;
}) {
  const { state, available, problem, update } = useProgress();
  const mine = state.scenarios.filter(item => item.experimentId === experimentId);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [compare, setCompare] = useState<string[]>([]);
  const challenge = state.challenges[experimentId];
  useEffect(() => { if (challengeComplete && available && !challenge) update(current => completeChallenge(current, experimentId, new Date())); }, [challengeComplete, available, challenge, experimentId, update]);
  const save = () => {
    if (parameters === null) return;
    try {
      const label = name.trim() || `Scenario ${mine.length + 1}`;
      setMessage(update(current => saveScenario(current, experimentId, label, parameters, new Date(), newId())) ? `Saved “${label}” in this browser.` : 'Saving failed: this browser blocked storage.');
      setName('');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save.'); }
  };
  const chosen = mine.filter(item => compare.includes(item.id)).slice(0, 2);
  const keys = [...new Set(chosen.flatMap(item => Object.keys((item.parameters ?? {}) as object)))];
  const related = crossLabLinks[experimentId];
  const relatedLab = related ? labs.find(lab => lab.id === related.lab) : undefined;
  // Say "available" only when that lab really has an experiment for the shared concept.
  const relatedAvailable = related ? experiments.some(item => item.lab === related.lab && item.conceptIds.includes(related.concept)) : false;
  return <section className="panel scenario-panel" aria-labelledby={`${experimentId}-scenarios`}>
    <h2 id={`${experimentId}-scenarios`}>Save and compare</h2>
    {!available ? <p className="row-warning" data-testid="storage-unavailable">Saving isn’t available because this browser blocks local storage. Everything else on this page still works.</p> : <>
      <p className="muted">Scenarios are saved only in this browser. Use the ConceptLab page to export or import them.</p>
      {problem && <p className="row-warning" role="status">{problem}</p>}
      <div className="dimension-row"><label>Scenario name<input className="small-input" maxLength={60} value={name} placeholder={`Scenario ${mine.length + 1}`} onChange={event => setName(event.target.value)} /></label>
        <button onClick={save} disabled={parameters === null}>Save scenario</button></div>
      <p className="table-note" role="status" data-testid="scenario-message">{parameters === null ? 'Fix the inputs above to save this scenario.' : message}</p>
      {mine.length > 0 && <ul className="scenario-list" aria-label="Saved scenarios">{mine.map(item => <li key={item.id}>
        <label className="compare-check"><input type="checkbox" checked={compare.includes(item.id)} onChange={event => setCompare(current => event.target.checked ? [...current.filter(id => id !== item.id), item.id].slice(-2) : current.filter(id => id !== item.id))} />
          <span><strong>{item.name}</strong> <span className="muted">{item.savedAt.slice(0, 16).replace('T', ' ')} UTC</span></span></label>
        <span className="button-row"><button onClick={() => { onRestore(item.parameters); setMessage(`Restored “${item.name}”.`); }}>Restore {item.name}</button>
          <button onClick={() => { update(current => removeScenario(current, item.id)); setCompare(current => current.filter(id => id !== item.id)); }}>Delete {item.name}</button></span>
      </li>)}</ul>}
      {chosen.length === 2 && <DataTable caption={`Comparing “${chosen[0].name}” and “${chosen[1].name}”`} columns={['Setting', chosen[0].name, chosen[1].name]}
        rows={keys.map(key => [key, preview((chosen[0].parameters as Record<string, unknown>)?.[key]), preview((chosen[1].parameters as Record<string, unknown>)?.[key])])} />}
      {challengeComplete !== undefined && <p className="table-note" data-testid="challenge-progress">{challenge ? `Challenge completed on ${challenge.completedAt.slice(0, 10)}.` : 'Challenge not completed yet.'}</p>}
    </>}
    {related && relatedLab && <p className="table-note">Related in {relatedLab.name}: {related.topic} ({relatedAvailable ? 'available' : 'planned, not available yet'}). <a href={`/studio/${relatedLab.id}/?from=${experimentId}`}>Visit {relatedLab.name}</a></p>}
  </section>;
}
