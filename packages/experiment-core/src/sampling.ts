import { z } from 'zod';

/**
 * Next-token sampling controls applied to a small, user-edited (synthetic) logit vector.
 *
 * Filter order (documented and fixed): temperature → softmax → top-k → top-p → renormalize → sample.
 * This is the order used by Hugging Face Transformers' default logits warpers (temperature,
 * then top-k, then top-p). Temperature 0 means greedy decoding: the highest logit is chosen
 * with probability one, and ties go to the lowest index (the earliest token in the list).
 */

export const SAMPLING_LIMITS = { minTokens: 2, maxTokens: 8, minLogit: -20, maxLogit: 20, maxTemperature: 5, maxDraws: 1000, maxSeed: 4294967295 } as const;
const SUM_TOLERANCE = 1e-12;

export const SamplingInputSchema = z.strictObject({
  tokens: z.array(z.string().trim().min(1).max(12)).min(SAMPLING_LIMITS.minTokens).max(SAMPLING_LIMITS.maxTokens),
  logits: z.array(z.number().min(SAMPLING_LIMITS.minLogit).max(SAMPLING_LIMITS.maxLogit)).min(SAMPLING_LIMITS.minTokens).max(SAMPLING_LIMITS.maxTokens),
  temperature: z.number().min(0).max(SAMPLING_LIMITS.maxTemperature),
  /** 0 turns top-k off; otherwise keep the k most probable tokens. */
  topK: z.number().int().min(0).max(SAMPLING_LIMITS.maxTokens),
  /** 1 turns top-p off; otherwise keep the smallest set whose probability reaches p. */
  topP: z.number().gt(0).max(1),
  seed: z.number().int().min(0).max(SAMPLING_LIMITS.maxSeed),
  draws: z.number().int().min(1).max(SAMPLING_LIMITS.maxDraws)
}).superRefine((input, context) => {
  if (input.tokens.length !== input.logits.length) context.addIssue({ code: 'custom', path: ['logits'], message: 'Give one logit per token' });
  if (input.topK > input.tokens.length) context.addIssue({ code: 'custom', path: ['topK'], message: 'Top-k cannot exceed the number of tokens' });
  if (new Set(input.tokens.map(token => token.trim())).size !== input.tokens.length) context.addIssue({ code: 'custom', path: ['tokens'], message: 'Token labels must be different' });
});
export type SamplingInput = z.infer<typeof SamplingInputSchema>;

const Probabilities = z.array(z.number().min(0).max(1));
export const SamplingResultSchema = z.strictObject({
  mode: z.enum(['greedy', 'sampled']),
  greedyIndex: z.number().int().min(0),
  /** Probabilities after temperature, before any filtering. */
  temperatureProbabilities: Probabilities,
  /** Why each token was kept or removed. */
  status: z.array(z.enum(['kept', 'removed-by-top-k', 'removed-by-top-p', 'removed-by-greedy'])),
  finalProbabilities: Probabilities,
  /** Up to the first 50 draws, as token indices. */
  sequence: z.array(z.number().int().min(0)),
  counts: z.array(z.number().int().min(0)),
  draws: z.number().int().min(1)
}).superRefine((result, context) => {
  const n = result.finalProbabilities.length;
  if ([result.temperatureProbabilities, result.status, result.counts].some(list => list.length !== n)) { context.addIssue({ code: 'custom', message: 'Result lengths are inconsistent' }); return; }
  const total = result.finalProbabilities.reduce((sum, value) => sum + value, 0);
  if (Math.abs(total - 1) > SUM_TOLERANCE) context.addIssue({ code: 'custom', message: 'Final probabilities must sum to one' });
  if (Math.abs(result.temperatureProbabilities.reduce((sum, value) => sum + value, 0) - 1) > SUM_TOLERANCE) context.addIssue({ code: 'custom', message: 'Temperature probabilities must sum to one' });
  if (result.status.some((status, i) => status !== 'kept' && result.finalProbabilities[i] !== 0)) context.addIssue({ code: 'custom', message: 'Removed tokens must have zero probability' });
  if (result.counts.reduce((sum, value) => sum + value, 0) !== result.draws) context.addIssue({ code: 'custom', message: 'Counts must add up to the number of draws' });
  if (result.counts.some((count, i) => count > 0 && result.finalProbabilities[i] === 0)) context.addIssue({ code: 'custom', message: 'A removed token was sampled' });
});
export type SamplingResult = z.infer<typeof SamplingResultSchema>;

/** Mulberry32: a small, fast, seedable 32-bit generator. Returns numbers in [0, 1). Not for cryptography. */
export function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Indices ordered by probability (highest first); ties keep the earlier token first. */
const rankOrder = (probabilities: number[]) => probabilities.map((p, i) => [p, i] as const)
  .sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, i]) => i);

export function sample(input: unknown): SamplingResult {
  const { logits, temperature, topK, topP, seed, draws } = SamplingInputSchema.parse(input);
  const n = logits.length;
  const maxLogit = Math.max(...logits);
  const greedyIndex = logits.indexOf(maxLogit);
  let temperatureProbabilities: number[];
  const status: SamplingResult['status'] = Array.from({ length: n }, () => 'kept');
  let finalProbabilities: number[];
  if (temperature === 0) {
    temperatureProbabilities = logits.map((_, i) => i === greedyIndex ? 1 : 0);
    finalProbabilities = [...temperatureProbabilities];
    status.forEach((_, i) => { if (i !== greedyIndex) status[i] = 'removed-by-greedy'; });
  } else {
    const weights = logits.map(logit => Math.exp((logit - maxLogit) / temperature));
    const total = weights.reduce((sum, value) => sum + value, 0);
    temperatureProbabilities = weights.map(value => value / total);
    const order = rankOrder(temperatureProbabilities);
    if (topK > 0) order.slice(topK).forEach(i => { status[i] = 'removed-by-top-k'; });
    const afterK = order.filter(i => status[i] === 'kept');
    const keptMass = afterK.reduce((sum, i) => sum + temperatureProbabilities[i], 0);
    if (topP < 1) {
      let cumulative = 0;
      afterK.forEach((i, position) => {
        if (position > 0 && cumulative >= topP - 1e-12) status[i] = 'removed-by-top-p';
        cumulative += temperatureProbabilities[i] / keptMass;
      });
    }
    const kept = temperatureProbabilities.map((p, i) => status[i] === 'kept' ? p : 0);
    const keptTotal = kept.reduce((sum, value) => sum + value, 0);
    finalProbabilities = kept.map(value => value / keptTotal);
  }
  const random = mulberry32(seed);
  const counts = Array.from({ length: n }, () => 0);
  const sequence: number[] = [];
  const lastKept = finalProbabilities.reduce((last, p, i) => p > 0 ? i : last, 0);
  for (let draw = 0; draw < draws; draw += 1) {
    const u = random();
    let cumulative = 0;
    let chosen = lastKept;
    for (let i = 0; i < n; i += 1) {
      if (finalProbabilities[i] === 0) continue;
      cumulative += finalProbabilities[i];
      if (u < cumulative) { chosen = i; break; }
    }
    counts[chosen] += 1;
    if (sequence.length < 50) sequence.push(chosen);
  }
  return SamplingResultSchema.parse({ mode: temperature === 0 ? 'greedy' : 'sampled', greedyIndex, temperatureProbabilities,
    status, finalProbabilities, sequence, counts, draws });
}
