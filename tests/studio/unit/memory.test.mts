import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateMemory, kvBytes, weightBytes, toGB, toGiB, attentionType, MemoryInputSchema } from '@agenticed/experiment-core';
import { memoryExperiment, modelPresets } from '@agenticed/experiment-registry';

const base = memoryExperiment.defaultParameters;
test('memory: required reference 32 x 8 x 128 x 4096 x 2 bytes is 536,870,912 bytes = 512 MiB', () => {
  assert.equal(kvBytes({ layers: 32, kvHeads: 8, headDim: 128, cachedTokens: 4096, bytesPerElement: 2 }), 536_870_912);
  const result = estimateMemory(base);
  assert.equal(result.kvBytes, 536_870_912);
  assert.equal(result.kvBytes / 2 ** 20, 512);
  assert.equal(result.weightBytes, 16_000_000_000);
  assert.equal(result.totalBytes, 16_536_870_912);
});
test('memory: GB and GiB are different units for the same bytes', () => {
  assert.equal(toGB(1_000_000_000), 1);
  assert.equal(toGiB(1_073_741_824), 1);
  assert.equal(toGB(1_073_741_824), 1.073741824);
});
test('memory: weight bytes scale with bits, including half a byte per INT4 weight', () => {
  assert.deepEqual([32, 16, 8, 4].map(bits => weightBytes(10, bits)), [40, 20, 10, 5]);
});
test('memory: zero requests or tokens need no cache; overhead stays separate', () => {
  for (const change of [{ activeRequests: 0 }, { cachedTokensPerRequest: 0 }]) assert.equal(estimateMemory({ ...base, ...change }).kvBytes, 0);
  const result = estimateMemory({ ...base, quantizationMetadataBytes: 7, runtimeOverheadBytes: 11 });
  assert.equal(result.totalBytes, 16_536_870_930);
  assert.equal(result.weightBytes, 16_000_000_000);
});
test('memory: cache grows linearly with requests and KV heads, and MQA is smallest', () => {
  const one = 536_870_912;
  assert.equal(estimateMemory({ ...base, activeRequests: 3 }).kvBytes, one * 3);
  assert.equal(estimateMemory({ ...base, kvHeads: 32 }).kvBytes, one * 4);
  assert.equal(estimateMemory({ ...base, kvHeads: 1 }).kvBytes, one / 8);
  assert.deepEqual([attentionType(32, 32), attentionType(32, 8), attentionType(32, 1), attentionType(1, 1)], ['MHA', 'GQA', 'MQA', 'MHA']);
});
test('memory: budget share is optional and is only a ratio', () => {
  assert.equal(estimateMemory(base).budgetShare, null);
  assert.equal(estimateMemory({ ...base, budgetBytes: 16_536_870_912 }).budgetShare, 1);
});
test('memory: rejects zero, negative, fractional, text, unknown, misshapen and uncountably large inputs', () => {
  for (const change of [{ layers: 0 }, { layers: -1 }, { layers: 1.5 }, { layers: '32' }, { layers: NaN }, { parameterCount: 0 }, { parameterCount: Infinity },
    { weightBits: 7 }, { cacheBytesPerElement: 3 }, { kvHeads: 5 }, { kvHeads: 64 }, { activeRequests: -1 }, { extra: 1 },
    { layers: 1000, attentionHeads: 1024, kvHeads: 1024, headDim: 4096, activeRequests: 100_000, cachedTokensPerRequest: 10_000_000 }]) {
    assert.equal(MemoryInputSchema.safeParse({ ...base, ...change }).success, false, JSON.stringify(change));
    assert.throws(() => estimateMemory({ ...base, ...change }));
  }
});
test('memory: presets are valid shapes, and every named model cites dated HTTPS sources', () => {
  for (const preset of modelPresets) {
    estimateMemory({ ...base, ...preset.shape });
    assert.match(preset.accessed, /^\d{4}-\d{2}-\d{2}$/);
    if (preset.id !== 'example') {
      assert.equal(preset.urls.length, 2);
      assert.ok(preset.urls.every(url => url.startsWith('https://huggingface.co/')));
    }
  }
  // Hand check from the published Qwen2.5-7B config: 2 * 28 * 4 * 128 * 2 = 57,344 bytes per token.
  assert.equal(estimateMemory({ ...base, ...modelPresets[1].shape }).kvBytesPerToken, 57_344);
});
