import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compareEmbeddings, EmbeddingComparisonInputSchema, EmbeddingDatasetSchema, normalizeVector, projectToTwoDimensions, vectorNorm } from '@agenticed/experiment-core';
import { embeddingExperiment } from '@agenticed/experiment-registry';

const close = (actual: number, expected: number, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
const dataset = EmbeddingDatasetSchema.parse(JSON.parse(readFileSync(new URL('../../../packages/experiment-core/data/embeddings-all-minilm-l6-v2.json', import.meta.url), 'utf8')));
const vector = (id: string) => dataset.sentences.find(sentence => sentence.id === id)!.vector;
const space = dataset.model;
const tagged = (id: string) => ({ space, vector: vector(id) });
// Expected similarities and PCA values were computed separately with NumPy (float64).

test('curated dataset carries provenance: model, pinned revision, licence, file hashes and 384-d real vectors', () => {
  assert.equal(dataset.model, 'Xenova/all-MiniLM-L6-v2');
  assert.match(dataset.modelRevision, /^[0-9a-f]{40}$/);
  assert.equal(dataset.modelLicense, 'Apache-2.0');
  assert.equal(dataset.dimensions, 384);
  assert.equal(dataset.sentences.length, 16);
  assert.ok(dataset.modelFiles.some(file => file.file === 'onnx/model.onnx' && /^[0-9a-f]{64}$/.test(file.sha256)));
  dataset.sentences.forEach(sentence => assert.ok(vectorNorm(sentence.vector) > 1, `${sentence.id} is not a real (un-normalized) model vector`));
});

test('cosine similarity and distances match NumPy for a paraphrase pair', () => {
  const raw = compareEmbeddings({ a: tagged('kitten-window'), b: tagged('cat-sun'), normalize: false });
  close(raw.cosine!, 0.557964967215411);
  close(raw.euclidean, 5.201037226701255, 1e-6);
  close(raw.normA, 5.311767445470783, 1e-6);
  const unit = compareEmbeddings({ a: tagged('kitten-window'), b: tagged('cat-sun'), normalize: true });
  close(unit.cosine!, raw.cosine!);
  close(unit.euclidean, 0.9402500016321073, 1e-9);
  close(unit.euclidean, Math.sqrt(2 - 2 * unit.cosine!), 1e-12);
  close(compareEmbeddings({ a: tagged('homework-friday'), b: tagged('stock-market'), normalize: false }).cosine!, 0.06775644232002434);
});

test('every paraphrase pair is its partner’s nearest neighbour', () => {
  const pairs = [['homework-friday', 'assignments-week'], ['kitten-window', 'cat-sun'], ['rain-tomorrow', 'umbrella-storm'],
    ['preheat-oven', 'knead-dough'], ['function-sum', 'python-add'], ['photosynthesis', 'plants-light']];
  for (const [a, b] of pairs) {
    const ranked = dataset.sentences.filter(sentence => sentence.id !== a)
      .map(sentence => ({ id: sentence.id, cosine: compareEmbeddings({ a: tagged(a), b: { space, vector: sentence.vector }, normalize: false }).cosine! }))
      .sort((x, y) => y.cosine - x.cosine);
    assert.equal(ranked[0].id, b);
  }
});

test('cosine stays within [-1, 1], distances are symmetric, and self-similarity is one', () => {
  for (const a of dataset.sentences) for (const b of dataset.sentences) {
    const forward = compareEmbeddings({ a: { space, vector: a.vector }, b: { space, vector: b.vector }, normalize: false });
    const backward = compareEmbeddings({ a: { space, vector: b.vector }, b: { space, vector: a.vector }, normalize: false });
    assert.ok(forward.cosine! >= -1 && forward.cosine! <= 1);
    close(forward.cosine!, backward.cosine!, 1e-15);
    close(forward.euclidean, backward.euclidean, 1e-12);
    if (a.id === b.id) { close(forward.cosine!, 1, 1e-12); assert.equal(forward.euclidean, 0); }
  }
  close(compareEmbeddings({ a: { space, vector: [1, 0] }, b: { space, vector: [-2, 0] }, normalize: false }).cosine!, -1);
});

test('zero vectors: cosine is undefined (null), normalization refuses, distance is still defined', () => {
  const result = compareEmbeddings({ a: { space, vector: [0, 0, 0] }, b: { space, vector: [3, 4, 0] }, normalize: true });
  assert.equal(result.cosine, null);
  assert.equal(result.normalized, false);
  close(result.euclidean, 5);
  assert.throws(() => normalizeVector([0, 0]), /zero vector/);
  close(vectorNorm(normalizeVector([3, 4])), 1, 1e-15);
});

test('incompatible spaces and dimensional mismatches are rejected', () => {
  for (const input of [{ a: { space: 'model-a', vector: [1, 2] }, b: { space: 'model-b', vector: [1, 2] }, normalize: false },
    { a: { space, vector: [1, 2] }, b: { space, vector: [1, 2, 3] }, normalize: false },
    { a: { space, vector: [] }, b: { space, vector: [] }, normalize: false }, { a: { space, vector: [NaN] }, b: { space, vector: [1] }, normalize: false },
    { a: tagged('cat-sun'), b: tagged('dog-walk') }]) {
    assert.equal(EmbeddingComparisonInputSchema.safeParse(input).success, false);
    assert.throws(() => compareEmbeddings(input));
  }
});

test('projection fixtures: collinear points keep all variance on one axis; a 2:1 rectangle splits 80/20', () => {
  const line = projectToTwoDimensions([[0, 0, 0], [1, 2, 2], [2, 4, 4], [3, 6, 6]]);
  close(line.explained[0], 1, 1e-12); close(line.explained[1], 0, 1e-12);
  [-4.5, -1.5, 1.5, 4.5].forEach((value, i) => close(Math.abs(line.points[i][0]), Math.abs(value), 1e-9));
  const rectangle = projectToTwoDimensions([[2, 1, 7], [2, -1, 7], [-2, 1, 7], [-2, -1, 7]]);
  close(rectangle.explained[0], 0.8, 1e-12); close(rectangle.explained[1], 0.2, 1e-12);
  rectangle.points.forEach(point => { close(Math.abs(point[0]), 2, 1e-9); close(Math.abs(point[1]), 1, 1e-9); });
  close(rectangle.distanceCorrelation!, 1, 1e-9);
  assert.throws(() => projectToTwoDimensions([[1, 1], [1, 1], [1, 1]]), /identical/);
  assert.throws(() => projectToTwoDimensions([[1, 1], [2, 2]]));
  assert.throws(() => projectToTwoDimensions([[1, 1], [2], [3, 3]]));
});

test('projection of the real dataset matches NumPy SVD and reports its distortion', () => {
  const vectors = dataset.sentences.map(sentence => sentence.vector);
  const raw = projectToTwoDimensions(vectors);
  close(raw.explained[0], 0.13736463597003187, 1e-7); close(raw.explained[1], 0.11932366941765175, 1e-7);
  close(raw.distanceCorrelation!, 0.6067713950783308, 1e-6);
  [[1.7692966955610825, 0.649122377914273], [1.3225245019070833, 0.06709680919078223], [1.481317306958403, 1.5809784025298923]]
    .forEach((expected, i) => expected.forEach((value, c) => close(Math.abs(raw.points[i][c]), value, 1e-6)));
  const unit = projectToTwoDimensions(vectors.map(normalizeVector));
  close(unit.explained[0], 0.1408598617147359, 1e-7); close(unit.explained[1], 0.11824248849043995, 1e-7);
  close(unit.distanceCorrelation!, 0.6223843802810229, 1e-6);
  assert.deepEqual(projectToTwoDimensions(vectors).points, raw.points);
});

test('registry entry states real, versioned vectors and no custom-text model', () => {
  assert.equal(embeddingExperiment.route, '/studio/conceptlab/embeddings/');
  assert.equal(embeddingExperiment.evidenceType, 'measured');
  assert.ok(embeddingExperiment.assumptions.some(text => text.includes('all-MiniLM-L6-v2')));
  assert.ok(embeddingExperiment.assumptions.some(text => text.toLowerCase().includes('custom text')));
});

test('selection IDs used by the registry match the dataset exactly', async () => {
  const { EMBEDDING_SENTENCE_IDS, validateEmbeddingSelection } = await import('@agenticed/experiment-core');
  assert.deepEqual([...EMBEDDING_SENTENCE_IDS], dataset.sentences.map(sentence => sentence.id));
  assert.throws(() => validateEmbeddingSelection({ a: 'made-up', b: 'cat-sun', normalize: false }));
});
