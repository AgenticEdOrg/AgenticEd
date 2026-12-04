import { useEffect, useState } from 'react';
import { labs, experiments, softmaxExperiment, attentionExperiment, tokenizerExperiment, samplingExperiment, embeddingExperiment } from '@agenticed/experiment-registry';
import type { ExperimentDefinition } from '@agenticed/experiment-core';
import { returnContext } from '@agenticed/experiment-registry/progress';
import { ConceptLabHome } from './ConceptLabHome';
import type { LabId } from '@agenticed/experiment-registry';
import { SoftmaxExperiment } from '../labs/conceptlab/SoftmaxExperiment';
import { AttentionExperiment } from '../labs/conceptlab/AttentionExperiment';
import { TokenizerExperiment } from '../labs/conceptlab/TokenizerExperiment';
import { SamplingExperiment } from '../labs/conceptlab/SamplingExperiment';
import { EmbeddingExperiment } from '../labs/conceptlab/EmbeddingExperiment';
import brandMark from '../../../../images/agenticed-mark.png';

const themeKey = 'agenticed:studio:theme:v1';
const path = window.location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
const currentLab = labs.find(lab => path.startsWith(`/studio/${lab.id}/`));

function initialTheme(): 'light' | 'dark' {
  try { const saved = localStorage.getItem(themeKey); if (saved === 'dark' || saved === 'light') return saved; } catch { /* Optional preference storage. */ }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const cardTopic: Record<string, string> = { [softmaxExperiment.id]: 'SOFTMAX', [attentionExperiment.id]: 'ATTENTION', [tokenizerExperiment.id]: 'TOKENIZATION', [samplingExperiment.id]: 'GENERATION', [embeddingExperiment.id]: 'EMBEDDINGS' };

function ExperimentCard({ experiment }: { experiment: ExperimentDefinition }) {
  return <article className="experiment-card"><div className="card-overline"><span className="available-dot" /> Available now <span className="card-tag">{experiment.difficulty[0].toUpperCase() + experiment.difficulty.slice(1)}</span></div>
    <div className="mini-chart" aria-hidden="true"><span /><span /><span /></div>
    <p className="eyebrow">CONCEPTLAB / {cardTopic[experiment.id]}</p><h3>{experiment.title}</h3><p>{experiment.description}</p>
    <a className="primary-link" href={experiment.route} aria-label={`Open experiment: ${experiment.title}`}>Open experiment <span aria-hidden="true">↗</span></a><span className="card-footnote">Illustrative inputs · exact calculation · no API</span>
  </article>;
}

function ExperimentList({ items }: { items: readonly ExperimentDefinition[] }) {
  return <div className="experiment-list">{items.map(item => <ExperimentCard key={item.id} experiment={item} />)}</div>;
}

function Home() {
  const [query, setQuery] = useState('');
  const matches = experiments.filter(experiment => `${experiment.title} ${experiment.description} ${experiment.conceptIds.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <header className="page-heading"><p className="eyebrow">AGENTICED / AI STUDIO</p><h1>Turn curiosity into<br /><em>understanding.</em></h1><p className="lead">Change an input. Follow the math. Connect what you learn to how AI works—and the research behind it.</p><div className="hero-facts"><span><span className="available-dot" /> {experiments.length} experiments</span><span>Runs in your browser</span><span>Open learning</span></div></header>
    <section aria-labelledby="labs-heading"><div className="section-top"><h2 id="labs-heading">Three labs. One learning journey.</h2><span className="muted small">UNDERSTAND → INVESTIGATE → CONNECT</span></div><div className="lab-grid">{labs.map(lab => <a className={`lab-card ${lab.id}`} href={`/studio/${lab.id}/`} key={lab.id}><div className="lab-card-top"><span className="lab-number">{lab.number}</span><span aria-hidden="true">↗</span></div><p className="small-label">{lab.verb}</p><h3>{lab.name}</h3><p>{lab.description}</p><span className="lab-status">{lab.status}</span></a>)}</div></section>
    <section className="catalog" aria-labelledby="catalog-heading"><div className="section-top"><div><p className="eyebrow">START WITH ONE IDEA</p><h2 id="catalog-heading">Explore an experiment</h2></div><label className="catalog-search">Search experiments<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Try “softmax”" /></label></div>
      <p className="sr-only" role="status">{matches.length} available {matches.length === 1 ? 'experiment' : 'experiments'}</p>
      <div className="catalog-grid">{matches.length ? <ExperimentList items={matches} /> : <div className="empty-state"><h3>No matching experiment yet</h3><p>Try “softmax”, “attention”, “tokens” or clear your search. Only implemented experiments appear here.</p><button onClick={() => setQuery('')}>Clear search</button></div>}
        <aside className="journey-note"><span className="step-label">A DIFFERENT WAY TO LEARN</span><h3>Don’t just read the answer.<br />See why it happens.</h3><ol><li><span>01</span> Make a prediction</li><li><span>02</span> Change one thing</li><li><span>03</span> Inspect the result</li><li><span>04</span> Explain the difference</li></ol><p>Every experiment makes its assumptions visible. Illustrations, simulations and measurements are labeled.</p></aside>
      </div></section>
  </>;
}

function LabPage({ id }: { id: LabId }) {
  const lab = labs.find(item => item.id === id)!;
  const from = id === 'conceptlab' ? null : returnContext(window.location.search);
  return <><div className="breadcrumb"><a href="/studio/">AI Studio</a><span aria-hidden="true">/</span><span>{lab.name}</span></div>
    {from && <p className="return-banner" data-testid="return-banner">You came from <strong>{from.title}</strong>. The related experiments here are planned, not available yet. <a href={from.route}>Return to {from.title}</a></p>}
    <header className="page-heading"><p className="eyebrow">LAB {lab.number} / {lab.verb.toUpperCase()}</p><h1>{lab.name}<em>.</em></h1><p className="lead">{lab.description}</p><span className="status-pill">{lab.status}</span></header>
    {id === 'conceptlab' ? <section aria-labelledby="path-heading"><ConceptLabHome /><div className="catalog-grid" style={{ marginTop: 24 }}><aside className="journey-note"><h3>A small operation.<br />A useful intuition.</h3><p>Start with normalization, then see how attention applies it to every row of scores. Inspect the intermediate values before moving to larger models.</p><p>Transformer blocks and retrieval experiments are planned next; they are not available yet.</p></aside></div></section>
      : <section className="planned-state" aria-labelledby="planned-heading"><span className="lab-number">{lab.number}</span><div><p className="eyebrow">IN DEVELOPMENT</p><h2 id="planned-heading">{id === 'inferencelab' ? 'The lab is taking shape.' : 'Research begins with evidence.'}</h2><p>{id === 'inferencelab' ? 'Memory, precision and scheduling experiments are planned. They are not available yet. The launch simulations will run without a GPU or API key.' : 'Private uploads, source-linked explanations and paper Q&A are planned. Uploads are not enabled yet; there is no document-processing service connected.'}</p><a className="primary-link" href={softmaxExperiment.route}>Explore scores to probabilities <span aria-hidden="true">↗</span></a></div></section>}
    <section className="roadmap" aria-labelledby="roadmap-heading"><h2 id="roadmap-heading">What’s planned</h2><p className="muted">These capabilities are not available yet.</p><ul>{lab.topics.map((topic, i) => <li key={topic}><span className="roadmap-index">{String(i + 1).padStart(2, '0')}</span><strong>{topic}</strong><span className="planned-badge">Planned</span></li>)}</ul></section>
  </>;
}

export function App() {
  const [theme, setTheme] = useState(initialTheme);
  useEffect(() => { try { localStorage.setItem(themeKey, theme); } catch { /* Learning still works without storage. */ } }, [theme]);
  const experimentView = path === softmaxExperiment.route ? <SoftmaxExperiment /> : path === attentionExperiment.route ? <AttentionExperiment /> : path === tokenizerExperiment.route ? <TokenizerExperiment /> : path === samplingExperiment.route ? <SamplingExperiment /> : path === embeddingExperiment.route ? <EmbeddingExperiment /> : null;
  return <div className="studio-root" data-theme={theme}>
    <a className="skip-link" href="#studio-main">Skip to content</a>
    <header className="studio-header"><a className="brand" href="/studio/" aria-label="AgenticEd AI Studio home"><img src={brandMark} alt="" /><span>Agentic<span className="brand-accent">Ed</span><small>AI STUDIO</small></span></a><div className="header-actions"><a href="/index.html" className="academy-link">Back to Academy <span aria-hidden="true">↗</span></a><button className="theme-toggle" aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}><span aria-hidden="true">{theme === 'light' ? '◐' : '☀'}</span><span>{theme === 'light' ? 'Dark' : 'Light'}</span></button></div></header>
    <div className="studio-layout"><aside className="sidebar"><p className="small-label">YOUR WORKSPACE</p><nav aria-label="Studio navigation"><a href="/studio/" aria-current={!currentLab ? 'page' : undefined}><span aria-hidden="true">⌂</span> Overview</a>{labs.map(lab => <a href={`/studio/${lab.id}/`} key={lab.id} aria-current={currentLab?.id === lab.id ? 'page' : undefined}><span className="nav-number" aria-hidden="true">{lab.number}</span>{lab.name}</a>)}</nav><div className="sidebar-note"><span className="available-dot" /><strong>Learn by exploring</strong><p>Experiments run locally in your browser.</p></div><a className="sidebar-academy" href="/learn.html">Academy learning paths ↗</a></aside>
      <main id="studio-main" tabIndex={-1}>{experimentView ?? (currentLab ? <LabPage id={currentLab.id} /> : <Home />)}<footer className="studio-footer"><span>AgenticEd · Understand. Experiment. Connect.</span><a href="/privacy.html">Privacy</a></footer></main></div>
  </div>;
}
