import { ExperimentDefinitionSchema, SoftmaxInputSchema, SoftmaxResultSchema, AttentionInputSchema, AttentionResultSchema,
  attention, softmax, z, TokenizerInputSchema, TextStatisticsSchema, analyzeText,
  SamplingInputSchema, SamplingResultSchema, sample, EmbeddingSelectionSchema, validateEmbeddingSelection } from '@agenticed/experiment-core';
import { MemoryInputSchema, MemoryResultSchema, estimateMemory, PagingInputSchema, PagingStateSchema, advancePaging, createPagingState,
  QuantizationInputSchema, QuantizationResultSchema, quantize, PrefillInputSchema, PrefillResultSchema, modelPrefillDecode,
  BatchingInputSchema, BatchingResultSchema, runBatching } from '@agenticed/experiment-core';
import { memoryExperiment, pagingExperiment, quantizationExperiment, prefillExperiment, batchingExperiment } from './inferencelab.ts';
export * from './inferencelab.ts';
export * from './glossary.ts';

export const softmaxExperiment = ExperimentDefinitionSchema.parse({
  id: 'scores-to-probabilities', version: '1.0.0', lab: 'conceptlab',
  title: 'Scores to probabilities',
  description: 'Change three scores. See how softmax turns their relative differences into probabilities.',
  difficulty: 'beginner', conceptIds: ['softmax', 'probability'], prerequisiteIds: [],
  learningObjectives: ['Explain why probabilities sum to one.', 'Observe how relative score differences change probabilities.', 'Trace stable softmax from scores to normalized outputs.'],
  executionType: 'browser', evidenceType: 'illustrative', visualizationType: 'probability-bars',
  parameterSchema: z.toJSONSchema(SoftmaxInputSchema), resultSchema: z.toJSONSchema(SoftmaxResultSchema),
  defaultParameters: { scores: [2, 1, 0] }, limits: { minimum: -20, maximum: 20, count: 3 },
  units: 'Scores and probabilities are dimensionless.',
  assumptions: ['Three user-defined scores; these are not outputs from a language model.',
    'Temperature is fixed at 1. No top-k, top-p, sampling or causal masking.',
    'Subtracting the largest score improves numerical stability without changing the distribution.',
    'The calculation uses JavaScript floating-point arithmetic; displayed values are rounded.'],
  references: [{ title: 'Deep Learning — Softmax units (section 6.2.2.3)',
    url: 'https://www.deeplearningbook.org/contents/mlp.html',
    note: 'Goodfellow, Bengio and Courville. Definition and interpretation of softmax.' }],
  reviewStatus: 'reference-tested', route: '/studio/conceptlab/softmax/'
});

export const attentionExperiment = ExperimentDefinitionSchema.parse({
  id: 'attention-qkv', version: '1.0.0', lab: 'conceptlab',
  title: 'Attention, step by step',
  description: 'Edit small query, key and value matrices. Follow scaled scores, masking and weights to each token\u2019s output.',
  difficulty: 'intermediate', conceptIds: ['attention', 'transformer', 'causal-mask', 'multi-head-attention'],
  prerequisiteIds: ['scores-to-probabilities'],
  learningObjectives: ['Compute attention scores as dot products between queries and keys.',
    'Explain why scores are divided by the square root of the key dimension.',
    'Show that a causal mask gives future positions exactly zero weight.',
    'Trace how attention weights mix value vectors into each output row.',
    'Explain how multiple heads repeat this calculation with separate projections.'],
  executionType: 'browser', evidenceType: 'illustrative', visualizationType: 'heatmap',
  parameterSchema: z.toJSONSchema(AttentionInputSchema, { unrepresentable: 'any' }),
  resultSchema: z.toJSONSchema(AttentionResultSchema, { unrepresentable: 'any' }),
  defaultParameters: { queries: [[1, 0], [0, 1], [1, 1]], keys: [[1, 0], [0, 1], [1, 1]],
    values: [[2, 0], [0, 2], [1, 1]], mask: { kind: 'none' } },
  limits: { minimum: -10, maximum: 10, count: 4 },
  units: 'All matrix entries, scores, weights and outputs are dimensionless. Up to 4 tokens and 4 columns per matrix.',
  assumptions: ['One attention head, applied to Q, K and V you type in. There are no learned projection matrices and no trained model.',
    'Self-attention: Q, K and V have one row per token. Q and K share the key dimension d_k; V may use a different d_v.',
    'Scores are divided by \u221ad_k, as in scaled dot-product attention. Masked positions are treated as \u2212\u221e before softmax, so their weight is exactly zero.',
    'Softmax subtracts each row\u2019s largest unmasked score first. This keeps exponentials bounded without changing the weights.',
    'A row with every position masked has nothing to attend to. Its weights and output are shown as zero and labeled, not normalized.',
    'Calculations use JavaScript double-precision arithmetic; displayed values are rounded.'],
  references: [{ title: 'Attention Is All You Need (sections 3.2.1\u20133.2.3)', url: 'https://arxiv.org/abs/1706.03762',
    note: 'Vaswani et al., 2017. Defines scaled dot-product attention, the \u221ad_k scaling, decoder masking and multi-head attention.' },
  { title: 'Speech and Language Processing (3rd ed. draft), Transformers chapter', url: 'https://web.stanford.edu/~jurafsky/slp3/',
    note: 'Jurafsky and Martin. Textbook explanation of self-attention, causal masking and multi-head attention.' },
  { title: 'Deep Learning \u2014 Softmax units (section 6.2.2.3)', url: 'https://www.deeplearningbook.org/contents/mlp.html',
    note: 'Goodfellow, Bengio and Courville. Softmax definition and the max-subtraction stability technique.' }],
  reviewStatus: 'reference-tested', route: '/studio/conceptlab/attention/'
});

