import { ExperimentDefinitionSchema, MemoryInputSchema, MemoryResultSchema, memoryLimits, PagingInputSchema, pagingLimits, z } from '@agenticed/experiment-core';
import type { MemoryInput } from '@agenticed/experiment-core';

/** Model shapes copied from the publisher. Workload numbers never come from a preset. */
export type ModelShape = Pick<MemoryInput, 'parameterCount' | 'layers' | 'attentionHeads' | 'kvHeads' | 'headDim'>;
export type ModelPreset = { id: string; version: string; name: string; shape: ModelShape; source: string; urls: readonly string[]; accessed: string };
const hub = 'https://huggingface.co/Qwen/';
export const modelPresets: readonly ModelPreset[] = [
  { id: 'example', version: '1', name: 'Example values, not a real model',
    shape: { parameterCount: 8_000_000_000, layers: 32, attentionHeads: 32, kvHeads: 8, headDim: 128 },
    source: 'Round numbers chosen for learning. Not a real model.', urls: [], accessed: '2026-12-03' },
  { id: 'qwen2.5-7b-instruct', version: '1', name: 'Qwen2.5-7B-Instruct',
    shape: { parameterCount: 7_610_000_000, layers: 28, attentionHeads: 28, kvHeads: 4, headDim: 128 },
    source: 'Shape from the published config.json; head dimension = 3584 / 28. Parameter count from the model card (rounded to 7.61B).',
    urls: [`${hub}Qwen2.5-7B-Instruct/raw/main/config.json`, `${hub}Qwen2.5-7B-Instruct`], accessed: '2026-12-03' },
  { id: 'qwen2.5-0.5b-instruct', version: '1', name: 'Qwen2.5-0.5B-Instruct',
    shape: { parameterCount: 490_000_000, layers: 24, attentionHeads: 14, kvHeads: 2, headDim: 64 },
    source: 'Shape from the published config.json; head dimension = 896 / 14. Parameter count from the model card (rounded to 0.49B).',
    urls: [`${hub}Qwen2.5-0.5B-Instruct/raw/main/config.json`, `${hub}Qwen2.5-0.5B-Instruct`], accessed: '2026-12-03' }
];

const nist = { title: 'NIST — Prefixes for binary multiples', url: 'https://physics.nist.gov/cuu/Units/binary.html', note: 'Defines GiB (2^30 bytes) beside GB (10^9 bytes).' };
const gqa = { title: 'GQA: Training Generalized Multi-Query Transformer Models', url: 'https://arxiv.org/abs/2305.13245', note: 'Ainslie et al., 2023. Grouped key/value heads between multi-head and multi-query attention.' };
const presetReferences = modelPresets.flatMap(preset => preset.urls.map((url, i) => ({
  title: `${preset.name} — ${i === 0 ? 'published configuration' : 'model card'}`, url, note: `Preset source, opened ${preset.accessed}.` })));

export const memoryExperiment = ExperimentDefinitionSchema.parse({
  id: 'gpu-memory', version: '1.0.0', lab: 'inferencelab',
  title: 'GPU memory estimator',
  description: 'Change a model and its workload. See the memory its weights and KV cache need, with overhead kept separate.',
  difficulty: 'beginner', conceptIds: ['gpu-memory', 'kv-cache', 'precision'], prerequisiteIds: [],
  learningObjectives: ['Calculate weight memory from parameter count and precision.', 'Explain why KV cache memory grows with tokens and requests.', 'Tell GB and GiB apart.'],
  executionType: 'browser', evidenceType: 'illustrative', visualizationType: 'memory-breakdown',
  parameterSchema: z.toJSONSchema(MemoryInputSchema), resultSchema: z.toJSONSchema(MemoryResultSchema),
  defaultParameters: { ...modelPresets[0].shape, weightBits: 16, activeRequests: 1, cachedTokensPerRequest: 4096,
    cacheBytesPerElement: 2, quantizationMetadataBytes: 0, runtimeOverheadBytes: 0, budgetBytes: 0 },
  limits: { parameters: memoryLimits },
  units: 'Bytes. GB = 10^9 bytes, MiB = 2^20 bytes, GiB = 2^30 bytes.',
  assumptions: ['Every weight uses the same precision. Mixed precision is not modeled.',
    'Every active request holds the same number of cached tokens.',
    'Quantization metadata and runtime overhead are numbers you enter. They are not predicted.',
    'Not modeled: mixture-of-experts behavior, tensor-parallel copies, optimizer state, sliding windows, prefix sharing.',
    'A total below your budget does not prove that a model will run on a device.'],
  references: [{ title: 'Optimizing LLMs for Speed and Memory', url: 'https://huggingface.co/docs/transformers/en/llm_tutorial_optimization', note: 'Hugging Face documentation. Explains the KV cache size calculation.' }, gqa, nist, ...presetReferences],
  reviewStatus: 'reference-tested', route: '/studio/inferencelab/gpu-memory/'
});

const paged = { title: 'Efficient Memory Management for LLM Serving with PagedAttention', url: 'https://arxiv.org/abs/2309.06180', note: 'Kwon et al., 2023. KV cache blocks, fragmentation and waste.' };
const mqa = { title: 'Fast Transformer Decoding: One Write-Head is All You Need', url: 'https://arxiv.org/abs/1911.02150', note: 'Shazeer, 2019. Multi-query attention: one shared key/value head.' };

export const pagingExperiment = ExperimentDefinitionSchema.parse({
  id: 'kv-cache-paging', version: '1.0.0', lab: 'inferencelab',
  title: 'KV cache growth and paging',
  description: 'Watch requests grow their KV cache token by token, in fixed-size blocks. See used, unused and free memory.',
  difficulty: 'intermediate', conceptIds: ['kv-cache', 'paged-allocation', 'grouped-query-attention'], prerequisiteIds: ['gpu-memory'],
  learningObjectives: ['Explain why blocks leave unused space inside them.', 'Compare logical, allocated and free memory as requests change.', 'Compare cache size under MHA, GQA and MQA.'],
  executionType: 'browser', evidenceType: 'simulated', visualizationType: 'allocation-timeline',
  parameterSchema: z.toJSONSchema(PagingInputSchema), resultSchema: { type: 'object', properties: { step: { type: 'integer' }, requests: { type: 'array' } } },
  defaultParameters: { seed: 42, requestCount: 6, maxPromptTokens: 64, maxOutputTokens: 48, arrivalSpread: 20, blockSize: 16, capacityBlocks: 48,
    layers: 32, attentionHeads: 32, gqaKvHeads: 8, headDim: 128, bytesPerElement: 2 },
  limits: { parameters: pagingLimits },
  units: 'Tokens, blocks and bytes. One step = one generated token for every running request.',
  assumptions: ['Requests are admitted first-come-first-served only if their worst-case blocks fit; blocks are then handed out as tokens arrive.',
    'Each step, every running request adds exactly one token. A prompt is written in the step it is admitted.',
    'The lowest-numbered free block is used first. Finished requests return their blocks at the next step.',
    'Not modeled: prefix sharing, copy-on-write, sliding windows, swapping, preemption, or memory for weights and activations.',
    'Requests and lengths come from a seeded generator. The same seed repeats the same run; it is not real traffic.'],
  references: [paged, gqa, mqa],
  reviewStatus: 'reference-tested', route: '/studio/inferencelab/kv-cache/'
});
