import { z } from 'zod';

/**
 * Scaled dot-product self-attention for one head, on small user-edited matrices.
 *
 * Attention(Q, K, V) = softmax(Q Kᵀ / √d_k + M) V, where M is 0 for an allowed
 * position and −∞ for a masked position (Vaswani et al., 2017, section 3.2.1).
 * Every intermediate value is returned so the interface can show each stage.
 */

export const ATTENTION_LIMITS = { minimum: -10, maximum: 10, maxTokens: 4, maxDimension: 4 } as const;
/** Tolerance for "each attendable row sums to one" and related consistency checks. */
export const ATTENTION_SUM_TOLERANCE = 1e-12;

const Entry = z.number().min(ATTENTION_LIMITS.minimum).max(ATTENTION_LIMITS.maximum);
const Matrix = z.array(z.array(Entry).min(1).max(ATTENTION_LIMITS.maxDimension)).min(1).max(ATTENTION_LIMITS.maxTokens);

export const AttentionMaskSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('none') }),
  z.strictObject({ kind: z.literal('causal') }),
  z.strictObject({ kind: z.literal('custom'),
    allowed: z.array(z.array(z.boolean()).min(1).max(ATTENTION_LIMITS.maxTokens)).min(1).max(ATTENTION_LIMITS.maxTokens) })
]);
export type AttentionMask = z.infer<typeof AttentionMaskSchema>;

const isRectangular = (matrix: number[][] | boolean[][]) => matrix.every(row => Array.isArray(row) && row.length === matrix[0].length);

export const AttentionInputSchema = z.strictObject({
  queries: Matrix, keys: Matrix, values: Matrix, mask: AttentionMaskSchema
}).superRefine((input, context) => {
  // Zod still runs this refinement after non-fatal issues such as an empty matrix; those are already reported.
  if ([input.queries, input.keys, input.values].some(matrix => !Array.isArray(matrix) || matrix.length === 0)) return;
  for (const name of ['queries', 'keys', 'values'] as const) {
    if (!isRectangular(input[name])) context.addIssue({ code: 'custom', path: [name], message: `Every row of ${name} must have the same length` });
  }
  const tokens = input.queries.length;
  if (input.keys.length !== tokens || input.values.length !== tokens) {
    context.addIssue({ code: 'custom', path: ['keys'], message: 'Q, K and V need one row per token (the same number of rows)' });
  }
  if (input.queries[0].length !== input.keys[0].length) {
    context.addIssue({ code: 'custom', path: ['keys'], message: 'Q and K must have the same number of columns (d_k)' });
  }
  if (input.mask.kind === 'custom') {
    const { allowed } = input.mask;
    if (allowed.length !== tokens || allowed.some(row => row.length !== tokens)) {
      context.addIssue({ code: 'custom', path: ['mask', 'allowed'], message: 'A custom mask must be tokens × tokens' });
    }
  }
});
export type AttentionInput = z.infer<typeof AttentionInputSchema>;

const NumberMatrix = z.array(z.array(z.number()));
export const AttentionRowStatusSchema = z.enum(['normalized', 'fully-masked']);

