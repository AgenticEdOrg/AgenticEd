import { z } from 'zod';

/**
 * Sentence-embedding comparison on a curated, versioned set of real vectors.
 * Vectors were computed once with all-MiniLM-L6-v2 (mean pooling, not normalized) and are
 * stored with their model revision and file hashes. Nothing here generates or fakes vectors.
 */

export const EMBEDDING_DIMENSIONS = 384;
/** IDs of the curated sentences, in dataset order. Kept here so selections can be validated without loading vectors. */
export const EMBEDDING_SENTENCE_IDS = ['homework-friday', 'assignments-week', 'library-hours', 'borrow-books', 'kitten-window', 'cat-sun', 'dog-walk', 'rain-tomorrow', 'umbrella-storm', 'preheat-oven', 'knead-dough', 'function-sum', 'python-add', 'photosynthesis', 'plants-light', 'stock-market'] as const;
export const EmbeddingSelectionSchema = z.strictObject({ a: z.enum(EMBEDDING_SENTENCE_IDS), b: z.enum(EMBEDDING_SENTENCE_IDS), normalize: z.boolean() });
export type EmbeddingSelection = z.infer<typeof EmbeddingSelectionSchema>;
/** Validates a selection; comparisons themselves need the downloaded dataset (see compareEmbeddings). */
export const validateEmbeddingSelection = (input: unknown): EmbeddingSelection => EmbeddingSelectionSchema.parse(input);
const Vector = z.array(z.number().finite()).min(1);

export const EmbeddingDatasetSchema = z.strictObject({
  model: z.string().min(1), baseModel: z.string().min(1), modelRevision: z.string().regex(/^[0-9a-f]{40}$/),
  modelLicense: z.string().min(1), library: z.string().min(1), dtype: z.string().min(1), pooling: z.literal('mean'),
  normalized: z.literal(false), dimensions: z.number().int().positive(), generatedAt: z.string().min(1), generator: z.string().min(1),
  modelFiles: z.array(z.strictObject({ file: z.string().min(1), sha256: z.string().regex(/^[0-9a-f]{64}$/), bytes: z.number().int().positive() })).min(1),
  sentences: z.array(z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), topic: z.string().min(1), text: z.string().min(1), vector: Vector })).min(2)
}).superRefine((dataset, context) => {
  if (dataset.sentences.some(sentence => sentence.vector.length !== dataset.dimensions)) context.addIssue({ code: 'custom', message: 'Every vector must have the declared dimensions' });
  if (new Set(dataset.sentences.map(sentence => sentence.id)).size !== dataset.sentences.length) context.addIssue({ code: 'custom', message: 'Sentence IDs must be unique' });
});
export type EmbeddingDataset = z.infer<typeof EmbeddingDatasetSchema>;

/** A vector tagged with the model space it came from. Vectors from different spaces must never be compared. */
export const TaggedVectorSchema = z.strictObject({ space: z.string().min(1), vector: Vector });
export const EmbeddingComparisonInputSchema = z.strictObject({ a: TaggedVectorSchema, b: TaggedVectorSchema, normalize: z.boolean() })
  .superRefine((input, context) => {
    if (input.a.space !== input.b.space) context.addIssue({ code: 'custom', message: 'Vectors come from different embedding models and cannot be compared' });
    if (input.a.vector.length !== input.b.vector.length) context.addIssue({ code: 'custom', message: 'Vectors must have the same number of dimensions' });
  });
export type EmbeddingComparisonInput = z.infer<typeof EmbeddingComparisonInputSchema>;

export const EmbeddingComparisonSchema = z.strictObject({
  /** null when either vector has zero length: the angle, and so cosine similarity, is undefined. */
  cosine: z.number().min(-1).max(1).nullable(),
  euclidean: z.number().nonnegative(),
  normA: z.number().nonnegative(), normB: z.number().nonnegative(),
  normalized: z.boolean()
});
export type EmbeddingComparison = z.infer<typeof EmbeddingComparisonSchema>;

export const vectorNorm = (vector: readonly number[]) => Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, value, i) => sum + value * b[i], 0);

/** Unit-length copy of a vector. A zero vector has no direction, so it cannot be normalized. */
export function normalizeVector(vector: readonly number[]) {
  const norm = vectorNorm(vector);
  if (norm === 0) throw new Error('A zero vector has no direction and cannot be normalized');
  return vector.map(value => value / norm);
}

