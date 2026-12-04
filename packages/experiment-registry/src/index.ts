import { ExperimentDefinitionSchema, SoftmaxInputSchema, SoftmaxResultSchema, z } from '@agenticed/experiment-core';
import type { ExperimentDefinition } from '@agenticed/experiment-core';
import { memoryExperiment, pagingExperiment, quantizationExperiment, prefillExperiment, batchingExperiment } from './inferencelab.ts';
export * from './inferencelab.ts';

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

export const experiments: readonly ExperimentDefinition[] = [softmaxExperiment, memoryExperiment, pagingExperiment, quantizationExperiment, prefillExperiment, batchingExperiment];
export const labs = [
  { id: 'conceptlab', name: 'ConceptLab', verb: 'Understand', number: '01',
    description: 'Make model behavior visible. Change an input, follow the math, and build an intuition you can test.',
    topics: ['Tokenization', 'Embeddings', 'Attention', 'Text generation'],
    status: 'Foundation example available' },
  { id: 'inferencelab', name: 'InferenceLab', verb: 'Investigate', number: '02',
    description: 'Explore the trade-offs behind inference: memory, precision, latency and how requests share compute.',
    topics: [],
    status: 'First experiments available' },
  { id: 'paper2lab', name: 'Paper2Lab', verb: 'Connect', number: '03',
    description: 'Connect research to understanding: inspect evidence, revisit prerequisites and explore the relevant experiments.',
    topics: ['Source inspection', 'Grounded Q&A', 'Cross-lab research', 'Illustrative notebooks'],
    status: 'Research workspace planned' }
] as const;
export type LabId = typeof labs[number]['id'];
