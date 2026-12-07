import { z } from 'zod';

/** Round to the nearest whole number; an exact half goes to the even neighbour (2.5 -> 2, 3.5 -> 4). */
export function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction > 0.5) return floor + 1;
  if (fraction < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

export const floatFormats = {
  fp32: { name: 'FP32', exponentBits: 8, mantissaBits: 23 },
  fp16: { name: 'FP16', exponentBits: 5, mantissaBits: 10 },
  bf16: { name: 'BF16', exponentBits: 8, mantissaBits: 7 }
} as const;
export type FloatFormat = keyof typeof floatFormats;
export type FloatStatus = 'exact' | 'rounded' | 'subnormal' | 'underflow to zero' | 'overflow';

/** Exponent of a finite, nonzero double: the e in 1.xxx * 2^e (read from its bits, so it is exact). */
function exponentOf(value: number): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  return ((view.getUint16(0) >> 4) & 0x7ff) - 1023;
}

/**
 * Round a 64-bit number into a smaller binary floating-point format with one rounding step,
 * nearest with ties to even, the IEEE 754 default. Too-large values overflow to infinity.
 */
export function roundToFloat(value: number, format: FloatFormat): { value: number; bits: string; status: FloatStatus } {
  const { exponentBits: e, mantissaBits: m } = floatFormats[format];
  const bias = 2 ** (e - 1) - 1;
  const minExponent = 1 - bias;
  const sign = value < 0 || Object.is(value, -0) ? 1 : 0;
  const magnitude = Math.abs(value);
  const hexDigits = (1 + e + m) / 4;
  const encode = (biased: number, mantissa: number) => '0x' + ((sign * 2 ** (e + m)) + biased * 2 ** m + mantissa).toString(16).padStart(hexDigits, '0');
  if (magnitude === 0) return { value: sign ? -0 : 0, bits: encode(0, 0), status: 'exact' };
  // Spacing between neighbouring representable numbers at this size.
  const step = 2 ** (Math.max(exponentOf(magnitude), minExponent) - m);
  const rounded = roundHalfEven(magnitude / step) * step;
  const largest = (2 - 2 ** -m) * 2 ** bias;
  if (rounded > largest) return { value: sign ? -Infinity : Infinity, bits: encode(2 ** e - 1, 0), status: 'overflow' };
  const signed = sign ? -rounded : rounded;
  if (rounded === 0) return { value: signed, bits: encode(0, 0), status: 'underflow to zero' };
  if (rounded < 2 ** minExponent) return { value: signed, bits: encode(0, rounded / 2 ** (minExponent - m)), status: 'subnormal' };
  const exponent = exponentOf(rounded);
  return { value: signed, bits: encode(exponent + bias, (rounded / 2 ** exponent - 1) * 2 ** m), status: rounded === magnitude ? 'exact' : 'rounded' };
}

export const quantizationLimits = { maxValues: 32, maxMagnitude: 1e39 } as const;
const Value = z.number().min(-quantizationLimits.maxMagnitude).max(quantizationLimits.maxMagnitude);
export const QuantizationInputSchema = z.strictObject({
  values: z.array(Value).min(1).max(quantizationLimits.maxValues),
  /** Clip range for INT formats; null means use the largest absolute value (absmax). */
  clipThreshold: z.number().gt(0).max(quantizationLimits.maxMagnitude).nullable()
});
export type QuantizationInput = z.infer<typeof QuantizationInputSchema>;

export type FormatResult = {
  id: 'fp32' | 'fp16' | 'bf16' | 'int8' | 'int4'; name: string; bitsPerValue: number;
  payloadBytes: number; metadataBytes: number; totalBytes: number;
  stored: readonly (number | null)[]; detail: readonly string[]; errors: readonly (number | null)[];
  maxAbsError: number | null; meanAbsError: number | null; rmse: number | null;
  overflowCount: number; underflowCount: number; clippedCount: number;
  scale: number | null; note: string;
};

function summarize(values: readonly number[], stored: readonly (number | null)[]) {
  const errors = stored.map((s, i) => s === null || !Number.isFinite(s) ? null : Math.abs(values[i] - s));
  const finite = errors.filter((x): x is number => x !== null);
  const complete = finite.length === errors.length;
  return {
    errors,
    maxAbsError: complete ? Math.max(...finite) : null,
    meanAbsError: complete ? finite.reduce((a, b) => a + b, 0) / finite.length : null,
    rmse: complete ? Math.sqrt(finite.reduce((a, b) => a + b * b, 0) / finite.length) : null
  };
}

