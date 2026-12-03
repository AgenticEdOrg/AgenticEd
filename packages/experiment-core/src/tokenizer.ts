import { z } from 'zod';
import { Tiktoken } from 'js-tiktoken/lite';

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

/** A loaded tokenizer. Construction parses the whole vocabulary, so do it once (in a worker in the browser). */
export function createTokenizer(id: TokenizerId, rawRanks: unknown) {
  const ranks = TokenizerRanksSchema.parse(rawRanks);
  const encoder = new Tiktoken(ranks);
  // Independent rank -> bytes table, parsed from the same documented format, used to show each token's bytes.
  const bytesById = new Map<number, Uint8Array>();
  for (const line of ranks.bpe_ranks.split('\n')) {
    if (!line) continue;
    const [, offsetText, ...tokens] = line.split(' ');
    const offset = Number.parseInt(offsetText, 10);
    tokens.forEach((token, i) => bytesById.set(offset + i, decodeBase64(token)));
  }
  const strictDecoder = new TextDecoder('utf-8', { fatal: true });
  return {
    id,
    vocabularySize: bytesById.size + Object.keys(ranks.special_tokens).length,
    specialTokens: Object.keys(ranks.special_tokens),
    encode(input: unknown): TokenizationResult {
      const { text } = TokenizerInputSchema.parse(input);
      const ids = encoder.encode(text, [], []);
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
