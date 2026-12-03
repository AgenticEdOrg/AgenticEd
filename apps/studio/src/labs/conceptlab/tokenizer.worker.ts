/// <reference lib="webworker" />
import { createTokenizer } from '@agenticed/experiment-core';
import type { LoadedTokenizer, TokenizerId } from '@agenticed/experiment-core';

// Loads a tokenizer vocabulary once, checks its SHA-256 against the value pinned at build time,
// then tokenizes text off the main thread. Messages carry only the text being tokenized.
type Asset = { url: string; sha256: string; bytes: number };
type Request = { requestId: number; tokenizer: TokenizerId; asset: Asset; text: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;
const loaded = new Map<TokenizerId, Promise<LoadedTokenizer>>();

async function download(requestId: number, tokenizer: TokenizerId, asset: Asset) {
  let response: Response;
  try { response = await fetch(asset.url, { cache: 'force-cache' }); }
  catch { throw new Error(`The ${tokenizer} vocabulary could not be downloaded. Check your connection and try again.`); }
  if (!response.ok || !response.body) throw new Error(`The ${tokenizer} vocabulary could not be downloaded (HTTP ${response.status}).`);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    scope.postMessage({ type: 'progress', requestId, tokenizer, received, total: asset.bytes });
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(value => value.toString(16).padStart(2, '0')).join('');
  if (digest !== asset.sha256) throw new Error(`The ${tokenizer} vocabulary failed its integrity check, so it was not used.`);
  return createTokenizer(tokenizer, JSON.parse(new TextDecoder().decode(bytes)));
}

scope.onmessage = async (event: MessageEvent<Request>) => {
  const { requestId, tokenizer, asset, text } = event.data;
  try {
    if (!loaded.has(tokenizer)) {
      const pending = download(requestId, tokenizer, asset);
      loaded.set(tokenizer, pending);
      pending.catch(() => loaded.delete(tokenizer));
    }
    const encoder = await loaded.get(tokenizer)!;
    scope.postMessage({ type: 'result', requestId, tokenizer, vocabularySize: encoder.vocabularySize, result: encoder.encode({ text }) });
  } catch (error) {
    scope.postMessage({ type: 'error', requestId, tokenizer, message: error instanceof Error ? error.message : 'Tokenization failed.' });
  }
};
