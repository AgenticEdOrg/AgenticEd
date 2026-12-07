import { z } from 'zod';

/** Decimal and binary byte units. GB is 10^9 bytes; GiB is 2^30 bytes. */
export const BYTES_PER_GB = 1e9;
export const BYTES_PER_MIB = 2 ** 20;
export const BYTES_PER_GIB = 2 ** 30;
export const toGB = (bytes: number) => bytes / BYTES_PER_GB;
export const toGiB = (bytes: number) => bytes / BYTES_PER_GIB;

/** The same bounds drive schemas, forms and the registry. */
export const memoryLimits = {
  parameterCount: { minimum: 1, maximum: 1e13, unit: 'parameters' },
  layers: { minimum: 1, maximum: 1000, unit: 'layers' },
  attentionHeads: { minimum: 1, maximum: 1024, unit: 'heads' },
  kvHeads: { minimum: 1, maximum: 1024, unit: 'heads' },
  headDim: { minimum: 1, maximum: 4096, unit: 'elements' },
  activeRequests: { minimum: 0, maximum: 100_000, unit: 'requests' },
  cachedTokensPerRequest: { minimum: 0, maximum: 10_000_000, unit: 'tokens' },
  quantizationMetadataBytes: { minimum: 0, maximum: 1e13, unit: 'bytes' },
  runtimeOverheadBytes: { minimum: 0, maximum: 1e13, unit: 'bytes' },
  budgetBytes: { minimum: 0, maximum: 1e15, unit: 'bytes (0 = none)' }
} as const;
export const boundedInt = (limit: { minimum: number; maximum: number }) => z.number().int().min(limit.minimum).max(limit.maximum);

export type KvShape = { layers: number; kvHeads: number; headDim: number; cachedTokens: number; bytesPerElement: number };
/** KV bytes = 2 * layers * KV heads * head dimension * total cached tokens * bytes per element. The 2 is one key plus one value. */
export function kvBytes({ layers, kvHeads, headDim, cachedTokens, bytesPerElement }: KvShape): number {
  return 2 * layers * kvHeads * headDim * cachedTokens * bytesPerElement;
}
/** Ideal weight bytes = parameter count * bits per weight / 8. */
export const weightBytes = (parameterCount: number, bitsPerWeight: number) => parameterCount * bitsPerWeight / 8;

export const WeightBitsSchema = z.union([z.literal(32), z.literal(16), z.literal(8), z.literal(4)]);
export const CacheBytesSchema = z.union([z.literal(4), z.literal(2), z.literal(1)]);
export const MemoryInputSchema = z.strictObject({
  parameterCount: boundedInt(memoryLimits.parameterCount),
  weightBits: WeightBitsSchema,
  layers: boundedInt(memoryLimits.layers),
  attentionHeads: boundedInt(memoryLimits.attentionHeads),
  kvHeads: boundedInt(memoryLimits.kvHeads),
  headDim: boundedInt(memoryLimits.headDim),
  activeRequests: boundedInt(memoryLimits.activeRequests),
  cachedTokensPerRequest: boundedInt(memoryLimits.cachedTokensPerRequest),
  cacheBytesPerElement: CacheBytesSchema,
  quantizationMetadataBytes: boundedInt(memoryLimits.quantizationMetadataBytes),
  runtimeOverheadBytes: boundedInt(memoryLimits.runtimeOverheadBytes),
  budgetBytes: boundedInt(memoryLimits.budgetBytes)
}).superRefine((input, context) => {
  if (input.attentionHeads % input.kvHeads !== 0) {
    context.addIssue({ code: 'custom', path: ['kvHeads'], message: 'Attention heads must divide evenly by KV heads.' });
  }
  const kv = kvBytes({ ...input, cachedTokens: input.activeRequests * input.cachedTokensPerRequest, bytesPerElement: input.cacheBytesPerElement });
  const total = kv + weightBytes(input.parameterCount, input.weightBits) + input.quantizationMetadataBytes + input.runtimeOverheadBytes;
  if (total > Number.MAX_SAFE_INTEGER) {
    context.addIssue({ code: 'custom', path: ['cachedTokensPerRequest'], message: 'This workload is too large to count exactly. Lower the tokens or requests.' });
  }
});
export type MemoryInput = z.infer<typeof MemoryInputSchema>;

const Bytes = z.number().min(0);
export const MemoryResultSchema = z.strictObject({
  totalCachedTokens: z.number().int().min(0),
  weightBytes: Bytes, kvBytes: Bytes, quantizationMetadataBytes: Bytes, runtimeOverheadBytes: Bytes, totalBytes: Bytes,
  kvBytesPerToken: Bytes, kvBytesPerRequest: Bytes,
  attentionType: z.enum(['MHA', 'GQA', 'MQA']),
  budgetShare: z.number().min(0).nullable()
}).refine(r => Math.abs(r.weightBytes + r.kvBytes + r.quantizationMetadataBytes + r.runtimeOverheadBytes - r.totalBytes) <= 1, 'Parts must add up to the total');
export type MemoryResult = z.infer<typeof MemoryResultSchema>;

/** MHA: one KV head per query head. MQA: one KV head in total. GQA: anything between. */
export function attentionType(attentionHeads: number, kvHeads: number): 'MHA' | 'GQA' | 'MQA' {
  return kvHeads === attentionHeads ? 'MHA' : kvHeads === 1 ? 'MQA' : 'GQA';
}

/** Memory estimate from stated inputs. It does not predict whether a model fits on a device. */
export function estimateMemory(input: unknown): MemoryResult {
  const p = MemoryInputSchema.parse(input);
  const totalCachedTokens = p.activeRequests * p.cachedTokensPerRequest;
  const kv = (cachedTokens: number) => kvBytes({ ...p, cachedTokens, bytesPerElement: p.cacheBytesPerElement });
  const weights = weightBytes(p.parameterCount, p.weightBits);
  const totalBytes = weights + kv(totalCachedTokens) + p.quantizationMetadataBytes + p.runtimeOverheadBytes;
  return MemoryResultSchema.parse({
    totalCachedTokens, weightBytes: weights, kvBytes: kv(totalCachedTokens),
    quantizationMetadataBytes: p.quantizationMetadataBytes, runtimeOverheadBytes: p.runtimeOverheadBytes, totalBytes,
    kvBytesPerToken: kv(1), kvBytesPerRequest: kv(p.cachedTokensPerRequest),
    attentionType: attentionType(p.attentionHeads, p.kvHeads),
    budgetShare: p.budgetBytes === 0 ? null : totalBytes / p.budgetBytes
  });
}
