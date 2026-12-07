import { z } from 'zod';

export const EvidenceSchema = z.enum(['illustrative', 'simulated', 'measured']);
export type Evidence = z.infer<typeof EvidenceSchema>;
export const ExecutionSchema = z.enum(['browser', 'server', 'provider']);
const Score = z.number().min(-20).max(20);
export const SoftmaxInputSchema = z.strictObject({ scores: z.tuple([Score, Score, Score]) });
export type SoftmaxInput = z.infer<typeof SoftmaxInputSchema>;
const Triple = z.tuple([z.number(), z.number(), z.number()]);
export const SoftmaxResultSchema = z.strictObject({
  maximum: Score,
  shifted: Triple,
  exponentials: Triple,
  denominator: z.number().min(1).max(3),
  probabilities: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1), z.number().min(0).max(1)]),
  sum: z.number().refine(value => Math.abs(value - 1) < 1e-12, 'Probabilities must sum to one')
}).refine(result => Math.abs(result.probabilities.reduce((a, b) => a + b, 0) - result.sum) < 1e-12,
  'Probability entries must agree with their total');
export type SoftmaxResult = z.infer<typeof SoftmaxResultSchema>;

/** Exact softmax of three illustrative, dimensionless scores; temperature = 1. */
export function softmax(input: unknown): SoftmaxResult {
  const { scores } = SoftmaxInputSchema.parse(input);
  const maximum = Math.max(...scores);
  const shifted = scores.map(score => score - maximum);
  const exponentials = shifted.map(Math.exp);
  const denominator = exponentials.reduce((total, value) => total + value, 0);
  const probabilities = exponentials.map(value => value / denominator);
  return SoftmaxResultSchema.parse({ maximum, shifted, exponentials, denominator, probabilities,
    sum: probabilities.reduce((total, value) => total + value, 0) });
}

export const ReferenceSchema = z.strictObject({
  title: z.string().min(1),
  url: z.url().refine(url => url.startsWith('https://'), 'Use HTTPS reference URLs'),
  note: z.string().min(1)
});
export type Reference = z.infer<typeof ReferenceSchema>;
/** One numeric bound per named parameter, used by experiments with mixed units. */
export const ParameterLimitSchema = z.strictObject({ minimum: z.number(), maximum: z.number(), unit: z.string().min(1) })
  .refine(limit => limit.minimum <= limit.maximum, 'Minimum must not exceed maximum');
export type ParameterLimit = z.infer<typeof ParameterLimitSchema>;
const LimitsSchema = z.union([
  z.strictObject({ minimum: z.number(), maximum: z.number(), count: z.number().int().positive() }),
  z.strictObject({ parameters: z.record(z.string().min(1), ParameterLimitSchema) })
]);
export const ExperimentDefinitionSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]+$/),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  lab: z.enum(['conceptlab', 'inferencelab', 'paper2lab']),
  title: z.string().min(1), description: z.string().min(1),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  conceptIds: z.array(z.string().min(1)).min(1),
  prerequisiteIds: z.array(z.string().min(1)),
  learningObjectives: z.array(z.string().min(1)).min(1),
  executionType: ExecutionSchema, evidenceType: EvidenceSchema,
  visualizationType: z.enum(['probability-bars', 'matrix-table', 'heatmap', 'token-chips', 'sampling-histogram', 'embedding-map', 'memory-breakdown', 'allocation-timeline', 'error-bars', 'roofline', 'schedule-timeline']),
  parameterSchema: z.record(z.string(), z.unknown()),
  resultSchema: z.record(z.string(), z.unknown()),
  defaultParameters: z.record(z.string(), z.unknown()),
  limits: LimitsSchema,
  units: z.string().min(1), assumptions: z.array(z.string().min(1)).min(1),
  references: z.array(ReferenceSchema).min(1),
  reviewStatus: z.enum(['reference-tested', 'scientifically-reviewed']),
  route: z.string().regex(/^\/studio\/[a-z0-9/-]+\/$/)
});
export type ExperimentDefinition = z.infer<typeof ExperimentDefinitionSchema>;
export * from './memory.ts';
export * from './random.ts';
export * from './kv-paging.ts';
export * from './quantization.ts';
export * from './prefill-decode.ts';
export * from './batching-engine.ts';
export * from './batching.ts';
export * from './scenario.ts';
export { z };
export * from './attention.ts';
export * from './tokenizer.ts';
export * from './sampling.ts';
export * from './embeddings.ts';
