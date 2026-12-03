import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import o200kRanks from 'js-tiktoken/ranks/o200k_base';
import { attention, createTokenizer, EmbeddingDatasetSchema, projectToTwoDimensions, sample, TOKENIZER_LIMITS } from '@agenticed/experiment-core';

// Bounded-workload checks for CL-06: the largest allowed input of each experiment must stay
// well inside an interactive budget. Limits are generous to tolerate slow school devices and CI.
const time = (run: () => unknown) => { const start = performance.now(); run(); return performance.now() - start; };
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

test('largest attention input (4 tokens, d_k = d_v = 4, causal) computes in under 5 ms', () => {
  const m = [[10, -10, 3, 1], [2, 9, -4, 0], [-7, 5, 5, 5], [1, 1, 1, -10]];
  const ms = median(Array.from({ length: 21 }, () => time(() => attention({ queries: m, keys: m, values: m, mask: { kind: 'causal' } }))));
  assert.ok(ms < 5, `${ms} ms`);
});

test('largest sampling input (8 tokens, 1,000 draws, all filters) computes in under 20 ms', () => {
  const input = { tokens: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], logits: [20, -20, 3, 2, 1, 0, -1, 19], temperature: 0.7, topK: 6, topP: 0.95, seed: 9, draws: 1000 };
  const ms = median(Array.from({ length: 21 }, () => time(() => sample(input))));
  assert.ok(ms < 20, `${ms} ms`);
});

test('2D projection of the full embedding dataset computes in under 250 ms', () => {
  const dataset = EmbeddingDatasetSchema.parse(JSON.parse(readFileSync(new URL('../../../packages/experiment-core/data/embeddings-all-minilm-l6-v2.json', import.meta.url), 'utf8')));
  const vectors = dataset.sentences.map(sentence => sentence.vector);
  const ms = median(Array.from({ length: 5 }, () => time(() => projectToTwoDimensions(vectors))));
  assert.ok(ms < 250, `${ms} ms`);
});

test('tokenizing the 2,000-character maximum with o200k_base takes under 500 ms after loading', () => {
  const tokenizer = createTokenizer('o200k_base', o200kRanks);
  const worst = ['The quick brown fox jumps over the lazy dog. ', 'こんにちは世界', '😀👍🏽', 'x'.repeat(200)];
  for (const sample of worst) {
    const text = sample.repeat(Math.ceil(TOKENIZER_LIMITS.maxCharacters / sample.length)).slice(0, TOKENIZER_LIMITS.maxCharacters).replace(/[\uD800-\uDBFF]$/, '');
    const ms = median(Array.from({ length: 3 }, () => time(() => tokenizer.encode({ text }))));
    assert.ok(ms < 500, `${JSON.stringify(sample.slice(0, 10))}: ${ms} ms`);
  }
});
