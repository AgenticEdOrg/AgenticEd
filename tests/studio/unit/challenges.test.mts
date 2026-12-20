import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateMemory, blocksFor, quantize, modelPrefillDecode, runBatching } from '@agenticed/experiment-core';
import { memoryExperiment, quantizationPresets, prefillExperiment, batchingExperiment, glossary } from '@agenticed/experiment-registry';

// Each challenge marks one answer as correct. These tests check that answer against the real calculation,
// so the page can never praise an answer that its own numbers contradict.

test('challenge gpu-memory: doubling active requests doubles only the KV cache', () => {
  const one = estimateMemory(memoryExperiment.defaultParameters);
  const two = estimateMemory({ ...memoryExperiment.defaultParameters, activeRequests: 2 });
  assert.equal(two.kvBytes, 2 * one.kvBytes);
  assert.equal(two.weightBytes, one.weightBytes);
});

test('challenge kv-cache: 17 tokens in blocks of 16 take 2 blocks = 32 token slots', () => {
  assert.equal(blocksFor(17, 16) * 16, 32);
});

test('challenge quantization: one outlier makes INT8 error on the small values larger', () => {
  const values = (id: string) => quantizationPresets.find(p => p.id === id)!.values.split(',').map(Number);
  const small = values('weights'), withOutlier = values('outlier');
  const int8 = (v: number[]) => quantize({ values: v, clipThreshold: null }).find(r => r.id === 'int8')!;
  const errorOnFirstSeven = (v: number[]) => Math.max(...int8(v).errors.slice(0, 7).map(e => Math.abs(e ?? 0)));
  assert.deepEqual(small.slice(0, 7), withOutlier.slice(0, 7));
  assert.ok(int8(withOutlier).scale! > int8(small).scale!);
  assert.ok(errorOnFirstSeven(withOutlier) > errorOnFirstSeven(small));
});

test('challenge prefill-decode: doubling bandwidth helps time per output token more than time to first token', () => {
  const base = modelPrefillDecode(prefillExperiment.defaultParameters);
  const fast = modelPrefillDecode({ ...prefillExperiment.defaultParameters, bandwidth: (prefillExperiment.defaultParameters.bandwidth as number) * 2 });
  assert.equal(base.prefill.bottleneck, 'compute');
  assert.equal(base.firstDecodeStep!.bottleneck, 'memory bandwidth');
  const gain = (before: number, after: number) => (before - after) / before;
  assert.ok(gain(base.meanInterTokenSeconds!, fast.meanInterTokenSeconds!) > gain(base.ttftSeconds, fast.ttftSeconds));
});

test('challenge batching: with the default inputs continuous batching has the lowest p95 latency', () => {
  const results = runBatching(batchingExperiment.defaultParameters);
  const p95 = Object.fromEntries(results.map(r => [r.policy, r.latency!.p95]));
  assert.ok(p95.continuous < p95.static && p95.continuous < p95.dynamic, JSON.stringify(p95));
});

test('glossary: every InferenceLab definition is a short, non-empty sentence', () => {
  for (const [key, text] of Object.entries(glossary)) {
    assert.match(key, /^[a-z0-9-]+$/);
    assert.ok(text.length > 20 && text.length < 260, key);
    assert.ok(text.endsWith('.'), key);
  }
});