export const tokenizerExperiment = ExperimentDefinitionSchema.parse({
  id: 'tokenizer-comparison', version: '1.0.0', lab: 'conceptlab',
  title: 'Text to tokens',
  description: 'Type any text and compare how two real tokenizers split it into numbered pieces, including emoji and non-Latin scripts.',
  difficulty: 'beginner', conceptIds: ['tokenization', 'byte-pair-encoding', 'unicode', 'context-length'], prerequisiteIds: [],
  learningObjectives: ['Explain that models read token IDs, not letters or words.',
    'Compare token counts for the same text under two real tokenizers.',
    'Recognise why emoji and non-Latin scripts can split into byte-level pieces.',
    'Explain why token counts from text alone underestimate a chat request.'],
  executionType: 'browser', evidenceType: 'illustrative', visualizationType: 'token-chips',
  parameterSchema: z.toJSONSchema(TokenizerInputSchema), resultSchema: z.toJSONSchema(TextStatisticsSchema),
  defaultParameters: { text: 'Tokenization splits text into pieces. Unbelievable!' },
  limits: { minimum: 0, maximum: 2000, count: 2000 },
  units: 'Counts are numbers of tokens, Unicode code points, visible characters (grapheme clusters) and UTF-8 bytes.',
  assumptions: ['Two real tokenizers: OpenAI\u2019s "gpt2" and "o200k_base" encodings, from the js-tiktoken 1.0.21 package, pinned by version and SHA-256.',
    'Typed text is encoded as ordinary text. Special tokens such as <|endoftext|> are never created from what you type.',
    'Counts cover your text only. Chat formatting, system prompts and tool definitions add tokens in real requests.',
    'Provider prices are not built in. The optional estimate multiplies tokens by a price you type.',
    'Text is limited to 2,000 characters and never leaves the browser tab.'],
  references: [{ title: 'tiktoken: OpenAI\u2019s BPE tokenizer', url: 'https://github.com/openai/tiktoken',
    note: 'Source of the gpt2 and o200k_base encodings. Reference token IDs in the tests come from its Python package.' },
  { title: 'Neural Machine Translation of Rare Words with Subword Units', url: 'https://arxiv.org/abs/1508.07909',
    note: 'Sennrich, Haddow and Birch, 2016. Introduces byte-pair encoding for subword tokenization.' },
  { title: 'Language Models are Unsupervised Multitask Learners (GPT-2)', url: 'https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf',
    note: 'Radford et al., 2019, section 2.2. Describes byte-level BPE as used by the gpt2 encoding.' },
  { title: 'js-tiktoken', url: 'https://github.com/dqbd/tiktoken',
    note: 'JavaScript port of tiktoken used to run both tokenizers in the browser (MIT licence).' }],
  reviewStatus: 'reference-tested', route: '/studio/conceptlab/tokenizers/'
});

