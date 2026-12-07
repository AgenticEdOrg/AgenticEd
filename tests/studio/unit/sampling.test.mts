import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, sample, SamplingInputSchema, SamplingResultSchema } from '@agenticed/experiment-core';
import { samplingExperiment } from '@agenticed/experiment-registry';

const close = (actual: number, expected: number, tolerance = 1e-12) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
const base = { tokens: ['mat', 'sofa', 'floor', 'roof', 'moon'], logits: [3.2, 2.1, 1.7, 0.4, -1.5], temperature: 1, topK: 0, topP: 1, seed: 42, draws: 200 };
// Reference probabilities and generator outputs below were computed separately in Python.
const reference = [0.6150414852261662, 0.20472952570651035, 0.13723430509644258, 0.03740071123371023, 0.005593972737170535];

test('mulberry32 reproduces values from an independent Python implementation', () => {
  const random = mulberry32(42);
  [0.6011037519201636, 0.44829055899754167, 0.8524657934904099, 0.6697340414393693, 0.17481389874592423].forEach(value => close(random(), value, 0));
  const zero = mulberry32(0);
  [0.26642920868471265, 0.0003297457005828619, 0.2232720274478197].forEach(value => close(zero(), value, 0));
});

test('temperature 1 with no filters equals plain softmax and sums to one', () => {
  const result = sample(base);
  reference.forEach((value, i) => close(result.finalProbabilities[i], value));
  reference.forEach((value, i) => close(result.temperatureProbabilities[i], value));
  assert.ok(result.status.every(status => status === 'kept'));
});

test('lower temperature sharpens: T = 0.5 matches the Python reference', () => {
  const result = sample({ ...base, temperature: 0.5 });
  [0.8588329315166721, 0.09516140131762925, 0.042758773877993546, 0.00317584713597617, 7.104615172897981e-05].forEach((value, i) => close(result.finalProbabilities[i], value));
});

test('temperature zero is greedy: probability one on the highest logit, every draw identical', () => {
  const result = sample({ ...base, temperature: 0, logits: [1, 4, 2, 0, 0] });
  assert.equal(result.mode, 'greedy');
  assert.deepEqual(result.finalProbabilities, [0, 1, 0, 0, 0]);
  assert.deepEqual(result.counts, [0, 200, 0, 0, 0]);
  assert.deepEqual(result.status, ['removed-by-greedy', 'kept', 'removed-by-greedy', 'removed-by-greedy', 'removed-by-greedy']);
});

test('ties: greedy picks the earliest token, and tied tokens get equal probability', () => {
  const greedy = sample({ ...base, temperature: 0, logits: [1, 3, 3, 0, 0] });
  assert.equal(greedy.greedyIndex, 1);
  const tied = sample({ ...base, logits: [2, 2, 0, 0, 0] });
  close(tied.finalProbabilities[0], tied.finalProbabilities[1]);
  const topOne = sample({ ...base, logits: [2, 2, 0, 0, 0], topK: 1 });
  assert.deepEqual(topOne.finalProbabilities, [1, 0, 0, 0, 0]);
});

test('top-k keeps exactly k tokens and renormalizes them', () => {
  const result = sample({ ...base, topK: 2 });
  close(result.finalProbabilities[0], 0.7502601055951176);
  close(result.finalProbabilities[1], 0.2497398944048824);
  assert.deepEqual(result.status.slice(2), ['removed-by-top-k', 'removed-by-top-k', 'removed-by-top-k']);
  assert.deepEqual(sample({ ...base, topK: 5 }).finalProbabilities, sample(base).finalProbabilities);
});

test('top-p keeps the smallest prefix reaching p, including edge values', () => {
  const p = sample({ ...base, topP: 0.9 });
  assert.deepEqual(p.status, ['kept', 'kept', 'kept', 'removed-by-top-p', 'removed-by-top-p']);
  const keptTotal = reference[0] + reference[1] + reference[2];
  [0, 1, 2].forEach(i => close(p.finalProbabilities[i], reference[i] / keptTotal));
  assert.deepEqual(sample({ ...base, topP: 0.01 }).status, ['kept', 'removed-by-top-p', 'removed-by-top-p', 'removed-by-top-p', 'removed-by-top-p']);
  assert.deepEqual(sample({ ...base, topP: reference[0] }).status.filter(status => status === 'kept').length, 1);
  assert.ok(sample({ ...base, topP: 1 }).status.every(status => status === 'kept'));
});

