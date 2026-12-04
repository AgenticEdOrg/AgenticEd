import { z } from 'zod';

/**
 * Real byte-pair-encoding tokenizers (OpenAI tiktoken encodings, loaded through js-tiktoken).
 * Typed text is always encoded as ordinary text: a string such as "<|endoftext|>" is split
 * like any other text and never becomes a special token.
 */

export const TOKENIZER_LIMITS = { maxCharacters: 2000 } as const;
export const TokenizerInputSchema = z.strictObject({ text: z.string().max(TOKENIZER_LIMITS.maxCharacters) });
export type TokenizerInput = z.infer<typeof TokenizerInputSchema>;

/** Shape of a js-tiktoken rank file (the same data as OpenAI's .tiktoken files, compressed). */
export const TokenizerRanksSchema = z.object({
  pat_str: z.string().min(1),
  special_tokens: z.record(z.string(), z.number().int().nonnegative()),
  bpe_ranks: z.string().min(1)
});
export type TokenizerRanks = z.infer<typeof TokenizerRanksSchema>;

export const TOKENIZER_ARTIFACTS = {
  gpt2: { id: 'gpt2', name: 'GPT-2', encoding: 'gpt2', usedBy: 'GPT-2 and the original GPT-3 models',
    source: 'js-tiktoken 1.0.21, ranks/gpt2 (OpenAI tiktoken "gpt2" encoding)', license: 'MIT (js-tiktoken and OpenAI tiktoken)' },
  o200k_base: { id: 'o200k_base', name: 'o200k_base', encoding: 'o200k_base', usedBy: 'GPT-4o and later OpenAI models, per tiktoken’s model table',
    source: 'js-tiktoken 1.0.21, ranks/o200k_base (OpenAI tiktoken "o200k_base" encoding)', license: 'MIT (js-tiktoken and OpenAI tiktoken)' }
} as const;
export type TokenizerId = keyof typeof TOKENIZER_ARTIFACTS;

export const TextStatisticsSchema = z.strictObject({
  codePoints: z.number().int().nonnegative(),
  graphemes: z.number().int().nonnegative(),
  utf16Units: z.number().int().nonnegative(),
  utf8Bytes: z.number().int().nonnegative()
});
export type TextStatistics = z.infer<typeof TextStatisticsSchema>;

/** Character counts that do not depend on any tokenizer. */
export function analyzeText(input: unknown): TextStatistics {
  const { text } = TokenizerInputSchema.parse(input);
  const graphemes = typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length : [...text].length;
  return TextStatisticsSchema.parse({ codePoints: [...text].length, graphemes, utf16Units: text.length, utf8Bytes: new TextEncoder().encode(text).length });
}

export const TokenPieceSchema = z.strictObject({
  id: z.number().int().nonnegative(),
  bytes: z.array(z.number().int().min(0).max(255)).min(1),
  /** Decoded text, or null when the bytes are only part of a character (for example half of an emoji). */
  text: z.string().nullable(),
  byteStart: z.number().int().nonnegative(),
  byteEnd: z.number().int().positive()
});
export type TokenPiece = z.infer<typeof TokenPieceSchema>;

export const TokenizationResultSchema = z.strictObject({
  tokenizer: z.enum(['gpt2', 'o200k_base']),
  ids: z.array(z.number().int().nonnegative()),
  pieces: z.array(TokenPieceSchema),
  statistics: TextStatisticsSchema
}).superRefine((result, context) => {
  if (result.ids.length !== result.pieces.length || result.pieces.some((piece, i) => piece.id !== result.ids[i])) {
    context.addIssue({ code: 'custom', message: 'Token IDs and pieces disagree' });
  }
  let offset = 0;
  for (const piece of result.pieces) {
    if (piece.byteStart !== offset || piece.byteEnd !== offset + piece.bytes.length) context.addIssue({ code: 'custom', message: 'Token byte ranges must be contiguous' });
    offset = piece.byteEnd;
  }
  if (offset !== result.statistics.utf8Bytes) context.addIssue({ code: 'custom', message: 'Tokens must cover every byte of the text exactly once' });
});
export type TokenizationResult = z.infer<typeof TokenizationResultSchema>;

function decodeBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

const latin1 = (bytes: Uint8Array, start: number, end: number) => {
  let key = '';
  for (let i = start; i < end; i += 1) key += String.fromCharCode(bytes[i]);
  return key;
};

/**
 * Byte-pair encoding of one pre-tokenized piece, with the same rule as tiktoken: repeatedly merge the
 * adjacent pair whose merged bytes have the lowest rank, leftmost first. A binary heap with lazy
 * invalidation makes this O(n log n), so long pieces without spaces (such as Japanese text) stay fast.
 */