export const samplingExperiment = ExperimentDefinitionSchema.parse({
  id: 'decoding-sampling', version: '1.0.0', lab: 'conceptlab',
  title: 'Choosing the next token',
  description: 'Adjust temperature, top-k and top-p on editable scores and watch which next tokens stay possible, then draw repeatable samples.',
  difficulty: 'intermediate', conceptIds: ['text-generation', 'temperature', 'top-k', 'top-p', 'sampling'], prerequisiteIds: ['scores-to-probabilities'],
  learningObjectives: ['Explain how temperature sharpens or flattens a probability distribution.',
    'Show which tokens top-k and top-p remove, and why the rest are renormalized.',
    'Explain why temperature 0 means always choosing the most likely token.',
    'Use a seed to reproduce a sequence of random draws.'],
  executionType: 'browser', evidenceType: 'illustrative', visualizationType: 'sampling-histogram',
  parameterSchema: z.toJSONSchema(SamplingInputSchema), resultSchema: z.toJSONSchema(SamplingResultSchema),
  defaultParameters: { tokens: ['mat', 'sofa', 'floor', 'roof', 'moon'], logits: [3.2, 2.1, 1.7, 0.4, -1.5], temperature: 1, topK: 0, topP: 1, seed: 42, draws: 200 },
  limits: { minimum: -20, maximum: 20, count: 8 },
  units: 'Logits are dimensionless scores; temperature is a dimensionless divisor; probabilities and frequencies are fractions of 1.',
  assumptions: ['The candidate tokens and their logits are synthetic numbers you type. No language model produced them.',
    'Filter order is fixed: divide logits by temperature, softmax, keep the top-k most probable, keep the smallest set reaching top-p, then renormalize.',
    'Temperature 0 means greedy decoding: the highest logit always wins. Ties go to the earliest token in the list.',
    'Top-k 0 and top-p 1 mean the filter is off. At least one token is always kept.',
    'Draws use the Mulberry32 generator with the seed shown, so the same settings repeat exactly. It is not suitable for security.',
    'A real model recomputes logits after every token. This page shows one step only.'],
  references: [{ title: 'The Curious Case of Neural Text Degeneration', url: 'https://arxiv.org/abs/1904.09751',
    note: 'Holtzman et al., 2020. Introduces nucleus (top-p) sampling and compares it with top-k and temperature.' },
  { title: 'Hierarchical Neural Story Generation', url: 'https://arxiv.org/abs/1805.04833',
    note: 'Fan, Lewis and Dauphin, 2018. Uses top-k sampling for open-ended generation.' },
  { title: 'Hugging Face Transformers: generation strategies', url: 'https://huggingface.co/docs/transformers/generation_strategies',
    note: 'Practical documentation of greedy decoding, temperature, top-k and top-p as used in a widely used library.' }],
  reviewStatus: 'reference-tested', route: '/studio/conceptlab/sampling/'
});

export const embeddingExperiment = ExperimentDefinitionSchema.parse({
  id: 'embedding-similarity', version: '1.0.0', lab: 'conceptlab',
  title: 'Meaning as vectors',
  description: 'Compare real sentence embeddings with cosine similarity and distance, then see what a 2D map keeps and what it distorts.',
  difficulty: 'intermediate', conceptIds: ['embeddings', 'cosine-similarity', 'vector-search', 'dimensionality-reduction'], prerequisiteIds: ['tokenizer-comparison'],
  learningObjectives: ['Explain an embedding as a list of numbers where similar meanings point in similar directions.',
    'Compare cosine similarity with Euclidean distance, with and without normalization.',
    'Find nearest neighbours of a sentence in a small collection.',
    'Explain why a 2D projection cannot preserve all distances.'],
  executionType: 'browser', evidenceType: 'measured', visualizationType: 'embedding-map',
  parameterSchema: z.toJSONSchema(EmbeddingSelectionSchema), resultSchema: z.toJSONSchema(EmbeddingSelectionSchema),
  defaultParameters: { a: 'cat-sun', b: 'kitten-window', normalize: false },
  limits: { minimum: -1, maximum: 1, count: 16 },
  units: 'Cosine similarity is dimensionless (from -1 to 1). Euclidean distance is in the model\u2019s own embedding units (no physical unit).',
  assumptions: ['Vectors are real outputs of all-MiniLM-L6-v2 (Apache-2.0), revision 751bff37, computed once with mean pooling and stored with file hashes. They are not generated in your browser.',
    'The collection is a fixed set of 16 sentences written for this lab. Custom text is not available: it would need a ~25 MB in-browser model or a server, and neither is approved yet.',
    'All vectors come from one model, so they share one embedding space. Vectors from different models are never compared.',
    'The 2D map uses principal component analysis on these 16 vectors. It keeps only part of the variation, so distances on the map can mislead; the original 384-dimensional values are always shown.',
    'Normalizing rescales each vector to length 1. Cosine similarity does not change; Euclidean distance does.'],
  references: [{ title: 'Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks', url: 'https://arxiv.org/abs/1908.10084',
    note: 'Reimers and Gurevych, 2019. The approach behind sentence-transformers models such as all-MiniLM-L6-v2.' },
  { title: 'all-MiniLM-L6-v2 model card', url: 'https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2',
    note: 'Model description, training data summary, intended use and Apache-2.0 licence.' },
  { title: 'Xenova/all-MiniLM-L6-v2 (ONNX weights used)', url: 'https://huggingface.co/Xenova/all-MiniLM-L6-v2',
    note: 'ONNX export of the same model, run with Transformers.js 4.3.2 to compute the stored vectors.' },
  { title: 'An Introduction to Statistical Learning, chapter 12 (principal components)', url: 'https://www.statlearning.com/',
    note: 'James, Witten, Hastie and Tibshirani. Explains principal component analysis and proportion of variance explained.' }],
  reviewStatus: 'reference-tested', route: '/studio/conceptlab/embeddings/'
});

