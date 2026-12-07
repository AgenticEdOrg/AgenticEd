import { ExperimentDefinitionSchema, MemoryInputSchema, MemoryResultSchema, memoryLimits, PagingInputSchema, pagingLimits, QuantizationInputSchema, quantizationLimits, PrefillInputSchema, prefillLimits, BatchingInputSchema, batchingLimits, z,
  PagingStateSchema, QuantizationResultSchema, PrefillResultSchema, BatchingResultSchema } from '@agenticed/experiment-core';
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
  parameterSchema: z.toJSONSchema(PagingInputSchema), resultSchema: z.toJSONSchema(PagingStateSchema, { unrepresentable: 'any' }),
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

export const quantizationPresets = [
  { id: 'weights', name: 'Small weights', values: '0.12, -0.53, 0.08, 0.91, -0.27, 0.004, -0.66, 0.35' },
  { id: 'outlier', name: 'One large outlier', values: '0.12, -0.53, 0.08, 0.91, -0.27, 0.004, -0.66, 12' },
  { id: 'ties', name: 'Exact ties', values: '1.00048828125, 2049, 257, 259, 2.5' },
  { id: 'limits', name: 'Beyond FP16 limits', values: '65504, 65520, 70000, 0.00000005, 0.00000001' },
  { id: 'constant', name: 'Constant vector', values: '3, 3, 3, 3' },
  { id: 'zeros', name: 'All zeros', values: '0, 0, 0, 0' }
] as const;

