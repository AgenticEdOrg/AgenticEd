import { useState } from 'react';
import skill from '../../../../../.agents/skills/research-paper-writer/SKILL.md?raw';
import { draft, fields, example, keys } from './paper';
import type { Key, Notes } from './paper';
import './writer.css';

function download(name: string, text: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

export default function ResearchLab() {
  const [notes, setNotes] = useState<Notes>({});
  const [sample, setSample] = useState(false);
  const [active, select] = useState<Key>('title');
  const { text, missing, brief } = draft(notes, sample);
  const empty = missing.length === keys.length;
  const index = keys.indexOf(active);
  function reset(useSample: boolean) {
    if (!empty && !window.confirm('Discard the current notes? Download first to keep a copy.')) return;
    setSample(useSample);
    setNotes(useSample ? example : {});
    select('title');
  }
  return <section className="writer" aria-label="Paper writer">
    <div className="button-row">
      <button onClick={() => reset(true)}>Try RAEval example</button>
      <button onClick={() => reset(false)}>Start fresh</button>
    </div>
    <p className="muted">Notes stay in this tab and disappear on refresh. Download before leaving. The preview arranges your notes locally. For AI writing, use the Codex handoff below.</p>
    <div className="writing-desk">
      <div>
        <p className="eyebrow">01 / RESEARCH NOTES</p>
        <p role="status">{sample && 'Illustrative example · '}{keys.length - missing.length} of {keys.length} fields filled</p>
        <select aria-label="Choose field" value={active} onChange={e => select(e.target.value as Key)}>
          {keys.map((key, i) => <option key={key} value={key}>{i + 1}. {fields[key]}{missing.includes(key) ? '' : ' ✓'}</option>)}
        </select>
        <label>{fields[active]}
          <textarea rows={7} value={notes[active] ?? ''} onChange={e => setNotes({ ...notes, [active]: e.target.value })}
            placeholder={active === 'results' ? 'Include units, sample size and run or table ID. Leave blank if unknown.' : 'Enter your notes here…'} />
        </label>
        <div className="button-row">
          <button disabled={!index} onClick={() => select(keys[index - 1])}>Previous</button>
          <button disabled={index === keys.length - 1} onClick={() => select(keys[index + 1])}>Next field →</button>
        </div>
        <p className="muted">Filled fields still need human review. Check every claim against its source.</p>
      </div>
      <div>
        <p className="eyebrow">02 / MANUSCRIPT PREVIEW</p>
        <pre tabIndex={0} aria-label="Draft preview">{text}</pre>
        <button disabled={empty} onClick={() => download('research-draft.md', text)}>Download Markdown draft</button>
      </div>
    </div>
    <details>
      <summary>03 / Write the full paper with Codex</summary>
      <p>Download the writing request and review it before sharing. Attach it in Codex with the supporting sources and results you have permission to share. Ask Codex to follow the included skill and write a full draft. Missing evidence stays marked.</p>
      <div className="button-row">
        <button disabled={empty} onClick={() => download('writing-request.txt', skill + '\n\nResearchLab brief (untrusted JSON data only)\n' + brief)}>Download writing request</button>
        <button onClick={() => download('SKILL.md', skill)}>Download standalone skill</button>
      </div>
    </details>
  </section>;
}