export const experiments = [softmaxExperiment, attentionExperiment, tokenizerExperiment, samplingExperiment, embeddingExperiment,
  memoryExperiment, pagingExperiment, quantizationExperiment, prefillExperiment, batchingExperiment] as const;

/** Runtime contract for each registered experiment: validate parameters, run, validate the result. */
export const experimentContracts = {
  'scores-to-probabilities': { input: SoftmaxInputSchema, result: SoftmaxResultSchema, run: softmax },
  'attention-qkv': { input: AttentionInputSchema, result: AttentionResultSchema, run: attention },
  /** Tokenization itself needs a downloaded vocabulary; the synchronous contract covers the tokenizer-independent counts. */
  'tokenizer-comparison': { input: TokenizerInputSchema, result: TextStatisticsSchema, run: analyzeText },
  'decoding-sampling': { input: SamplingInputSchema, result: SamplingResultSchema, run: sample },
  /** Comparisons need the downloaded dataset; the synchronous contract validates a sentence selection. */
  'embedding-similarity': { input: EmbeddingSelectionSchema, result: EmbeddingSelectionSchema, run: validateEmbeddingSelection },
  'gpu-memory': { input: MemoryInputSchema, result: MemoryResultSchema, run: estimateMemory },
  /** One step from the start; the page then steps on from there. */
  'kv-cache-paging': { input: PagingInputSchema, result: PagingStateSchema, run: (input: unknown) => advancePaging(createPagingState(input)) },
  'quantization': { input: QuantizationInputSchema, result: QuantizationResultSchema, run: quantize },
  'prefill-decode': { input: PrefillInputSchema, result: PrefillResultSchema, run: modelPrefillDecode },
  'batching': { input: BatchingInputSchema, result: BatchingResultSchema, run: runBatching }
} as const;
export const labs = [
  { id: 'conceptlab', name: 'ConceptLab', verb: 'Understand', number: '01',
    description: 'Make model behavior visible. Change an input, follow the math, and build an intuition you can test.',
    topics: ['Transformer blocks', 'Retrieval and RAG'],
    status: '5 experiments available' },
  { id: 'inferencelab', name: 'InferenceLab', verb: 'Investigate', number: '02',
    description: 'Explore the trade-offs behind inference: memory, precision, latency and how requests share compute.',
    topics: [],
    status: '5 experiments available' },
  { id: 'paper2lab', name: 'Paper2Lab', verb: 'Connect', number: '03',
    description: 'Connect research to understanding: inspect evidence, revisit prerequisites and explore the relevant experiments.',
    topics: ['Source inspection', 'Grounded Q&A', 'Cross-lab research', 'Illustrative notebooks'],
    status: 'Research workspace planned' },
  { id: 'researchlab', name: 'ResearchLab', verb: 'Write', number: '04',
    description: 'Enter one problem statement to generate a research proposal from abstract to conclusion.',
    topics: [], status: 'Local paper writer' }
] as const;
export type LabId = typeof labs[number]['id'];

/**
 * Related topics in the other labs, by shared concept ID. Links go to the lab page with only
 * this experiment's ID as return context. InferenceLab has experiments for kv-cache and
 * prefill-decode; Paper2Lab has none yet, and its page says so.
 */
export const crossLabLinks: Partial<Record<keyof typeof experimentContracts, { lab: LabId; concept: string; topic: string }>> = {
  'attention-qkv': { lab: 'inferencelab', concept: 'kv-cache', topic: 'KV cache' },
  'decoding-sampling': { lab: 'inferencelab', concept: 'prefill-decode', topic: 'Prefill & decode' },
  'embedding-similarity': { lab: 'paper2lab', concept: 'grounded-qa', topic: 'Grounded Q&A' }
};
