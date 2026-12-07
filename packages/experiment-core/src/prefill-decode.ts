import { z } from 'zod';
import { boundedInt, CacheBytesSchema, kvBytes, WeightBitsSchema, weightBytes } from './memory.ts';

export const prefillLimits = {
  parameterCount: { minimum: 1, maximum: 1e13, unit: 'parameters' },
  layers: { minimum: 1, maximum: 1000, unit: 'layers' },
  kvHeads: { minimum: 1, maximum: 1024, unit: 'heads' },
  headDim: { minimum: 1, maximum: 4096, unit: 'elements' },
  promptTokens: { minimum: 1, maximum: 131_072, unit: 'tokens' },
  outputTokens: { minimum: 1, maximum: 4096, unit: 'tokens' },
  batchSize: { minimum: 1, maximum: 256, unit: 'requests' },
  peakFlops: { minimum: 1e9, maximum: 1e18, unit: 'FLOP/s' },
  bandwidth: { minimum: 1e8, maximum: 1e15, unit: 'bytes/s' },
  computeEfficiency: { minimum: 0.01, maximum: 1, unit: 'fraction' },
  bandwidthEfficiency: { minimum: 0.01, maximum: 1, unit: 'fraction' },
  prefillOverheadSeconds: { minimum: 0, maximum: 10, unit: 's' },
  stepOverheadSeconds: { minimum: 0, maximum: 1, unit: 's per step' }
} as const;
const bounded = (limit: { minimum: number; maximum: number }) => z.number().min(limit.minimum).max(limit.maximum);

export const PrefillInputSchema = z.strictObject({
  parameterCount: boundedInt(prefillLimits.parameterCount),
  weightBits: WeightBitsSchema,
  layers: boundedInt(prefillLimits.layers),
  kvHeads: boundedInt(prefillLimits.kvHeads),
  headDim: boundedInt(prefillLimits.headDim),
  cacheBytesPerElement: CacheBytesSchema,
  promptTokens: boundedInt(prefillLimits.promptTokens),
  outputTokens: boundedInt(prefillLimits.outputTokens),
  batchSize: boundedInt(prefillLimits.batchSize),
  peakFlops: bounded(prefillLimits.peakFlops),
  bandwidth: bounded(prefillLimits.bandwidth),
  computeEfficiency: bounded(prefillLimits.computeEfficiency),
  bandwidthEfficiency: bounded(prefillLimits.bandwidthEfficiency),
  prefillOverheadSeconds: bounded(prefillLimits.prefillOverheadSeconds),
  stepOverheadSeconds: bounded(prefillLimits.stepOverheadSeconds)
});
export type PrefillInput = z.infer<typeof PrefillInputSchema>;

export type Bottleneck = 'compute' | 'memory bandwidth' | 'balanced';
export type StageWork = { flops: number; bytes: number; computeSeconds: number; memorySeconds: number; boundSeconds: number; intensity: number; bottleneck: Bottleneck };
export type PrefillResult = {
  machineBalance: number; weightBytes: number;
  prefill: StageWork; firstDecodeStep: StageWork | null; lastDecodeStep: StageWork | null;
  decode: { steps: number; flops: number; bytes: number; computeSeconds: number; memorySeconds: number; boundSeconds: number; overheadSeconds: number };
  ttftSeconds: number; decodeSeconds: number; meanInterTokenSeconds: number | null; totalSeconds: number; outputTokensPerSecond: number;
};

/** One stage under the roofline idea: time is limited by whichever is slower, the math or the data movement. */
export function stageWork(flops: number, bytes: number, input: Pick<PrefillInput, 'peakFlops' | 'bandwidth' | 'computeEfficiency' | 'bandwidthEfficiency'>): StageWork {
  const computeSeconds = flops / (input.peakFlops * input.computeEfficiency);
  const memorySeconds = bytes / (input.bandwidth * input.bandwidthEfficiency);
  const bottleneck: Bottleneck = computeSeconds > memorySeconds ? 'compute' : memorySeconds > computeSeconds ? 'memory bandwidth' : 'balanced';
  return { flops, bytes, computeSeconds, memorySeconds, boundSeconds: Math.max(computeSeconds, memorySeconds), intensity: flops / bytes, bottleneck };
}

