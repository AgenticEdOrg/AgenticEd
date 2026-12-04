import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quantize, roundToFloat, roundHalfEven, parseValueList, QuantizationInputSchema, seededRandom } from '@agenticed/experiment-core';

const fmt = (id: string, values: number[], clipThreshold: number | null = null) => quantize({ values, clipThreshold }).find(r => r.id === id)!;

test('quantization: round half to even', () => {
  assert.deepEqual([0.5, 1.5, 2.5, 3.5, -0.5, -1.5, -2.5, 2.4, 2.6].map(roundHalfEven), [0, 2, 2, 4, 0, -2, -2, 2, 3]);
});

test('quantization: FP32 and FP16 match the JavaScript engine (independent check) on 5,000 values', () => {
  const random = seededRandom(7);
  for (let i = 0; i < 5000; i++) {
    const value = (random() - 0.5) * 10 ** Math.floor(random() * 20 - 10);
    assert.equal(roundToFloat(value, 'fp32').value, Math.fround(value), String(value));
    assert.equal(roundToFloat(value, 'fp16').value, Math.f16round(value), String(value));
  }
  for (const value of [65504, 65519, 65520, 70000, 2 ** -24, 2 ** -25, 3 * 2 ** -26, 1e39, 3.4e38, 1e-46]) {
    assert.equal(roundToFloat(value, 'fp16').value, Math.f16round(value), String(value));
    assert.equal(roundToFloat(value, 'fp32').value, Math.fround(value), String(value));
  }
});

test('quantization: FP32 bit patterns match a Float32Array', () => {
  const view = new DataView(new ArrayBuffer(4));
  for (const value of [1, -2.5, 0.1, 3.4e38, 1e-40, 1e-45]) {
    view.setFloat32(0, value);
    assert.equal(roundToFloat(value, 'fp32').bits, '0x' + view.getUint32(0).toString(16).padStart(8, '0'), String(value));
  }
});

test('quantization: hand-worked FP16 and BF16 bit patterns, ties, limits and underflow', () => {
  const check = (value: number, format: 'fp16' | 'bf16', expected: number, bits: string, status: string) => assert.deepEqual(roundToFloat(value, format), { value: expected, bits, status }, `${format} ${value}`);
  check(1, 'bf16', 1, '0x3f80', 'exact');
  check(3.14159265, 'bf16', 3.140625, '0x4049', 'rounded');
  check(257, 'bf16', 256, '0x4380', 'rounded');   // halfway between 256 and 258: even mantissa wins
  check(259, 'bf16', 260, '0x4382', 'rounded');   // halfway between 258 and 260: even mantissa wins
  check(3.4e38, 'bf16', Infinity, '0x7f80', 'overflow');
  check(-2, 'bf16', -2, '0xc000', 'exact');
  check(65504, 'fp16', 65504, '0x7bff', 'exact');
  check(65520, 'fp16', Infinity, '0x7c00', 'overflow');
  check(1 / 3, 'fp16', 0.333251953125, '0x3555', 'rounded');
  check(1.00048828125, 'fp16', 1, '0x3c00', 'rounded'); // 1 + 2^-11 is a tie: rounds to 1
  check(2 ** -24, 'fp16', 2 ** -24, '0x0001', 'subnormal');
  check(2 ** -25, 'fp16', 0, '0x0000', 'underflow to zero');
  assert.equal(roundToFloat(-0, 'fp16').bits, '0x8000');
});

test('quantization: INT4 hand example with exact scale 1 and a tie', () => {
  const r = fmt('int4', [7, -7, 3.5, 0.4]);
  assert.equal(r.scale, 1);
  assert.deepEqual(r.stored, [7, -7, 4, 0]);
  assert.deepEqual(r.detail, ['code 7', 'code -7', 'code 4', 'code 0']);
  assert.equal(r.maxAbsError, 0.5);
  assert.equal(r.underflowCount, 1);
});

test('quantization: INT8 absmax uses an FP32 scale and never clips', () => {
  const r = fmt('int8', [1, -0.5, 0.25, 0]);
  assert.equal(r.scale, Math.fround(1 / 127));
  assert.deepEqual(r.detail, ['code 127', 'code -64', 'code 32', 'code 0']);
  assert.equal(r.clippedCount, 0);
  assert.ok(r.maxAbsError! <= r.scale! / 2 + 1e-12);
});

test('quantization: clip threshold clips large values to the largest code', () => {
  const r = fmt('int8', [10, 1], 5);
  assert.equal(r.clippedCount, 1);
  assert.equal(r.detail[0], 'code 127 (clipped)');
  assert.equal(r.stored[0], 127 * Math.fround(5 / 127));
});

test('quantization: constant, all-zero and FP32-underflowing scales are explicit', () => {
  const constant = fmt('int8', [3, 3, 3]);
  assert.deepEqual(constant.detail, ['code 127', 'code 127', 'code 127']);
  assert.ok(constant.maxAbsError! < 1e-6);
  const zeros = fmt('int4', [0, 0]);
  assert.equal(zeros.scale, 1);
  assert.equal(zeros.maxAbsError, 0);
  assert.match(zeros.note, /Every value is zero/);
  const tiny = fmt('int8', [1e-45, 0]);
  assert.equal(tiny.scale, 0);
  assert.match(tiny.note, /too small for FP32/);
});

test('quantization: bytes and metadata are counted separately', () => {
  const r = quantize({ values: [1, 2, 3, 4, 5], clipThreshold: null });
  assert.deepEqual(r.map(x => [x.id, x.payloadBytes, x.metadataBytes, x.totalBytes]), [['fp32', 20, 0, 20], ['fp16', 10, 0, 10], ['bf16', 10, 0, 10], ['int8', 5, 4, 9], ['int4', 3, 4, 7]]);
});

test('quantization: overflow is reported, not hidden as a number', () => {
  const r = fmt('fp16', [70000, 1]);
  assert.equal(r.overflowCount, 1);
  assert.equal(r.stored[0], null);
  assert.equal(r.maxAbsError, null);
});

test('quantization: parsing and validation reject bad input', () => {
  assert.deepEqual(parseValueList('1, -2.5  3e-4;4'), [1, -2.5, 3e-4, 4]);
  for (const text of ['', '1, two', 'NaN', '1,,Infinity']) assert.equal(parseValueList(text), null, text);
  for (const input of [{ values: [], clipThreshold: null }, { values: Array(33).fill(1), clipThreshold: null }, { values: [1e40], clipThreshold: null },
    { values: [1], clipThreshold: 0 }, { values: [1], clipThreshold: -1 }, { values: [1] }, { values: [1], clipThreshold: null, extra: 1 }]) {
    assert.equal(QuantizationInputSchema.safeParse(input).success, false, JSON.stringify(input));
  }
});
