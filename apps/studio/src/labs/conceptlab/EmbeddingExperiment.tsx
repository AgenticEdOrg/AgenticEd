import { useEffect, useMemo, useState } from 'react';
import { compareEmbeddings, EmbeddingDatasetSchema, EmbeddingSelectionSchema, normalizeVector, projectToTwoDimensions } from '@agenticed/experiment-core';
import type { EmbeddingDataset } from '@agenticed/experiment-core';
import { embeddingExperiment } from '@agenticed/experiment-registry';
import { DataTable, EvidenceBadge, ReferencePanel } from '@agenticed/visualization';
import { ScenarioPanel } from '../../shell/ScenarioPanel';

type Load = { state: 'loading' } | { state: 'ready'; dataset: EmbeddingDataset } | { state: 'error'; message: string };
const defaults = embeddingExperiment.defaultParameters as { a: string; b: string; normalize: boolean };
const topicColors: Record<string, string> = { school: '#6832c9', animals: '#22865f', weather: '#2f7bd0', cooking: '#c0621d', code: '#b0306a', science: '#5f7d12', finance: '#5b6479' };
const fixed = (value: number, digits = 4) => value.toFixed(digits);

async function loadDataset(retry: boolean): Promise<EmbeddingDataset> {
  if (typeof fetch !== 'function' || !globalThis.crypto?.subtle) throw new Error('This browser cannot verify the dataset (it needs fetch and Web Crypto), so the experiment cannot start.');
  let response: Response;
  try { response = await fetch(__EMBEDDING_ASSET__.url, { cache: retry ? 'reload' : 'default' }); }
  catch { throw new Error('The embedding dataset could not be downloaded. Check your connection and try again.'); }
  if (!response.ok) throw new Error(`The embedding dataset could not be downloaded (HTTP ${response.status}).`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(value => value.toString(16).padStart(2, '0')).join('');
  if (digest !== __EMBEDDING_ASSET__.sha256) throw new Error('The embedding dataset failed its integrity check, so it was not used.');
  return EmbeddingDatasetSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
}

export function EmbeddingExperiment() {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [a, setA] = useState(defaults.a);
  const [b, setB] = useState(defaults.b);
  const [normalize, setNormalize] = useState(defaults.normalize);
  const [prediction, setPrediction] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);
  useEffect(() => {
    let active = true;
    setLoad({ state: 'loading' });
    loadDataset(attempt > 0).then(dataset => { if (active) setLoad({ state: 'ready', dataset }); })
      .catch(error => { if (active) setLoad({ state: 'error', message: error instanceof Error ? error.message : 'The dataset could not be loaded.' }); });
    return () => { active = false; };
  }, [attempt]);

  const dataset = load.state === 'ready' ? load.dataset : null;
  const projection = useMemo(() => dataset ? projectToTwoDimensions(dataset.sentences.map(sentence => normalize ? normalizeVector(sentence.vector) : sentence.vector)) : null, [dataset, normalize]);
  const index = (id: string) => dataset ? dataset.sentences.findIndex(sentence => sentence.id === id) : -1;
  const sentenceA = dataset?.sentences[index(a)];
  const sentenceB = dataset?.sentences[index(b)];
  const compare = (left: number[], right: number[]) => compareEmbeddings({ a: { space: dataset!.model, vector: left }, b: { space: dataset!.model, vector: right }, normalize });
  const result = sentenceA && sentenceB ? compare(sentenceA.vector, sentenceB.vector) : null;
  const neighbours = dataset && sentenceA ? dataset.sentences.filter(sentence => sentence.id !== a)
    .map(sentence => ({ sentence, cosine: compare(sentenceA.vector, sentence.vector).cosine ?? 0 })).sort((x, y) => y.cosine - x.cosine).slice(0, 5) : [];
  const ia = index(a), ib = index(b);
  const mapDistance = projection && ia >= 0 && ib >= 0 ? Math.hypot(projection.points[ia][0] - projection.points[ib][0], projection.points[ia][1] - projection.points[ib][1]) : null;
  const challengeDone = result?.cosine != null && sentenceA && sentenceB && sentenceA.topic !== sentenceB.topic && result.cosine > 0.25;
  const reset = () => { setA(defaults.a); setB(defaults.b); setNormalize(defaults.normalize); setPrediction(null); setShowTable(false); };

  // Map scaling: fit all points into the SVG box with a margin.
  const box = { width: 560, height: 360, margin: 28 };
  const scale = projection ? (() => {
    const xs = projection.points.map(point => point[0]), ys = projection.points.map(point => point[1]);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const innerW = box.width - 2 * box.margin, innerH = box.height - 2 * box.margin;
    const k = Math.min(innerW / (maxX - minX || 1), innerH / (maxY - minY || 1)); // one scale for both axes, so the map is not stretched
    const offsetX = (innerW - (maxX - minX) * k) / 2, offsetY = (innerH - (maxY - minY) * k) / 2;
    return (point: readonly [number, number]) => [box.margin + offsetX + (point[0] - minX) * k, box.height - box.margin - offsetY - (point[1] - minY) * k] as const;
  })() : null;

  return <>
    <div className="breadcrumb"><a href="/studio/conceptlab/">ConceptLab</a><span aria-hidden="true">/</span><span>Embeddings</span></div>
    <header className="page-heading compact"><p className="eyebrow">EMBEDDINGS · INTERMEDIATE · REAL MODEL VECTORS</p>
      <h1>Meaning as <em>vectors.</em></h1>
      <p className="lead">An embedding model turns a sentence into a long list of numbers. Sentences with similar meaning end up pointing in similar directions. Compare real vectors and see what a flat map can and cannot show.</p>
      <EvidenceBadge type={embeddingExperiment.evidenceType} />
      <p className="real-label" data-testid="real-label">Real vectors from all-MiniLM-L6-v2, computed once and stored with their model version. Nothing is generated or invented in your browser.</p>
    </header>

    <section className="prediction" aria-labelledby="prediction-title"><div><span className="step-label">01 / PREDICT</span>
      <h2 id="prediction-title">Which sentence is closest in meaning to “The cat is napping in the sun.”?</h2><p>Choose, then check the nearest neighbours list.</p></div>
      <div className="prediction-actions"><div className="button-row">
        <button aria-pressed={prediction === 'kitten'} onClick={() => setPrediction('kitten')}>A kitten is sleeping…</button>
        <button aria-pressed={prediction === 'dog'} onClick={() => setPrediction('dog')}>Dogs need a walk…</button>
        <button aria-pressed={prediction === 'sun'} onClick={() => setPrediction('sun')}>Photosynthesis… sunlight</button>
      </div><p className="feedback" role="status">{prediction === 'kitten' ? 'Yes. Different words, same idea: cosine similarity 0.558, the highest in the collection.'
        : prediction ? 'Not quite. Sharing a word like “sun” or an animal helps a little, but the kitten sentence describes the same scene.' : 'Make a prediction first.'}</p></div>
    </section>

    {load.state === 'loading' && <section className="panel" aria-live="polite"><p data-testid="dataset-status">Loading the embedding dataset ({(__EMBEDDING_ASSET__.bytes / 1000).toFixed(0)} KB)…</p></section>}
    {load.state === 'error' && <section className="panel"><div className="row-warning" role="alert" data-testid="dataset-status">{load.message} <button onClick={() => setAttempt(value => value + 1)}>Retry</button></div></section>}
    {dataset && sentenceA && sentenceB && result && projection && scale && <>
      <div className="experiment-layout">
        <section className="panel controls-panel" aria-labelledby="controls-title"><span className="step-label">02 / CHANGE</span><h2 id="controls-title">Pick two sentences</h2>
          {([['Sentence A', a, setA], ['Sentence B', b, setB]] as const).map(([label, value, set]) => <label className="select-control" key={label}>{label}
            <select aria-label={label} value={value} onChange={event => set(event.target.value)}>{dataset.sentences.map(sentence =>
              <option key={sentence.id} value={sentence.id}>[{sentence.topic}] {sentence.text}</option>)}</select></label>)}
          <button aria-pressed={normalize} onClick={() => setNormalize(value => !value)}>Normalize vectors to length 1</button>
          <p className="table-note">Custom text is not available: computing new embeddings needs a ~25 MB in-browser model or a server, which are not approved yet. The 16 sentences below work offline.</p>
          <button className="text-button" onClick={reset}>Reset experiment</button>
        </section>
        <section className="panel result-panel" aria-labelledby="results-title"><div className="section-top"><div><span className="step-label">03 / OBSERVE</span>
          <h2 id="results-title">How close are they?</h2></div><span className="live-label">384 dimensions · calculated locally</span></div>
          <div className="metric-grid" role="status" aria-live="polite">
            <div><span className="small-label">COSINE SIMILARITY</span><strong data-testid="cosine">{result.cosine === null ? 'undefined' : fixed(result.cosine)}</strong><span className="muted">−1 opposite · 0 unrelated · 1 same direction</span></div>
            <div><span className="small-label">EUCLIDEAN DISTANCE</span><strong data-testid="euclidean">{fixed(result.euclidean)}</strong><span className="muted">{normalize ? 'between unit-length vectors' : 'between raw vectors'}</span></div>
            <div><span className="small-label">LENGTHS (NORMS)</span><strong>{fixed(result.normA, 3)} · {fixed(result.normB, 3)}</strong><span className="muted">before normalization</span></div>
          </div>
          <p className="insight">{normalize ? 'With unit-length vectors, distance and cosine tell the same story: distance = √(2 − 2 × cosine).' : 'Raw vectors have different lengths, so Euclidean distance mixes direction and length. Cosine uses direction only.'}</p>
          <h3>Nearest neighbours of A</h3>
          <ol className="neighbour-list">{neighbours.map((item, i) => <li key={item.sentence.id} data-testid={`neighbour-${i}`}>
            <span className="topic-dot" style={{ background: topicColors[item.sentence.topic] ?? '#888' }} aria-hidden="true" />{item.sentence.text} <strong>{fixed(item.cosine, 3)}</strong></li>)}</ol>
        </section>
      </div>

      <section className="panel mathematics" aria-labelledby="map-title"><div className="section-top"><div><span className="step-label">04 / MAP</span>
        <h2 id="map-title">A flat map of 384 dimensions</h2></div><button aria-pressed={showTable} onClick={() => setShowTable(value => !value)}>Table view</button></div>
        <p className="row-warning" data-testid="distortion">This 2D map keeps {(100 * (projection.explained[0] + projection.explained[1])).toFixed(1)}% of the variation between these sentences. Map distances agree with real distances only partly (correlation {projection.distanceCorrelation === null ? 'n/a' : fixed(projection.distanceCorrelation, 2)}). For A and B: map distance {fixed(mapDistance ?? 0, 3)}, real distance {fixed(result.euclidean, 3)}{normalize ? '' : ' (raw vectors)'}. Trust the numbers above, not the map.</p>
        <svg className="embedding-map" viewBox={`0 0 ${box.width} ${box.height}`} role="img" aria-label={`Principal component map of 16 sentences. A: ${sentenceA.text} B: ${sentenceB.text}. Use the table view for exact values.`}>
          {(() => { const [x1, y1] = scale(projection.points[ia]); const [x2, y2] = scale(projection.points[ib]); return <line x1={x1} y1={y1} x2={x2} y2={y2} className="map-link" />; })()}
          {dataset.sentences.map((sentence, i) => { const [x, y] = scale(projection.points[i]); const selected = i === ia || i === ib;
            return <g key={sentence.id}><circle cx={x} cy={y} r={selected ? 8 : 5} fill={topicColors[sentence.topic] ?? '#888'} stroke={selected ? 'currentColor' : 'none'} strokeWidth={2}><title>{sentence.text}</title></circle>
              {selected && <text x={x + 11} y={y + 4} className="map-label">{i === ia ? 'A' : 'B'}</text>}</g>; })}
        </svg>
        <ul className="topic-legend">{Object.entries(topicColors).map(([topic, color]) => <li key={topic}><span className="topic-dot" style={{ background: color }} aria-hidden="true" />{topic}</li>)}</ul>
        {showTable && <DataTable caption="All sentences · topic, cosine similarity to A (384-d) and 2D map coordinates" columns={['Sentence', 'Topic', 'Cosine to A', 'Map x', 'Map y']}
          rows={dataset.sentences.map((sentence, i) => [sentence.text, sentence.topic, fixed(compare(sentenceA.vector, sentence.vector).cosine ?? 0, 3), fixed(projection.points[i][0], 3), fixed(projection.points[i][1], 3)])} />}
      </section>

      <section className="panel challenge" aria-labelledby="challenge-title"><span className="step-label">05 / CHALLENGE</span>
        <h2 id="challenge-title">Find a surprising match</h2>
        <p>Choose two sentences from <strong>different topics</strong> with cosine similarity <strong>above 0.25</strong>.</p>
        <p className="feedback" role="status" data-testid="challenge-feedback">{challengeDone ? `Challenge complete. ${sentenceA.topic} and ${sentenceB.topic}: cosine ${fixed(result.cosine!, 3)}.`
          : sentenceA.topic === sentenceB.topic ? 'Not yet. These two are from the same topic.' : `Not yet. Cosine is ${result.cosine === null ? 'undefined' : fixed(result.cosine, 3)}.`}</p>
        <details><summary>Hint</summary><p>Look for a shared idea across topics, such as sunlight.</p></details>
      </section>

      <ScenarioPanel experimentId="embedding-similarity" parameters={EmbeddingSelectionSchema.safeParse({ a, b, normalize }).data ?? null} challengeComplete={Boolean(challengeDone)}
        onRestore={value => { const restored = EmbeddingSelectionSchema.safeParse(value); if (restored.success) { setA(restored.data.a); setB(restored.data.b); setNormalize(restored.data.normalize); } }} />
      <div className="detail-grid">
        <section className="panel"><h2>Where this appears</h2><p>Search and retrieval systems embed documents once, embed each question, and return the documents whose vectors are most similar. That is how a retrieval-augmented assistant finds the right page before answering.</p>
          <h3>Learning objectives</h3><ul>{embeddingExperiment.learningObjectives.map(objective => <li key={objective}>{objective}</li>)}</ul></section>
        <section className="panel"><h2>Dataset version</h2><ul data-testid="provenance">
          <li>Model: {dataset.model} (from {dataset.baseModel}), revision {dataset.modelRevision.slice(0, 12)}…, licence {dataset.modelLicense}.</li>
          <li>Computed with {dataset.library}, {dataset.dtype} weights, {dataset.pooling} pooling, not normalized; {dataset.dimensions} dimensions; {dataset.generatedAt.slice(0, 10)}.</li>
          <li>Model file onnx/model.onnx SHA-256 {dataset.modelFiles.find(file => file.file === 'onnx/model.onnx')?.sha256.slice(0, 16)}…; dataset file SHA-256 {__EMBEDDING_ASSET__.sha256.slice(0, 16)}… verified on load.</li></ul></section>
      </div>
    </>}
    <div className="detail-grid"><section className="panel"><h2>Assumptions & limits</h2><ul>{embeddingExperiment.assumptions.map(assumption => <li key={assumption}>{assumption}</li>)}</ul>
      <p className="table-note">{embeddingExperiment.units} Version {embeddingExperiment.version}. Similarities and projection checked against NumPy; independent scientific review pending.</p></section>
      <section className="panel"><h2>Before you start</h2><p>Text becomes tokens first: see <a href="/studio/conceptlab/tokenizers/">Text to tokens</a>.</p></section></div>
    <ReferencePanel references={embeddingExperiment.references} />
  </>;
}