function bytePairEncode(piece: Uint8Array, ranks: Map<string, number>): number[] {
  const n = piece.length;
  const whole = ranks.get(latin1(piece, 0, n));
  if (whole !== undefined) return [whole];
  const next = Array.from({ length: n }, (_, i) => i + 1);
  const prev = Array.from({ length: n }, (_, i) => i - 1);
  const alive = new Uint8Array(n).fill(1);
  const heap: [number, number, number, number][] = []; // [rank, left start, right start, right end]
  const less = (a: [number, number, number, number], b: [number, number, number, number]) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  const push = (item: [number, number, number, number]) => {
    heap.push(item);
    for (let i = heap.length - 1; i > 0;) { const parent = (i - 1) >> 1; if (!less(heap[i], heap[parent])) break; [heap[i], heap[parent]] = [heap[parent], heap[i]]; i = parent; }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < heap.length && less(heap[l], heap[m])) m = l;
        if (r < heap.length && less(heap[r], heap[m])) m = r;
        if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m;
      }
    }
    return top;
  };
  const consider = (left: number) => {
    if (left < 0 || next[left] >= n) return;
    const right = next[left], rightEnd = next[right] ?? n;
    const rank = ranks.get(latin1(piece, left, rightEnd));
    if (rank !== undefined) push([rank, left, right, rightEnd]);
  };
  for (let i = 0; i < n - 1; i += 1) consider(i);
  while (heap.length) {
    const [, left, right, rightEnd] = pop();
    // Skip stale entries: either part was merged away or grew since this pair was queued.
    if (!alive[left] || !alive[right] || next[left] !== right || (next[right] ?? n) !== rightEnd) continue;
    alive[right] = 0;
    next[left] = next[right];
    if (next[right] < n) prev[next[right]] = left;
    consider(prev[left]);
    consider(left);
  }
  const ids: number[] = [];
  for (let i = 0; i < n; i = next[i]) {
    const rank = ranks.get(latin1(piece, i, next[i]));
    if (rank === undefined) throw new Error('A byte sequence is missing from the vocabulary');
    ids.push(rank);
  }
  return ids;
}

/** A loaded tokenizer. Construction parses the whole vocabulary, so do it once (in a worker in the browser). */
export function createTokenizer(id: TokenizerId, rawRanks: unknown) {
  const ranks = TokenizerRanksSchema.parse(rawRanks);
  // Vocabulary tables parsed from the rank file: rank -> bytes (to show each token) and bytes -> rank (to encode).
  const bytesById = new Map<number, Uint8Array>();
  const rankByBytes = new Map<string, number>();
  for (const line of ranks.bpe_ranks.split('\n')) {
    if (!line) continue;
    const [, offsetText, ...tokens] = line.split(' ');
    const offset = Number.parseInt(offsetText, 10);
    tokens.forEach((token, i) => { const bytes = decodeBase64(token); bytesById.set(offset + i, bytes); rankByBytes.set(latin1(bytes, 0, bytes.length), offset + i); });
  }
  const pattern = new RegExp(ranks.pat_str, 'gu');
  const utf8 = new TextEncoder();
  // Typed text never produces special tokens, so the whole text is pre-tokenized with the pattern.
  const encodeText = (text: string) => {
    const ids: number[] = [];
    for (const match of text.matchAll(pattern)) ids.push(...bytePairEncode(utf8.encode(match[0]), rankByBytes));
    return ids;
  };
  const strictDecoder = new TextDecoder('utf-8', { fatal: true });
  return {
    id,
    vocabularySize: bytesById.size + Object.keys(ranks.special_tokens).length,
    specialTokens: Object.keys(ranks.special_tokens),
    encode(input: unknown): TokenizationResult {
      const { text } = TokenizerInputSchema.parse(input);
      const ids = encodeText(text);
      let byteStart = 0;
      const pieces = ids.map(tokenId => {
        const bytes = bytesById.get(tokenId);
        if (!bytes) throw new Error(`Token ${tokenId} has no byte sequence in the ${id} vocabulary`);
        let decoded: string | null;
        try { decoded = strictDecoder.decode(bytes); } catch { decoded = null; }
        const piece = { id: tokenId, bytes: [...bytes], text: decoded, byteStart, byteEnd: byteStart + bytes.length };
        byteStart = piece.byteEnd;
        return piece;
      });
      return TokenizationResultSchema.parse({ tokenizer: id, ids, pieces, statistics: analyzeText({ text }) });
    }
  };
}
export type LoadedTokenizer = ReturnType<typeof createTokenizer>;