export const quantizationExperiment = ExperimentDefinitionSchema.parse({
  id: 'quantization', version: '1.0.0', lab: 'inferencelab',
  title: 'Quantization and number formats',
  description: 'Store the same numbers in FP32, FP16, BF16, INT8 and INT4. Compare rounding error, clipping and bytes.',
  difficulty: 'intermediate', conceptIds: ['quantization', 'precision', 'number-formats'], prerequisiteIds: ['gpu-memory'],
  learningObjectives: ['Explain why FP16 and BF16 use the same bytes but round differently.', 'Calculate an INT8 scale and reconstruct values from codes.', 'Explain why one outlier hurts integer precision for every other value.'],
  executionType: 'browser', evidenceType: 'illustrative', visualizationType: 'error-bars',
  parameterSchema: z.toJSONSchema(QuantizationInputSchema), resultSchema: z.toJSONSchema(QuantizationResultSchema, { unrepresentable: 'any' }),
  defaultParameters: { values: [0.12, -0.53, 0.08, 0.91, -0.27, 0.004, -0.66, 0.35], clipThreshold: null },
  limits: { parameters: { values: { minimum: -quantizationLimits.maxMagnitude, maximum: quantizationLimits.maxMagnitude, unit: `up to ${quantizationLimits.maxValues} numbers` } } },
  units: 'Values are dimensionless. Sizes are bytes. Errors are absolute differences in the same units as the input.',
  assumptions: ['Inputs are typed as 64-bit numbers. Each format rounds them once, nearest with ties to even; overflow becomes infinity.',
    'INT8 and INT4 are symmetric and per-tensor: one scale for the whole vector, codes -127..127 and -7..7, zero point 0.',
    'The scale is stored as one FP32 number (4 bytes), counted as metadata, separately from the values.',
    'An all-zero vector uses scale 1 and code 0. An optional clip threshold replaces the largest absolute value as the range.',
    'This shows numerical error only. It is not a measurement of model accuracy or quality.'],
  references: [
    { title: 'A White Paper on Neural Network Quantization', url: 'https://arxiv.org/abs/2106.08295', note: 'Nagel et al., 2021. Section 2: uniform symmetric quantization, rounding and clipping error. Its signed grid is -128..127; this page uses the narrower -127..127.' },
    { title: 'A Study of BFLOAT16 for Deep Learning Training', url: 'https://arxiv.org/abs/1905.12322', note: 'Kalamkar et al., 2019. BF16 keeps FP32’s exponent range with fewer mantissa bits.' },
    { title: 'PyTorch tensor attributes (dtypes)', url: 'https://docs.pytorch.org/docs/2.15/tensor_attributes.html', note: 'Bit layouts: float16 is 1-5-10 and bfloat16 is 1-8-7 (sign, exponent, mantissa).' },
    { title: 'MDN — Math.fround()', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/fround', note: 'Nearest 32-bit float, ties to even. Used as an independent check in the tests.' }],
  reviewStatus: 'reference-tested', route: '/studio/inferencelab/quantization/'
});

export const prefillExperiment = ExperimentDefinitionSchema.parse({
  id: 'prefill-decode', version: '1.0.0', lab: 'inferencelab',
  title: 'Prefill and decode',
  description: 'See why reading a prompt is limited by math while writing tokens is limited by memory speed. Modeled times, not measurements.',
  difficulty: 'intermediate', conceptIds: ['prefill-decode', 'arithmetic-intensity', 'roofline'], prerequisiteIds: ['gpu-memory'],
  learningObjectives: ['Calculate FLOPs and bytes moved for prefill and for one decode step.', 'Use arithmetic intensity to tell compute-bound from bandwidth-bound work.', 'Explain why time to first token and time per output token respond to different hardware limits.'],
  executionType: 'browser', evidenceType: 'illustrative', visualizationType: 'roofline',
  parameterSchema: z.toJSONSchema(PrefillInputSchema), resultSchema: z.toJSONSchema(PrefillResultSchema, { unrepresentable: 'any' }),
  defaultParameters: { parameterCount: 8_000_000_000, weightBits: 16, layers: 32, kvHeads: 8, headDim: 128, cacheBytesPerElement: 2,
    promptTokens: 1024, outputTokens: 256, batchSize: 1, peakFlops: 1e14, bandwidth: 1e12, computeEfficiency: 1, bandwidthEfficiency: 1,
    prefillOverheadSeconds: 0, stepOverheadSeconds: 0 },
  limits: { parameters: prefillLimits },
  units: 'FLOPs, bytes, seconds. FLOP/s and bytes/s are user-entered example values, not a real device.',
  assumptions: ['2 FLOPs per parameter per token (one multiply, one add). Attention score math, activations and embeddings lookups are not modeled separately.',
    'Each forward pass reads every weight once, shared by the whole batch. Decode also reads the KV cache; both phases write new KV entries.',
    'Stage time = max(FLOPs ÷ (peak × efficiency), bytes ÷ (bandwidth × efficiency)). Overheads you enter are added once per stage.',
    'Prefill produces the first output token. All requests in a batch have the same lengths.',
    'With efficiencies at 1 and overheads at 0 this is a modeled lower bound under these assumptions, not a benchmark or prediction for real hardware.'],
  references: [
    { title: 'Roofline: An Insightful Visual Performance Model', url: 'https://www2.eecs.berkeley.edu/Pubs/TechRpts/2008/EECS-2008-134.html', note: 'Williams, Waterman and Patterson, 2008. Compute ceiling vs bandwidth x intensity.' },
    { title: 'Efficiently Scaling Transformer Inference', url: 'https://arxiv.org/abs/2211.05102', note: 'Pope et al., 2022. Analytical model of inference cost for processing input and generating tokens.' },
    { title: 'LLM Inference Unveiled: Survey and Roofline Model Insights', url: 'https://arxiv.org/abs/2402.16363', note: 'Yuan et al., 2024. Uses the roofline model to analyse LLM inference bottlenecks.' }],
  reviewStatus: 'reference-tested', route: '/studio/inferencelab/prefill-decode/'
});

export const batchingExperiment = ExperimentDefinitionSchema.parse({
  id: 'batching', version: '1.0.0', lab: 'inferencelab',
  title: 'Batching and queues',
  description: 'Send the same seeded requests through static, dynamic and continuous batching. Compare waits, latency, throughput and dropped work.',
  difficulty: 'advanced', conceptIds: ['batching', 'scheduling', 'queueing'], prerequisiteIds: ['prefill-decode'],
  learningObjectives: ['Describe how static, dynamic and continuous batching decide when to start work.', 'Read latency percentiles and throughput from a simulation, including dropped and unfinished work.', 'Explain why the same seed must give the same run.'],
  executionType: 'browser', evidenceType: 'simulated', visualizationType: 'schedule-timeline',
  parameterSchema: z.toJSONSchema(BatchingInputSchema), resultSchema: z.toJSONSchema(BatchingResultSchema, { unrepresentable: 'any' }),
  defaultParameters: { seed: 42, requestCount: 200, arrivalRatePerSecond: 4, promptMin: 32, promptMax: 512, outputMin: 16, outputMax: 256, maxRequestTokens: 4096,
    maxBatchSize: 8, batchTimeoutMs: 50, queueCapacity: 100, queueTimeoutMs: 10_000, iterationOverheadMs: 5, prefillMsPerToken: 0.05, decodeMsPerToken: 0.5,
    warmUpMs: 5000, horizonMs: 120_000 },
  limits: { parameters: batchingLimits },
  units: 'Simulated milliseconds and seconds, tokens and requests. Throughput counts the observation window after warm-up.',
  assumptions: ['Arrivals are a seeded Poisson process; prompt and output lengths are uniform whole numbers. Every policy gets the identical workload.',
    'One iteration costs overhead + prefill cost x prompt tokens of newly admitted requests + decode cost x requests already generating. Each request gains one token per iteration.',
    'Queue order is first-come-first-served. No preemption, priorities, chunked prefill or memory limit.',
    'Dropped work is reported: too long (prompt + output above the limit), queue full, or waited past the queue timeout.',
    'Caps: 500 requests, 4,096 tokens per request and 200,000 events per policy. Simulated time is not wall-clock time and not a measurement.'],
  references: [
    { title: 'Orca: A Distributed Serving System for Transformer-Based Generative Models', url: 'https://www.usenix.org/conference/osdi22/presentation/yu', note: 'Yu et al., OSDI 2022. Iteration-level scheduling, the idea behind continuous batching.' },
    { title: 'Efficient Memory Management for LLM Serving with PagedAttention', url: 'https://arxiv.org/abs/2309.06180', note: 'Kwon et al., 2023. Serving system that batches requests at iteration level.' }],
  reviewStatus: 'reference-tested', route: '/studio/inferencelab/batching/'
});
