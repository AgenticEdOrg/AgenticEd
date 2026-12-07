import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modelPrefillDecode, PrefillInputSchema } from '@agenticed/experiment-core';

// Tiny cache shape so the KV bytes are easy to do by hand: 2 * 1 * 1 * 1 * tokens * 1 = 2 bytes per token.
const tiny = { parameterCount: 1_000_000_000, weightBits: 16, layers: 1, kvHeads: 1, headDim: 1, cacheBytesPerElement: 1,
  promptTokens: 1000, outputTokens: 3, batchSize: 1, peakFlops: 1e12, bandwidth: 1e11, computeEfficiency: 1, bandwidthEfficiency: 1,
  prefillOverheadSeconds: 0, stepOverheadSeconds: 0 };
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(b)), `${a} != ${b}`);

test('prefill-decode: compute-bound prefill worked by hand', () => {
  const r = modelPrefillDecode(tiny);
  // FLOPs = 2 * 1e9 * 1 * 1000 = 2e12 -> 2 s at 1e12 FLOP/s. Bytes = 2e9 weights + 2000 cache -> 0.02000002 s at 1e11 B/s.
  assert.equal(r.prefill.flops, 2e12);
  assert.equal(r.prefill.bytes, 2_000_002_000);
  close(r.prefill.computeSeconds, 2);
  close(r.prefill.memorySeconds, 0.02000002);
  assert.equal(r.prefill.bottleneck, 'compute');
  close(r.ttftSeconds, 2);
  close(r.machineBalance, 10);
});

test('prefill-decode: bandwidth-bound decode steps worked by hand', () => {
  const r = modelPrefillDecode(tiny);
  // Step k reads weights (2e9) + cache of (1000 + k - 1) tokens and writes 1 token: 2e9 + 2 * (1000 + k) bytes.
  assert.equal(r.decode.steps, 2);
  assert.equal(r.firstDecodeStep!.bytes, 2_000_002_002);
  assert.equal(r.lastDecodeStep!.bytes, 2_000_002_004);
  assert.equal(r.firstDecodeStep!.flops, 2e9);
  assert.equal(r.firstDecodeStep!.bottleneck, 'memory bandwidth');
  close(r.decode.boundSeconds, (2_000_002_002 + 2_000_002_004) / 1e11);
  close(r.totalSeconds, 2 + (2_000_002_002 + 2_000_002_004) / 1e11);
  close(r.outputTokensPerSecond, 3 / r.totalSeconds);
});

test('prefill-decode: decode sum matches the closed form over 4,095 steps', () => {
  const r = modelPrefillDecode({ ...tiny, outputTokens: 4096 });
  const n = 4095;
  // Sum over k = 1..n of 2e9 + 2 * (1000 + k) = n * (2e9 + 2000) + n * (n + 1)
  assert.equal(r.decode.bytes, n * (2e9 + 2000) + n * (n + 1));
  close(r.decode.memorySeconds, r.decode.bytes / 1e11);
  close(r.decode.computeSeconds, n * 2e9 / 1e12);
});

test('prefill-decode: one output token means no decode steps', () => {
  const r = modelPrefillDecode({ ...tiny, outputTokens: 1, stepOverheadSeconds: 0.5 });
  assert.equal(r.decode.steps, 0);
  assert.equal(r.firstDecodeStep, null);
  assert.equal(r.meanInterTokenSeconds, null);
  assert.equal(r.totalSeconds, r.ttftSeconds);
});

test('prefill-decode: overheads are added once and kept outside the roofline time', () => {
  const base = modelPrefillDecode(tiny);
  const r = modelPrefillDecode({ ...tiny, prefillOverheadSeconds: 0.5, stepOverheadSeconds: 0.01 });
  close(r.ttftSeconds, base.ttftSeconds + 0.5);
  close(r.decode.overheadSeconds, 0.02);
  close(r.decode.boundSeconds, base.decode.boundSeconds);
  close(r.totalSeconds, base.totalSeconds + 0.52);
});

test('prefill-decode: efficiency, batch and bandwidth each move the right term', () => {
  const base = modelPrefillDecode(tiny);
  close(modelPrefillDecode({ ...tiny, computeEfficiency: 0.5 }).prefill.computeSeconds, base.prefill.computeSeconds * 2);
  const batch = modelPrefillDecode({ ...tiny, batchSize: 4 });
  assert.equal(batch.prefill.flops, base.prefill.flops * 4);
  assert.equal(batch.weightBytes, base.weightBytes);           // weights are read once per pass, shared by the batch
  assert.equal(batch.firstDecodeStep!.bytes, 2e9 + 4 * 2002);
  close(modelPrefillDecode({ ...tiny, bandwidth: 2e11 }).firstDecodeStep!.memorySeconds, base.firstDecodeStep!.memorySeconds / 2);
  assert.equal(modelPrefillDecode({ ...tiny, peakFlops: 1e9 }).firstDecodeStep!.bottleneck, 'compute');
});

test('prefill-decode: rejects zero, negative, out-of-range and unknown inputs', () => {
  for (const change of [{ promptTokens: 0 }, { outputTokens: 0 }, { batchSize: 0 }, { peakFlops: 0 }, { bandwidth: -1 }, { computeEfficiency: 0 },
    { computeEfficiency: 1.5 }, { prefillOverheadSeconds: -1 }, { weightBits: 12 }, { outputTokens: 4097 }, { promptTokens: 1.5 }, { extra: 1 }]) {
    assert.equal(PrefillInputSchema.safeParse({ ...tiny, ...change }).success, false, JSON.stringify(change));
  }
});