/**
 * Modeled prefill/decode time. Work model (PROPOSED IL-D07):
 * - each token costs 2 FLOPs per parameter (one multiply and one add); attention math is not counted;
 * - every forward pass reads all weights once;
 * - prefill writes the prompt's KV cache; decode step k reads the cache of (prompt + k - 1) tokens and writes one more.
 * Prefill produces the first output token, so there are (output tokens - 1) decode steps.
 * Overheads are added once per stage, outside the roofline time. Nothing here is a measurement.
 */
export function modelPrefillDecode(input: unknown): PrefillResult {
  const p = PrefillInputSchema.parse(input);
  const weights = weightBytes(p.parameterCount, p.weightBits);
  const cache = (tokens: number) => kvBytes({ layers: p.layers, kvHeads: p.kvHeads, headDim: p.headDim, cachedTokens: tokens, bytesPerElement: p.cacheBytesPerElement });
  const prefill = stageWork(2 * p.parameterCount * p.batchSize * p.promptTokens, weights + cache(p.batchSize * p.promptTokens), p);
  const steps = p.outputTokens - 1;
  const decodeStep = (k: number) => stageWork(2 * p.parameterCount * p.batchSize, weights + cache(p.batchSize * (p.promptTokens + k - 1)) + cache(p.batchSize), p);
  const decode = { steps, flops: 0, bytes: 0, computeSeconds: 0, memorySeconds: 0, boundSeconds: 0, overheadSeconds: steps * p.stepOverheadSeconds };
  for (let k = 1; k <= steps; k++) {
    const step = decodeStep(k);
    decode.flops += step.flops; decode.bytes += step.bytes;
    decode.computeSeconds += step.computeSeconds; decode.memorySeconds += step.memorySeconds; decode.boundSeconds += step.boundSeconds;
  }
  const ttftSeconds = prefill.boundSeconds + p.prefillOverheadSeconds;
  const decodeSeconds = decode.boundSeconds + decode.overheadSeconds;
  const totalSeconds = ttftSeconds + decodeSeconds;
  return {
    machineBalance: (p.peakFlops * p.computeEfficiency) / (p.bandwidth * p.bandwidthEfficiency), weightBytes: weights,
    prefill, firstDecodeStep: steps > 0 ? decodeStep(1) : null, lastDecodeStep: steps > 0 ? decodeStep(steps) : null,
    decode, ttftSeconds, decodeSeconds, meanInterTokenSeconds: steps > 0 ? decodeSeconds / steps : null, totalSeconds,
    outputTokensPerSecond: p.batchSize * p.outputTokens / totalSeconds
  };
}

const seconds = z.number().min(0);
const StageWorkSchema = z.object({ flops: z.number().min(0), bytes: z.number().min(0), computeSeconds: seconds, memorySeconds: seconds, boundSeconds: seconds,
  intensity: z.number().min(0), bottleneck: z.enum(['compute', 'memory bandwidth', 'balanced']) });
/** Result contract for the prefill/decode model. All values are modeled, not measured. */
export const PrefillResultSchema = z.object({
  machineBalance: z.number().positive(), weightBytes: z.number().min(0),
  prefill: StageWorkSchema, firstDecodeStep: StageWorkSchema.nullable(), lastDecodeStep: StageWorkSchema.nullable(),
  decode: z.object({ steps: z.number().int().min(0), flops: z.number().min(0), bytes: z.number().min(0), computeSeconds: seconds, memorySeconds: seconds, boundSeconds: seconds, overheadSeconds: seconds }),
  ttftSeconds: seconds, decodeSeconds: seconds, meanInterTokenSeconds: seconds.nullable(), totalSeconds: seconds, outputTokensPerSecond: z.number().min(0)
}).refine(result => Math.abs(result.totalSeconds - (result.ttftSeconds + result.decodeSeconds)) <= 1e-9 * Math.max(1, result.totalSeconds), 'Total time must equal time to first token plus decode time.');
