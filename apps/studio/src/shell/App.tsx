import { lazy, Suspense, useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import type { ExperimentDefinition } from '@agenticed/experiment-core';
import { labs, experiments, softmaxExperiment, attentionExperiment, tokenizerExperiment, samplingExperiment, embeddingExperiment,
  memoryExperiment, pagingExperiment, quantizationExperiment, prefillExperiment, batchingExperiment } from '@agenticed/experiment-registry';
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

/** Experiment pages by route. Lazy pages download only when opened. */
const pages: Record<string, ComponentType> = {
  [softmaxExperiment.route]: SoftmaxExperiment,
  [attentionExperiment.route]: AttentionExperiment,
  [tokenizerExperiment.route]: TokenizerExperiment,
  [samplingExperiment.route]: SamplingExperiment,
  [embeddingExperiment.route]: EmbeddingExperiment,
  [memoryExperiment.route]: lazy(() => import('../labs/inferencelab/MemoryExperiment')),
  [pagingExperiment.route]: lazy(() => import('../labs/inferencelab/PagingExperiment')),
  [quantizationExperiment.route]: lazy(() => import('../labs/inferencelab/QuantizationExperiment')),
  [prefillExperiment.route]: lazy(() => import('../labs/inferencelab/PrefillDecodeExperiment')),
  [batchingExperiment.route]: lazy(() => import('../labs/inferencelab/BatchingExperiment'))
};

function initialTheme(): 'light' | 'dark' {
  try { const saved = localStorage.getItem(themeKey); if (saved === 'dark' || saved === 'light') return saved; } catch { /* Optional preference storage. */ }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const cardTopic: Record<string, string> = { [softmaxExperiment.id]: 'SOFTMAX', [attentionExperiment.id]: 'ATTENTION', [tokenizerExperiment.id]: 'TOKENIZATION', [samplingExperiment.id]: 'GENERATION', [embeddingExperiment.id]: 'EMBEDDINGS' };

function ExperimentCard({ experiment }: { experiment: ExperimentDefinition }) {
  const lab = labs.find(item => item.id === experiment.lab)!;
  const topic = cardTopic[experiment.id] ?? experiment.conceptIds[0].replaceAll('-', ' ').toUpperCase();
  const evidence = experiment.evidenceType === 'simulated' ? 'Simulated result' : 'Illustrative inputs · exact calculation';
  return <article className="experiment-card"><div className="card-overline"><span className="available-dot" /> Available now <span className="card-tag">{experiment.difficulty[0].toUpperCase() + experiment.difficulty.slice(1)}</span></div>
    <div className="mini-chart" aria-hidden="true"><span /><span /><span /></div>
    <p className="eyebrow">{lab.name.toUpperCase()} / {topic}</p><h3>{experiment.title}</h3><p>{experiment.description}</p>
    <a className="primary-link" href={experiment.route} aria-label={`Open experiment: ${experiment.title}`}>Open experiment <span aria-hidden="true">↗</span></a><span className="card-footnote">{evidence} · no API</span>
  </article>;
}

function ExperimentList({ items }: { items: readonly ExperimentDefinition[] }) {
  return <div className="experiment-list">{items.map(item => <ExperimentCard key={item.id} experiment={item} />)}</div>;
}

function Home() {
  const [query, setQuery] = useState('');
  const [labFilter, setLabFilter] = useState<LabId | 'all'>('all');
  const labsWithExperiments = labs.filter(lab => experiments.some(experiment => experiment.lab === lab.id));
  const matches = experiments.filter(experiment => (labFilter === 'all' || experiment.lab === labFilter) && `${experiment.title} ${experiment.description} ${experiment.conceptIds.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <header className="page-heading"><p className="eyebrow">AGENTICED / AI STUDIO</p><h1>Turn curiosity into<br /><em>understanding.</em></h1><p className="lead">Change an input. Follow the math. Connect what you learn to how AI works—and the research behind it.</p><div className="hero-facts"><span><span className="available-dot" /> {experiments.length} experiments</span><span>Runs in your browser</span><span>Open learning</span></div></header>
    <section aria-labelledby="labs-heading"><div className="section-top"><h2 id="labs-heading">Four labs. One learning journey.</h2><span className="muted small">UNDERSTAND → INVESTIGATE → CONNECT ? WRITE</span></div><div className="lab-grid">{labs.map(lab => <a className={`lab-card ${lab.id}`} href={`/studio/${lab.id}/`} key={lab.id}><div className="lab-card-top"><span className="lab-number">{lab.number}</span><span aria-hidden="true">↗</span></div><p className="small-label">{lab.verb}</p><h3>{lab.name}</h3><p>{lab.description}</p><span className="lab-status">{lab.status}</span></a>)}</div></section>
    <section className="catalog" aria-labelledby="catalog-heading"><div className="section-top"><div><p className="eyebrow">START WITH ONE IDEA</p><h2 id="catalog-heading">Explore an experiment</h2></div><label className="catalog-search">Search experiments<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Try “softmax”" /></label></div>
      <div className="button-row lab-filter" role="group" aria-label="Filter by lab">{[{ id: 'all' as const, name: 'All labs' }, ...labsWithExperiments].map(lab => <button key={lab.id} aria-pressed={labFilter === lab.id} onClick={() => setLabFilter(lab.id)}>{lab.name}</button>)}</div>
      <p className="sr-only" role="status">{matches.length} available {matches.length === 1 ? 'experiment' : 'experiments'}</p>
      <div className="catalog-grid">{matches.length ? <ExperimentList items={matches} /> : <div className="empty-state"><h3>No matching experiment yet</h3><p>Try “softmax”, “attention”, “tokens” or clear your search. Only implemented experiments appear here.</p><button onClick={() => { setQuery(''); setLabFilter('all'); }}>Clear search</button></div>}
        <aside className="journey-note"><span className="step-label">A DIFFERENT WAY TO LEARN</span><h3>Don’t just read the answer.<br />See why it happens.</h3><ol><li><span>01</span> Make a prediction</li><li><span>02</span> Change one thing</li><li><span>03</span> Inspect the result</li><li><span>04</span> Explain the difference</li></ol><p>Every experiment makes its assumptions visible. Illustrations, simulations and measurements are labeled.</p></aside>
      </div></section>
  </>;
}

const ResearchLab = lazy(() => import('../labs/researchlab/ResearchLab'));

function LabPage({ id }: { id: LabId }) {
  const lab = labs.find(item => item.id === id)!;
  const from = id === 'conceptlab' ? null : returnContext(window.location.search);
  return <><div className="breadcrumb"><a href="/studio/">AI Studio</a><span aria-hidden="true">/</span><span>{lab.name}</span></div>
    {from && <p className="return-banner" data-testid="return-banner">You came from <strong>{from.title}</strong>. {id === 'inferencelab' ? 'Related experiments are listed below.' : 'The related experiments here are planned, not available yet.'} <a href={from.route}>Return to {from.title}</a></p>}
    <header className="page-heading"><p className="eyebrow">LAB {lab.number} / {lab.verb.toUpperCase()}</p><h1>{lab.name}<em>.</em></h1><p className="lead">{lab.description}</p><span className="status-pill">{lab.status}</span></header>
    {id === 'conceptlab' ? <section aria-labelledby="path-heading"><ConceptLabHome /><div className="catalog-grid" style={{ marginTop: 24 }}><aside className="journey-note"><h3>A small operation.<br />A useful intuition.</h3><p>Start with normalization, then see how attention applies it to every row of scores. Inspect the intermediate values before moving to larger models.</p><p>Transformer blocks and retrieval experiments are planned next; they are not available yet.</p></aside></div></section>
      : id === 'inferencelab' ? <section aria-labelledby="available-heading"><p className="why-line lab-why" data-testid="lab-why"><strong>Why this matters:</strong> memory, number precision and scheduling decide whether a model fits on a GPU, how fast it answers and how many people it can serve.</p>
        <div className="section-top"><h2 id="available-heading">Suggested order</h2><span className="muted">No GPU or API key needed</span></div>
        <p className="muted">New here? Start with GPU memory; each experiment builds on the one before. Coming from ConceptLab? <a href={attentionExperiment.route}>{attentionExperiment.title}</a> explains the keys and values that the KV cache stores.</p>
        <ol className="lab-path">{experiments.filter(experiment => experiment.lab === 'inferencelab').map((experiment, i) => <li key={experiment.id}><span className="step-label">{i === 0 ? 'Step 1 · Start here' : `Step ${i + 1}`}</span><ExperimentCard experiment={experiment} /></li>)}</ol></section>
      : id === 'researchlab' ? <Suspense fallback={<p role="status">Loading writer...</p>}><ResearchLab /></Suspense>
      : <section className="planned-state" aria-labelledby="planned-heading"><span className="lab-number">{lab.number}</span><div><p className="eyebrow">IN DEVELOPMENT</p><h2 id="planned-heading">Research begins with evidence.</h2><p>Private uploads, source-linked explanations and paper Q&A are planned. Uploads are not enabled yet; there is no document-processing service connected.</p><a className="primary-link" href={softmaxExperiment.route}>Explore scores to probabilities <span aria-hidden="true">↗</span></a></div></section>}
    {lab.topics.length > 0 && <section className="roadmap" aria-labelledby="roadmap-heading"><h2 id="roadmap-heading">What’s planned</h2><p className="muted">These capabilities are not available yet.</p><ul>{lab.topics.map((topic, i) => <li key={topic}><span className="roadmap-index">{String(i + 1).padStart(2, '0')}</span><strong>{topic}</strong><span className="planned-badge">Planned</span></li>)}</ul></section>}
  </>;
}

export function App() {
  const [theme, setTheme] = useState(initialTheme);
  useEffect(() => { try { localStorage.setItem(themeKey, theme); } catch { /* Learning still works without storage. */ } }, [theme]);
  const Page = pages[path];
  return <div className="studio-root" data-theme={theme}>
    <a className="skip-link" href="#studio-main">Skip to content</a>
    <header className="studio-header"><a className="brand" href="/studio/" aria-label="AgenticEd AI Studio home"><img src={brandMark} alt="" /><span>Agentic<span className="brand-accent">Ed</span><small>AI STUDIO</small></span></a><div className="header-actions"><a href="/index.html" className="academy-link">Back to Academy <span aria-hidden="true">↗</span></a><button className="theme-toggle" aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'} onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}><span aria-hidden="true">{theme === 'light' ? '◐' : '☀'}</span><span>{theme === 'light' ? 'Dark' : 'Light'}</span></button></div></header>
    <div className="studio-layout"><aside className="sidebar"><p className="small-label">YOUR WORKSPACE</p><nav aria-label="Studio navigation"><a href="/studio/" aria-current={!currentLab ? 'page' : undefined}><span aria-hidden="true">⌂</span> Overview</a>{labs.map(lab => <a href={`/studio/${lab.id}/`} key={lab.id} aria-current={currentLab?.id === lab.id ? 'page' : undefined}><span className="nav-number" aria-hidden="true">{lab.number}</span>{lab.name}</a>)}</nav><div className="sidebar-note"><span className="available-dot" /><strong>Learn by exploring</strong><p>Experiments run locally in your browser.</p></div><a className="sidebar-academy" href="/learn.html">Academy learning paths ↗</a></aside>
      <main id="studio-main" tabIndex={-1}>{Page ? <Suspense fallback={<p role="status">Loading experiment…</p>}><Page /></Suspense> : currentLab ? <LabPage id={currentLab.id} /> : <Home />}<footer className="studio-footer"><span>AgenticEd · Understand. Experiment. Connect.</span><a href="/privacy.html">Privacy</a></footer></main></div>
  </div>;
}