export const AttentionResultSchema = z.strictObject({
  tokens: z.number().int().min(1).max(ATTENTION_LIMITS.maxTokens),
  keyDimension: z.number().int().min(1).max(ATTENTION_LIMITS.maxDimension),
  valueDimension: z.number().int().min(1).max(ATTENTION_LIMITS.maxDimension),
  scale: z.number().positive().max(1),
  scores: NumberMatrix,
  scaled: NumberMatrix,
  allowed: z.array(z.array(z.boolean())),
  /** Scaled scores after masking; null marks a masked position (−∞ before softmax). */
  masked: z.array(z.array(z.number().nullable())),
  rowMaximum: z.array(z.number().nullable()),
  exponentials: NumberMatrix,
  weights: z.array(z.array(z.number().min(0).max(1))),
  rowSums: z.array(z.number()),
  rowStatus: z.array(AttentionRowStatusSchema),
  output: NumberMatrix
}).superRefine((result, context) => {
  const n = result.tokens;
  const square = [result.scores, result.scaled, result.allowed, result.masked, result.exponentials, result.weights];
  if (square.some(matrix => matrix.length !== n || matrix.some(row => row.length !== n)) ||
    result.rowMaximum.length !== n || result.rowSums.length !== n || result.rowStatus.length !== n ||
    result.output.length !== n || result.output.some(row => row.length !== result.valueDimension)) {
    context.addIssue({ code: 'custom', message: 'Result dimensions are inconsistent' });
    return;
  }
  result.weights.forEach((row, i) => {
    const total = row.reduce((sum, value) => sum + value, 0);
    if (Math.abs(total - result.rowSums[i]) > ATTENTION_SUM_TOLERANCE) context.addIssue({ code: 'custom', message: `Row ${i + 1} sum is inconsistent` });
    if (row.some((value, j) => !result.allowed[i][j] && value !== 0)) context.addIssue({ code: 'custom', message: `Row ${i + 1} gives weight to a masked position` });
    const anyAllowed = result.allowed[i].some(Boolean);
    if (anyAllowed !== (result.rowStatus[i] === 'normalized')) context.addIssue({ code: 'custom', message: `Row ${i + 1} status is inconsistent` });
    if (anyAllowed && Math.abs(total - 1) > ATTENTION_SUM_TOLERANCE) context.addIssue({ code: 'custom', message: `Row ${i + 1} must sum to one` });
    if (!anyAllowed && (total !== 0 || result.output[i].some(value => value !== 0))) context.addIssue({ code: 'custom', message: `Fully masked row ${i + 1} must have zero weights and zero output` });
  });
});
export type AttentionResult = z.infer<typeof AttentionResultSchema>;

/**
 * Exact single-head scaled dot-product attention with a numerically stable softmax.
 *
 * Fully masked rows (only reachable with a custom mask) have no position to attend
 * to: softmax over an empty set is undefined, so this engine returns zero weights
 * and a zero output vector and labels the row "fully-masked" instead of dividing
 * by zero or inventing a uniform distribution.
 */
export function attention(input: unknown): AttentionResult {
  const { queries, keys, values, mask } = AttentionInputSchema.parse(input);
  const tokens = queries.length;
  const keyDimension = queries[0].length;
  const valueDimension = values[0].length;
  const scale = 1 / Math.sqrt(keyDimension);
  const scores = queries.map(query => keys.map(key => query.reduce((sum, value, k) => sum + value * key[k], 0)));
  const scaled = scores.map(row => row.map(value => value * scale));
  const allowed = scaled.map((row, i) => row.map((_, j) =>
    mask.kind === 'none' ? true : mask.kind === 'causal' ? j <= i : mask.allowed[i][j]));
  const masked = scaled.map((row, i) => row.map((value, j) => allowed[i][j] ? value : null));
  const rowMaximum = masked.map(row => {
    const visible = row.filter((value): value is number => value !== null);
    return visible.length ? Math.max(...visible) : null;
  });
  const exponentials = masked.map((row, i) => row.map(value => value === null ? 0 : Math.exp(value - (rowMaximum[i] as number))));
  const weights = exponentials.map(row => {
    const denominator = row.reduce((sum, value) => sum + value, 0);
    return denominator === 0 ? row.map(() => 0) : row.map(value => value / denominator);
  });
  const rowStatus = rowMaximum.map(maximum => maximum === null ? 'fully-masked' as const : 'normalized' as const);
  const output = weights.map((row, i) => rowStatus[i] === 'fully-masked'
    ? Array.from({ length: valueDimension }, () => 0)
    : Array.from({ length: valueDimension }, (_, c) => row.reduce((sum, weight, j) => sum + weight * values[j][c], 0)));
  return AttentionResultSchema.parse({
    tokens, keyDimension, valueDimension, scale, scores, scaled, allowed, masked, rowMaximum, exponentials,
    weights, rowSums: weights.map(row => row.reduce((sum, value) => sum + value, 0)), rowStatus, output
  });
}