function floatResult(values: readonly number[], id: FloatFormat): FormatResult {
  const rounded = values.map(v => roundToFloat(v, id));
  const bitsPerValue = 1 + floatFormats[id].exponentBits + floatFormats[id].mantissaBits;
  const stored = rounded.map(r => Number.isFinite(r.value) ? r.value : null);
  const payloadBytes = values.length * bitsPerValue / 8;
  return { id, name: floatFormats[id].name, bitsPerValue, payloadBytes, metadataBytes: 0, totalBytes: payloadBytes,
    stored, detail: rounded.map(r => `${r.bits} ${r.status}`), ...summarize(values, stored),
    overflowCount: rounded.filter(r => r.status === 'overflow').length,
    underflowCount: rounded.filter((r, i) => r.status === 'underflow to zero' && values[i] !== 0).length,
    clippedCount: 0, scale: null, note: 'No scale needed.' };
}

/**
 * Symmetric per-tensor integer quantization. INT8 codes are -127..127 and INT4 codes are -7..7,
 * so zero is exact and both sides have the same range. scale = range / largest code, stored as FP32.
 */
function intResult(values: readonly number[], bits: 8 | 4, clipThreshold: number | null): FormatResult {
  const largestCode = 2 ** (bits - 1) - 1;
  const range = clipThreshold ?? Math.max(...values.map(Math.abs));
  const id = bits === 8 ? 'int8' : 'int4';
  const payloadBytes = Math.ceil(values.length * bits / 8);
  const base = { id, name: `INT${bits}`, bitsPerValue: bits, payloadBytes, metadataBytes: 4, totalBytes: payloadBytes + 4, overflowCount: 0 } as const;
  if (range === 0) {
    const stored = values.map(() => 0);
    return { ...base, stored, detail: values.map(() => 'code 0'), ...summarize(values, stored), underflowCount: 0, clippedCount: 0, scale: 1,
      note: 'Every value is zero, so there is no range to divide. Scale is set to 1 and every code is 0.' };
  }
  const scale = Math.fround(range / largestCode);
  if (scale === 0) {
    const stored = values.map(() => 0);
    return { ...base, stored, detail: values.map(() => 'code 0'), ...summarize(values, stored), underflowCount: values.filter(v => v !== 0).length, clippedCount: 0, scale,
      note: 'The scale is too small for FP32 and becomes 0, so every value is stored as 0.' };
  }
  const codes = values.map(v => roundHalfEven(v / scale));
  const clipped = codes.map(code => Math.abs(code) > largestCode);
  const finalCodes = codes.map(code => Math.max(-largestCode, Math.min(largestCode, code)));
  const stored = finalCodes.map(code => code * scale);
  return { ...base, stored, detail: finalCodes.map((code, i) => `code ${code}${clipped[i] ? ' (clipped)' : ''}`), ...summarize(values, stored),
    underflowCount: finalCodes.filter((code, i) => code === 0 && values[i] !== 0).length,
    clippedCount: clipped.filter(Boolean).length, scale,
    note: clipThreshold === null ? 'Range = largest absolute value (absmax), so nothing is clipped.' : `Range = your clip threshold ${clipThreshold}. Larger values are clipped.` };
}

/** Numerical rounding error only. It says nothing about how well a model would perform. */
export function quantize(input: unknown): FormatResult[] {
  const { values, clipThreshold } = QuantizationInputSchema.parse(input);
  return [floatResult(values, 'fp32'), floatResult(values, 'fp16'), floatResult(values, 'bf16'), intResult(values, 8, clipThreshold), intResult(values, 4, clipThreshold)];
}

/** Turn text such as "1, -2.5 3e-4" into numbers; returns null when any piece is not a number. */
export function parseValueList(text: string): number[] | null {
  const pieces = text.split(/[\s,;]+/).filter(Boolean);
  const numbers = pieces.map(Number);
  return pieces.length && numbers.every(Number.isFinite) ? numbers : null;
}

const maybe = z.number().nullable();
/** Result contract: one entry per format, with bytes that add up. */
export const QuantizationResultSchema = z.array(z.object({
  id: z.enum(['fp32', 'fp16', 'bf16', 'int8', 'int4']), name: z.string(), bitsPerValue: z.number().int().positive(),
  payloadBytes: z.number().min(0), metadataBytes: z.number().min(0), totalBytes: z.number().min(0),
  stored: z.array(maybe), detail: z.array(z.string()), errors: z.array(maybe),
  maxAbsError: maybe, meanAbsError: maybe, rmse: maybe,
  overflowCount: z.number().int().min(0), underflowCount: z.number().int().min(0), clippedCount: z.number().int().min(0),
  scale: maybe, note: z.string()
}).refine(format => format.totalBytes === format.payloadBytes + format.metadataBytes, 'Total bytes must equal value bytes plus scale bytes.')).length(5);
