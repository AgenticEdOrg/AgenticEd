import { z } from 'zod';
import { BATCH_POLICIES, createBatchSimulation } from './batching-engine.ts';
import type { BatchParams, BatchPolicyResult } from './batching-engine.ts';

/** PROPOSED caps (IL-D09): 500 requests, 4,096 tokens per request, 200,000 events per policy. */
export const batchingLimits = {
  seed: { minimum: 0, maximum: 4_294_967_295, unit: 'seed' },
  requestCount: { minimum: 1, maximum: 500, unit: 'requests' },
  arrivalRatePerSecond: { minimum: 0.01, maximum: 1000, unit: 'requests/s' },
  promptMin: { minimum: 1, maximum: 4096, unit: 'tokens' },
  promptMax: { minimum: 1, maximum: 4096, unit: 'tokens' },
  outputMin: { minimum: 1, maximum: 4096, unit: 'tokens' },
  outputMax: { minimum: 1, maximum: 4096, unit: 'tokens' },
  maxRequestTokens: { minimum: 2, maximum: 4096, unit: 'tokens' },
  maxBatchSize: { minimum: 1, maximum: 64, unit: 'requests' },
  batchTimeoutMs: { minimum: 0, maximum: 60_000, unit: 'ms' },
  queueCapacity: { minimum: 1, maximum: 500, unit: 'requests' },
  queueTimeoutMs: { minimum: 0, maximum: 3_600_000, unit: 'ms (0 = none)' },
  iterationOverheadMs: { minimum: 0, maximum: 1000, unit: 'ms' },
  prefillMsPerToken: { minimum: 0, maximum: 100, unit: 'ms per token' },
  decodeMsPerToken: { minimum: 0, maximum: 1000, unit: 'ms per request' },
  warmUpMs: { minimum: 0, maximum: 3_600_000, unit: 'ms' },
  horizonMs: { minimum: 1, maximum: 3_600_000, unit: 'ms' }
} as const;
const int = (l: { minimum: number; maximum: number }) => z.number().int().min(l.minimum).max(l.maximum);
const num = (l: { minimum: number; maximum: number }) => z.number().min(l.minimum).max(l.maximum);
const L = batchingLimits;
const WorkloadRequestSchema = z.strictObject({ arrivalMs: z.number().min(0).max(L.horizonMs.maximum), promptTokens: int(L.promptMax), outputTokens: int(L.outputMax) });

export const BatchingInputSchema = z.strictObject({
  seed: int(L.seed), requestCount: int(L.requestCount), arrivalRatePerSecond: num(L.arrivalRatePerSecond),
  promptMin: int(L.promptMin), promptMax: int(L.promptMax), outputMin: int(L.outputMin), outputMax: int(L.outputMax), maxRequestTokens: int(L.maxRequestTokens),
  maxBatchSize: int(L.maxBatchSize), batchTimeoutMs: num(L.batchTimeoutMs), queueCapacity: int(L.queueCapacity), queueTimeoutMs: num(L.queueTimeoutMs),
  iterationOverheadMs: num(L.iterationOverheadMs), prefillMsPerToken: num(L.prefillMsPerToken), decodeMsPerToken: num(L.decodeMsPerToken),
  warmUpMs: num(L.warmUpMs), horizonMs: num(L.horizonMs),
  requests: z.array(WorkloadRequestSchema).min(1).max(L.requestCount.maximum).optional()
}).superRefine((p, context) => {
  if (p.promptMin > p.promptMax) context.addIssue({ code: 'custom', path: ['promptMin'], message: 'Shortest prompt must not be longer than the longest.' });
  if (p.outputMin > p.outputMax) context.addIssue({ code: 'custom', path: ['outputMin'], message: 'Shortest output must not be longer than the longest.' });
  if (p.warmUpMs >= p.horizonMs) context.addIssue({ code: 'custom', path: ['warmUpMs'], message: 'Warm-up must end before the simulation horizon.' });
});
export type BatchingInput = z.infer<typeof BatchingInputSchema>;

export const policyDefinitions: Record<string, string> = {
  static: 'Static: wait until a full batch is queued (or no more requests will arrive), then run that batch until every request in it is done.',
  dynamic: 'Dynamic: like static, but also start a smaller batch once the oldest queued request has waited the batch timeout.',
  continuous: 'Continuous: at every iteration, finished requests leave and queued requests join, up to the batch size.'
};

/** Run all three policies to the end on the same seeded workload (for tests and small runs). */
export function runBatching(input: unknown): BatchPolicyResult[] {
  const p: BatchParams = BatchingInputSchema.parse(input);
  return BATCH_POLICIES.map(policy => { const sim = createBatchSimulation(p, policy); sim.advance(Infinity); return sim.result(); });
}
