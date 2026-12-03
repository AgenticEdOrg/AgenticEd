import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import gpt2Ranks from 'js-tiktoken/ranks/gpt2';
import o200kRanks from 'js-tiktoken/ranks/o200k_base';
import { analyzeText, createTokenizer, TokenizationResultSchema, TokenizerInputSchema, TOKENIZER_LIMITS } from '@agenticed/experiment-core';
import { tokenizerExperiment } from '@agenticed/experiment-registry';

// Reference IDs were produced by OpenAI's Python tiktoken (a separate implementation), see the fixture header.
const reference = JSON.parse(readFileSync(new URL('../fixtures/tokenizer-reference.json', import.meta.url), 'utf8')) as {
  generator: string; encodings: Record<'gpt2' | 'o200k_base', { text: string; ids: number[] }[]> };
const tokenizers = { gpt2: createTokenizer('gpt2', gpt2Ranks), o200k_base: createTokenizer('o200k_base', o200kRanks) };
const utf8 = (text: string) => [...new TextEncoder().encode(text)];

test('token IDs match the Python tiktoken reference for every fixture, in both tokenizers', () => {
  assert.match(reference.generator, /tiktoken \(Python\)/);
  for (const id of ['gpt2', 'o200k_base'] as const) {
    assert.ok(reference.encodings[id].length >= 15);
    for (const { text, ids } of reference.encodings[id]) assert.deepEqual(tokenizers[id].encode({ text }).ids, ids, `${id}: ${JSON.stringify(text)}`);
  }
});

test('token bytes cover the UTF-8 text exactly, in order, for Unicode and code examples', () => {
  for (const id of ['gpt2', 'o200k_base'] as const) {
    for (const { text } of reference.encodings[id]) {
      const result = tokenizers[id].encode({ text });
      assert.deepEqual(result.pieces.flatMap(piece => piece.bytes), utf8(text));
      TokenizationResultSchema.parse(result);
    }
  }
});

test('empty text gives zero tokens and zero counts', () => {
  const result = tokenizers.o200k_base.encode({ text: '' });
  assert.deepEqual(result.ids, []);
  assert.deepEqual(result.statistics, { codePoints: 0, graphemes: 0, utf16Units: 0, utf8Bytes: 0 });
});

test('emoji that split mid-character are flagged as partial bytes instead of garbled text', () => {
  const result = tokenizers.gpt2.encode({ text: '😀👍🏽' });
  assert.ok(result.pieces.some(piece => piece.text === null), 'expected at least one partial-character token');
  for (const piece of result.pieces) if (piece.text !== null) assert.ok(!piece.text.includes('�'));
});

test('combining characters and grapheme counts are reported separately from code points', () => {
  assert.deepEqual(analyzeText({ text: 'naïve' }), { codePoints: 6, graphemes: 5, utf16Units: 6, utf8Bytes: 7 });
  assert.deepEqual(analyzeText({ text: 'naïve' }), { codePoints: 5, graphemes: 5, utf16Units: 5, utf8Bytes: 6 });
  assert.deepEqual(analyzeText({ text: '👍🏽' }), { codePoints: 2, graphemes: 1, utf16Units: 4, utf8Bytes: 8 });
});

test('typed special-token text is encoded as ordinary text, never as the special token', () => {
  const result = tokenizers.gpt2.encode({ text: '<|endoftext|>' });
  assert.ok(!result.ids.includes(50256));
  assert.ok(result.ids.length > 1);
  assert.ok(tokenizers.gpt2.specialTokens.includes('<|endoftext|>'));
});

test('long-input limit is enforced and non-string input is rejected', () => {
  assert.equal(TokenizerInputSchema.safeParse({ text: 'a'.repeat(TOKENIZER_LIMITS.maxCharacters) }).success, true);
  for (const input of [{ text: 'a'.repeat(TOKENIZER_LIMITS.maxCharacters + 1) }, { text: 5 }, {}, null, { text: 'a', extra: true }]) {
    assert.equal(TokenizerInputSchema.safeParse(input).success, false);
    assert.throws(() => tokenizers.gpt2.encode(input));
  }
  const longest = tokenizers.o200k_base.encode({ text: 'The quick brown fox. '.repeat(95) });
  assert.ok(longest.ids.length > 0);
});

test('vocabulary sizes and malformed vocabulary files are handled explicitly', () => {
  assert.equal(tokenizers.gpt2.vocabularySize, 50257);
  assert.ok(tokenizers.o200k_base.vocabularySize > 199000);
  assert.throws(() => createTokenizer('gpt2', { pat_str: '', special_tokens: {}, bpe_ranks: '' }));
  assert.throws(() => createTokenizer('gpt2', null));
});

test('result schema rejects gaps, overlaps and mismatched IDs', () => {
  const result = tokenizers.gpt2.encode({ text: 'Hello, world!' });
  assert.equal(TokenizationResultSchema.safeParse({ ...result, ids: [...result.ids].reverse() }).success, false);
  assert.equal(TokenizationResultSchema.safeParse({ ...result, pieces: result.pieces.slice(1) , ids: result.ids.slice(1) }).success, false);
});

test('registry entry describes the tokenizer experiment', () => {
  assert.equal(tokenizerExperiment.route, '/studio/conceptlab/tokenizers/');
  assert.equal(tokenizerExperiment.visualizationType, 'token-chips');
  assert.ok(tokenizerExperiment.references.some(reference => reference.url === 'https://github.com/openai/tiktoken'));
});

test('fast merge gives the same IDs as js-tiktoken’s reference encoder on 400 seeded random strings', async () => {
  const { Tiktoken } = await import('js-tiktoken/lite');
  const references = { gpt2: new Tiktoken(gpt2Ranks), o200k_base: new Tiktoken(o200kRanks) };
  const alphabet = ['a', 'b', 'e', 'th', ' ', '  ', '\n', '1', '23', '.', ',', "'s", 'É', 'ß', 'ж', '世', 'こ', '😀', '🏽', '́', 'ing', 'tion', '<|', '|>', '\t', '-', '日本'];
  let seed = 12345;
  const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let run = 0; run < 200; run += 1) {
    const text = Array.from({ length: 1 + Math.floor(random() * 60) }, () => alphabet[Math.floor(random() * alphabet.length)]).join('');
    for (const id of ['gpt2', 'o200k_base'] as const) assert.deepEqual(tokenizers[id].encode({ text }).ids, references[id].encode(text, [], []), `${id}: ${JSON.stringify(text)}`);
  }
});