test('filters apply in the documented order: temperature, then top-k, then top-p on the renormalized remainder', () => {
  const result = sample({ ...base, topK: 3, topP: 0.8 });
  const k = [reference[0], reference[1], reference[2]];
  const total = k[0] + k[1] + k[2];
  // Within the top 3: 0.6150/0.9570 = 0.6427 < 0.8, then + 0.2139 = 0.8566 >= 0.8, so two tokens remain.
  assert.ok(k[0] / total < 0.8 && (k[0] + k[1]) / total >= 0.8);
  assert.deepEqual(result.status, ['kept', 'kept', 'removed-by-top-p', 'removed-by-top-k', 'removed-by-top-k']);
});

test('extreme logits stay finite and normalized', () => {
  for (const logits of [[20, -20, 0, -20, 20], [-20, -20, -20, -20, -20], [20, 19.999, -20, 0, 1]]) {
    for (const temperature of [0.01, 1, 5]) {
      const result = sample({ ...base, logits, temperature });
      result.finalProbabilities.forEach(value => assert.ok(Number.isFinite(value)));
      close(result.finalProbabilities.reduce((a, b) => a + b, 0), 1);
    }
  }
});

test('the same seed reproduces the same draws; a different seed changes them; frequencies approach probabilities', () => {
  const first = sample({ ...base, draws: 50 });
  assert.deepEqual(sample({ ...base, draws: 50 }).sequence, first.sequence);
  assert.notDeepEqual(sample({ ...base, draws: 50, seed: 7 }).sequence, first.sequence);
  const many = sample({ ...base, draws: 1000 });
  assert.equal(many.counts.reduce((a, b) => a + b, 0), 1000);
  many.counts.forEach((count, i) => assert.ok(Math.abs(count / 1000 - reference[i]) < 0.05, `token ${i}: ${count}`));
  const filtered = sample({ ...base, topK: 2, draws: 1000 });
  assert.deepEqual(filtered.counts.slice(2), [0, 0, 0]);
});

test('input schema rejects bad lengths, labels, ranges and unknown fields', () => {
  for (const input of [{ ...base, logits: [1, 2] }, { ...base, tokens: ['a'], logits: [1] }, { ...base, tokens: ['mat', 'mat', 'x', 'y', 'z'] },
    { ...base, tokens: ['', 'b', 'c', 'd', 'e'] }, { ...base, logits: [21, 0, 0, 0, 0] }, { ...base, temperature: -0.1 }, { ...base, temperature: 5.1 },
    { ...base, topK: 6 }, { ...base, topK: 1.5 }, { ...base, topP: 0 }, { ...base, topP: 1.01 }, { ...base, seed: -1 }, { ...base, draws: 0 },
    { ...base, draws: 1001 }, { ...base, logits: [NaN, 0, 0, 0, 0] }, { ...base, model: 'gpt' }]) {
    assert.equal(SamplingInputSchema.safeParse(input).success, false, JSON.stringify(input));
    assert.throws(() => sample(input));
  }
});

test('result schema rejects sampled removed tokens and broken normalization', () => {
  const result = sample({ ...base, topK: 2 });
  assert.equal(SamplingResultSchema.safeParse(result).success, true);
  assert.equal(SamplingResultSchema.safeParse({ ...result, counts: [100, 50, 50, 0, 0] }).success, false);
  assert.equal(SamplingResultSchema.safeParse({ ...result, finalProbabilities: [0.5, 0.4, 0, 0, 0] }).success, false);
});

test('registry entry is labelled synthetic and illustrative', () => {
  assert.equal(samplingExperiment.route, '/studio/conceptlab/sampling/');
  assert.equal(samplingExperiment.evidenceType, 'illustrative');
  assert.ok(samplingExperiment.assumptions.some(text => text.includes('synthetic')));
});
