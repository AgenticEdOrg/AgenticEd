import { test } from 'node:test';
import assert from 'node:assert/strict';
import { softmax, SoftmaxInputSchema, SoftmaxResultSchema, ExperimentDefinitionSchema, MemoryInputSchema, MemoryResultSchema, estimateMemory, advancePaging, createPagingState, quantize, modelPrefillDecode, runBatching } from '@agenticed/experiment-core';
import { experiments, softmaxExperiment } from '@agenticed/experiment-registry';

const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} != ${expected}`);

test('equal scores give exactly the same one-third probability', () => {
  const result = softmax({ scores: [0, 0, 0] });
  assert.deepEqual(result.exponentials, [1, 1, 1]);
  assert.equal(result.denominator, 3);
  result.probabilities.forEach(value => close(value, 1 / 3));
});
test('analytic exp(log(2)) fixture yields one half and two quarters', () => {
  const result = softmax({ scores: [Math.log(2), 0, 0] });
  [0.5, 0.25, 0.25].forEach((value, i) => close(result.probabilities[i], value));
});
test('default distribution matches independent reference constants', () => {
  const result = softmax({ scores: [2, 1, 0] });
  [0.6652409557748218, 0.24472847105479764, 0.09003057317038046].forEach((value, i) => close(result.probabilities[i], value));
});
test('adding a constant preserves probabilities and permutation preserves ordering', () => {
  const first = softmax({ scores: [2, 1, 0] });
  assert.deepEqual(first.probabilities, softmax({ scores: [12, 11, 10] }).probabilities);
  const permuted = softmax({ scores: [0, 2, 1] }).probabilities;
  [first.probabilities[2], first.probabilities[0], first.probabilities[1]].forEach((value, i) => close(permuted[i], value));
});
test('allowed extreme scores produce finite normalized values', () => {
  for (const scores of [[20, -20, 0], [-20, -20, -20], [20, 20, 20]]) {
    const result = softmax({ scores });
    close(result.sum, 1);
    result.probabilities.forEach(value => assert.ok(Number.isFinite(value) && value >= 0 && value <= 1));
  }
});
test('schema rejects incorrect dimensions, strings, nonfinite, unknown and out-of-bounds inputs', () => {
  for (const input of [null, {}, { scores: [] }, { scores: [1, 2] }, { scores: [1, 2, 3, 4] },
    { scores: ['2', 1, 0] }, { scores: [NaN, 0, 0] }, { scores: [Infinity, 0, 0] },
    { scores: [21, 0, 0] }, { scores: [-21, 0, 0] }, { scores: [0, 0, 0], model: 'unapproved' }]) {
    assert.equal(SoftmaxInputSchema.safeParse(input).success, false);
    assert.throws(() => softmax(input));
  }
});
test('result schema rejects invalid probabilities and normalization', () => {
  const result = softmax({ scores: [2, 1, 0] });
  assert.equal(SoftmaxResultSchema.safeParse({ ...result, sum: 0.8 }).success, false);
  assert.equal(SoftmaxResultSchema.safeParse({ ...result, probabilities: [2, -1, 0] }).success, false);
  assert.equal(SoftmaxResultSchema.safeParse({ ...result, probabilities: [0.1, 0.1, 0.1] }).success, false);
});
test('registry validates metadata, unique IDs/routes, defaults and input/result contracts', () => {
  assert.equal(new Set(experiments.map(item => item.id)).size, experiments.length);
  assert.equal(new Set(experiments.map(item => item.route)).size, experiments.length);
  // Every registered experiment must have its own input/result contract here.
  const contracts: Record<string, (input: unknown) => unknown> = {
    'scores-to-probabilities': input => SoftmaxResultSchema.parse(softmax(SoftmaxInputSchema.parse(input))),
    'kv-cache-paging': input => advancePaging(createPagingState(input)),
    'quantization': input => quantize(input),
    'prefill-decode': input => modelPrefillDecode(input),
    'batching': input => runBatching(input),
    'gpu-memory': input => MemoryResultSchema.parse(estimateMemory(MemoryInputSchema.parse(input)))
  };
  experiments.forEach(item => {
    ExperimentDefinitionSchema.parse(item);
    assert.ok(contracts[item.id], `missing contract for ${item.id}`);
    contracts[item.id](item.defaultParameters);
    // Results may be objects (properties) or lists (items); either way the shape must be described.
    assert.ok(item.parameterSchema.properties && (item.resultSchema.properties || item.resultSchema.items));
  });
  for (const invalid of [{ ...softmaxExperiment, version: 'latest' }, { ...softmaxExperiment, evidenceType: 'real-ish' },
    { ...softmaxExperiment, references: [] }, { ...softmaxExperiment, route: '/outside/' },
    { ...softmaxExperiment, limits: { parameters: { layers: { minimum: 5, maximum: 1, unit: 'layers' } } } }]) {
    assert.equal(ExperimentDefinitionSchema.safeParse(invalid).success, false);
  }
});