export function compareEmbeddings(input: unknown): EmbeddingComparison {
  const { a, b, normalize } = EmbeddingComparisonInputSchema.parse(input);
  const normA = vectorNorm(a.vector), normB = vectorNorm(b.vector);
  const zero = normA === 0 || normB === 0;
  const left = normalize && !zero ? normalizeVector(a.vector) : a.vector;
  const right = normalize && !zero ? normalizeVector(b.vector) : b.vector;
  const cosine = zero ? null : Math.min(1, Math.max(-1, dot(a.vector, b.vector) / (normA * normB)));
  const euclidean = Math.sqrt(left.reduce((sum, value, i) => sum + (value - right[i]) ** 2, 0));
  return EmbeddingComparisonSchema.parse({ cosine, euclidean, normA, normB, normalized: normalize && !zero });
}

export const ProjectionSchema = z.strictObject({
  points: z.array(z.tuple([z.number(), z.number()])),
  /** Share of total variance captured by each of the two axes. */
  explained: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]),
  /** Pearson correlation between all pairwise distances before and after projection. */
  distanceCorrelation: z.number().min(-1).max(1).nullable()
});
export type Projection = z.infer<typeof ProjectionSchema>;

const pairwise = (points: readonly (readonly number[])[]) => {
  const distances: number[] = [];
  for (let i = 0; i < points.length; i += 1) for (let j = i + 1; j < points.length; j += 1) {
    distances.push(Math.sqrt(points[i].reduce((sum, value, k) => sum + (value - points[j][k]) ** 2, 0)));
  }
  return distances;
};
const pearson = (x: number[], y: number[]) => {
  const mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length;
  let sxy = 0, sxx = 0, syy = 0;
  x.forEach((value, i) => { sxy += (value - mx) * (y[i] - my); sxx += (value - mx) ** 2; syy += (y[i] - my) ** 2; });
  return sxx === 0 || syy === 0 ? null : Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
};

/**
 * Principal component analysis to two dimensions (deterministic power iteration with deflation).
 * Each axis's sign is fixed so that its largest-magnitude loading is positive.
 */
export function projectToTwoDimensions(vectors: readonly (readonly number[])[]): Projection {
  if (vectors.length < 3) throw new Error('Projection needs at least three vectors');
  const dimensions = vectors[0].length;
  if (vectors.some(vector => vector.length !== dimensions || vector.some(value => !Number.isFinite(value)))) throw new Error('Vectors must be finite and share one dimension');
  const mean = Array.from({ length: dimensions }, (_, k) => vectors.reduce((sum, vector) => sum + vector[k], 0) / vectors.length);
  const centered = vectors.map(vector => vector.map((value, k) => value - mean[k]));
  const totalVariance = centered.reduce((sum, row) => sum + dot(row, row), 0);
  if (totalVariance === 0) throw new Error('All vectors are identical, so there is no direction to project onto');
  // Work in the small n x n Gram space: eigenvectors of X Xᵀ give the principal scores directly.
  const n = centered.length;
  let gram = centered.map(row => centered.map(other => dot(row, other)));
  const axes: number[][] = [];
  const eigenvalues: number[] = [];
  for (let component = 0; component < 2; component += 1) {
    let v = Array.from({ length: n }, (_, i) => 1 + i / n);
    let lambda = 0;
    for (let iteration = 0; iteration < 5000; iteration += 1) {
      const next = gram.map(row => dot(row, v));
      const norm = vectorNorm(next);
      if (norm === 0) { lambda = 0; break; }
      const unit = next.map(value => value / norm);
      const change = unit.reduce((sum, value, i) => sum + Math.abs(value - v[i]), 0);
      v = unit; lambda = norm;
      if (change < 1e-13) break;
    }
    eigenvalues.push(lambda);
    axes.push(v);
    gram = gram.map((row, i) => row.map((value, j) => value - lambda * v[i] * v[j]));
  }
  const points = centered.map((_, i) => axes.map((axis, c) => axis[i] * Math.sqrt(Math.max(0, eigenvalues[c])))) as [number, number][];
  axes.forEach((_, c) => {
    const loading = Array.from({ length: dimensions }, (_, k) => centered.reduce((sum, row, i) => sum + row[k] * points[i][c], 0));
    const largest = loading.reduce((best, value) => Math.abs(value) > Math.abs(best) ? value : best, 0);
    if (largest < 0) points.forEach(point => { point[c] = -point[c]; });
  });
  return ProjectionSchema.parse({ points, explained: [eigenvalues[0] / totalVariance, eigenvalues[1] / totalVariance],
    distanceCorrelation: pearson(pairwise(centered), pairwise(points)) });
}
