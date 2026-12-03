import { useEffect, useRef, useState } from 'react';
import { analyzeText, TOKENIZER_ARTIFACTS, TOKENIZER_LIMITS, TokenizerInputSchema } from '@agenticed/experiment-core';
import type { TokenizationResult, TokenizerId, TokenPiece } from '@agenticed/experiment-core';
import { tokenizerExperiment } from '@agenticed/experiment-registry';
import { DataTable, EvidenceBadge, ReferencePanel } from '@agenticed/visualization';
import { ScenarioPanel } from '../../shell/ScenarioPanel';

type Status = { state: 'loading'; received: number; total: number } | { state: 'ready'; result: TokenizationResult; vocabularySize: number; text: string }
  | { state: 'error'; message: string } | { state: 'cancelled' };
const tokenizerIds: TokenizerId[] = ['gpt2', 'o200k_base'];
const defaultText = (tokenizerExperiment.defaultParameters as { text: string }).text;
const examples = [
  ['Accents', 'naïve café'], ['Combining mark', 'naïve'], ['Emoji', '😀👍🏽'], ['Japanese', 'こんにちは世界'],
  ['Cyrillic', 'Привет, мир'], ['Arabic', 'مرحبا بالعالم'], ['Numbers', '12345 + 67890 = 80235'],
  ['Code', 'def add(a, b):\n    return a + b'], ['Special-token text', '<|endoftext|> is typed text here']
] as const;
const initialStatus = (): Record<TokenizerId, Status> => ({ gpt2: { state: 'loading', received: 0, total: __TOKENIZER_ASSETS__.gpt2.bytes },
  o200k_base: { state: 'loading', received: 0, total: __TOKENIZER_ASSETS__.o200k_base.bytes } });

const visible = (text: string) => text.replace(/ /g, '␣').replace(/\n/g, '⏎').replace(/\t/g, '⇥').replace(/\r/g, '␍');
const hex = (bytes: number[]) => bytes.map(value => value.toString(16).toUpperCase().padStart(2, '0')).join(' ');
const pieceLabel = (piece: TokenPiece) => piece.text === null ? `‹${hex(piece.bytes)}›` : visible(piece.text);
const megabytes = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`;

function TokenChips({ id, result, showIds }: { id: TokenizerId; result: TokenizationResult; showIds: boolean }) {
  if (!result.pieces.length) return <p className="muted" data-testid={`${id}-empty`}>No text, so no tokens.</p>;
  return <ol className="token-chips" aria-label={`${TOKENIZER_ARTIFACTS[id].name} tokens`}>{result.pieces.map((piece, i) =>
    <li key={i} className={`token-chip tone-${i % 4}${piece.text === null ? ' partial' : ''}`} data-testid={`${id}-token-${i}`}
      title={`ID ${piece.id} · bytes ${hex(piece.bytes)}`}>
      <span className="chip-text">{pieceLabel(piece)}</span>{showIds && <span className="chip-id">{piece.id}</span>}
      {piece.text === null && <span className="sr-only">part of a character, bytes {hex(piece.bytes)}</span>}
    </li>)}</ol>;
}

export function TokenizerExperiment() {
  const [text, setText] = useState(defaultText);
  const [status, setStatus] = useState<Record<TokenizerId, Status>>(initialStatus);
  const [showIds, setShowIds] = useState(true);
  const [showTable, setShowTable] = useState(false);
  const [prediction, setPrediction] = useState<string | null>(null);
  const [price, setPrice] = useState('');
  const [priceDate, setPriceDate] = useState('');
  const [priceSource, setPriceSource] = useState('');
  const [generation, setGeneration] = useState(0);
  const worker = useRef<Worker | null>(null);
  const latest = useRef<Record<TokenizerId, number>>({ gpt2: 0, o200k_base: 0 });
  const counter = useRef(0);
  const requested = useRef<Record<TokenizerId, string>>({ gpt2: '', o200k_base: '' });

  useEffect(() => {
    const instance = new Worker(new URL('./tokenizer.worker.ts', import.meta.url), { type: 'module' });
    worker.current = instance;
    instance.onmessage = (event: MessageEvent) => {
      const message = event.data as { type: string; requestId: number; tokenizer: TokenizerId } & Record<string, unknown>;
      if (message.requestId !== latest.current[message.tokenizer]) return;
      setStatus(current => {
        const next = { ...current };
        if (message.type === 'progress') next[message.tokenizer] = { state: 'loading', received: message.received as number, total: message.total as number };
        else if (message.type === 'result') next[message.tokenizer] = { state: 'ready', result: message.result as TokenizationResult, vocabularySize: message.vocabularySize as number, text: requested.current[message.tokenizer] };
        else next[message.tokenizer] = { state: 'error', message: message.message as string };
        return next;
      });
    };
    instance.onerror = () => setStatus(current => Object.fromEntries(tokenizerIds.map(id => [id, current[id].state === 'loading'
      ? { state: 'error', message: 'The tokenizer worker stopped unexpectedly.' } : current[id]])) as Record<TokenizerId, Status>);
    return () => { instance.terminate(); worker.current = null; };
  }, [generation]);

  const tooLong = text.length > TOKENIZER_LIMITS.maxCharacters;
  useEffect(() => {
    if (tooLong) return;
    const timer = window.setTimeout(() => {
      for (const id of tokenizerIds) {
        counter.current += 1;
        latest.current[id] = counter.current;
        requested.current[id] = text;
        worker.current?.postMessage({ requestId: counter.current, tokenizer: id, asset: __TOKENIZER_ASSETS__[id], text });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [text, tooLong, generation]);

  const cancel = () => {
    worker.current?.terminate();
    worker.current = null;
    latest.current = { gpt2: -1, o200k_base: -1 };
    setStatus(current => Object.fromEntries(tokenizerIds.map(id => [id, current[id].state === 'loading' ? { state: 'cancelled' } : current[id]])) as Record<TokenizerId, Status>);
  };
  const retry = () => { setStatus(initialStatus()); setGeneration(value => value + 1); };
  const reset = () => { setText(defaultText); setPrediction(null); setPrice(''); setPriceDate(''); setPriceSource(''); setShowIds(true); setShowTable(false); };

  const statistics = tooLong ? null : analyzeText({ text });
  const ready = (id: TokenizerId) => { const item = status[id]; return item.state === 'ready' && item.text === text ? item : null; };
  const gpt2 = ready('gpt2');
  const o200k = ready('o200k_base');
  const anyLoading = tokenizerIds.some(id => status[id].state === 'loading');
  const priceValue = price.trim() === '' ? null : Number(price);
  const priceValid = priceValue === null || (Number.isFinite(priceValue) && priceValue >= 0 && priceValue <= 1000);
  const challengeDone = gpt2 && o200k && text.trim() !== '' && gpt2.result.ids.length < o200k.result.ids.length;

  return <>
    <div className="breadcrumb"><a href="/studio/conceptlab/">ConceptLab</a><span aria-hidden="true">/</span><span>Tokenization</span></div>
    <header className="page-heading compact"><p className="eyebrow">TOKENIZATION · BEGINNER · REAL TOKENIZERS IN YOUR BROWSER</p>
      <h1>Text to <em>tokens.</em></h1>
      <p className="lead">Language models do not read letters or words. They read tokens: numbered pieces of text chosen by a tokenizer. Type anything and compare two real tokenizers side by side.</p>
      <EvidenceBadge type={tokenizerExperiment.evidenceType} />
    </header>

    <section className="prediction" aria-labelledby="prediction-title"><div><span className="step-label">01 / PREDICT</span>
      <h2 id="prediction-title">Which tokenizer needs fewer tokens for “こんにちは世界”?</h2><p>Choose, then load the Japanese example below.</p></div>
      <div className="prediction-actions"><div className="button-row">
        <button aria-pressed={prediction === 'gpt2'} onClick={() => setPrediction('gpt2')}>GPT-2</button>
        <button aria-pressed={prediction === 'o200k'} onClick={() => setPrediction('o200k')}>o200k_base</button>
        <button aria-pressed={prediction === 'same'} onClick={() => setPrediction('same')}>About the same</button>
      </div><p className="feedback" role="status">{prediction === 'o200k' ? 'Yes. o200k_base has a much larger vocabulary with many non-English pieces, so it needs far fewer tokens here.'
        : prediction ? 'Not quite. GPT-2 learned its pieces mostly from English web text, so Japanese falls apart into many byte-level tokens.' : 'Make a prediction, then check it.'}</p></div>
    </section>

    <section className="panel" aria-labelledby="text-title"><span className="step-label">02 / CHANGE</span>
      <h2 id="text-title">Type or paste text</h2>
      <label className="text-input-label" htmlFor="token-text">Your text <span className="muted">(stays in this browser tab; nothing is sent anywhere)</span></label>
      <textarea id="token-text" className="token-text" rows={4} value={text} aria-invalid={tooLong} aria-describedby="token-text-hint"
        onChange={event => setText(event.target.value)} />
      <p id="token-text-hint" className={tooLong ? 'control-hint invalid' : 'control-hint'} data-testid="text-length">
        {text.length} / {TOKENIZER_LIMITS.maxCharacters} characters{tooLong ? ' — shorten the text to see tokens.' : ''}</p>
      <div className="preset-list" style={{ marginTop: 14 }}><span className="small-label">UNICODE AND OTHER EXAMPLES</span>
        <div className="button-row">{examples.map(([name, value]) => <button key={name} onClick={() => setText(value)}>{name}</button>)}</div></div>
      <div className="stage-nav">
        <button aria-pressed={showIds} onClick={() => setShowIds(value => !value)}>Show token IDs</button>
        <button aria-pressed={showTable} onClick={() => setShowTable(value => !value)}>Table view</button>
        <button className="text-button" onClick={reset}>Reset experiment</button>
      </div>
    </section>

    <section className="panel mathematics" aria-labelledby="compare-title"><div className="section-top"><div><span className="step-label">03 / OBSERVE</span>
      <h2 id="compare-title">Two tokenizers, same text</h2></div><span className="live-label">Runs in your browser</span></div>
      {tooLong ? <div className="validation-message" role="alert"><h3>Text is too long</h3><p>Use at most {TOKENIZER_LIMITS.maxCharacters} characters so the page stays responsive.</p></div> : <>
        {statistics && <p className="table-note" data-testid="text-statistics">{statistics.codePoints} characters (Unicode code points) · {statistics.graphemes} visible characters · {statistics.utf8Bytes} UTF-8 bytes</p>}
        {anyLoading && <button onClick={cancel}>Cancel loading</button>}
        <div className="tokenizer-grid">{tokenizerIds.map(id => {
          const item = status[id];
          const artifact = TOKENIZER_ARTIFACTS[id];
          const current = ready(id);
          return <article className="tokenizer-column" key={id} aria-labelledby={`${id}-title`}>
            <div className="section-top"><h3 id={`${id}-title`}>{artifact.name}</h3>
              {current && <strong className="token-count" data-testid={`${id}-count`}>{current.result.ids.length} tokens</strong>}</div>
            <p className="table-note">Used by {artifact.usedBy}.{item.state === 'ready' ? ` Vocabulary: ${item.vocabularySize.toLocaleString('en')} entries.` : ''}</p>
            <div aria-live="polite">{item.state === 'loading' ? <p className="muted" data-testid={`${id}-status`}>Loading vocabulary… {megabytes(item.received)} of {megabytes(item.total)}</p>
              : item.state === 'error' ? <div className="row-warning" role="alert" data-testid={`${id}-status`}>{item.message} <button onClick={retry}>Retry</button></div>
              : item.state === 'cancelled' ? <div className="row-warning" data-testid={`${id}-status`}>Loading cancelled. <button onClick={retry}>Load again</button></div>
              : current ? <TokenChips id={id} result={current.result} showIds={showIds} /> : <p className="muted">Updating…</p>}</div>
            {current && showTable && current.result.pieces.length > 0 && <DataTable caption={`${artifact.name} tokens · text, ID and UTF-8 bytes`} columns={['#', 'Token', 'ID', 'Bytes']}
              rows={current.result.pieces.map((piece, i) => [i + 1, pieceLabel(piece), piece.id, hex(piece.bytes)])} />}
          </article>;
        })}</div>
        {gpt2 && o200k && statistics && <p className="insight" data-testid="comparison">GPT-2: {gpt2.result.ids.length} tokens · o200k_base: {o200k.result.ids.length} tokens.
          {statistics.codePoints > 0 ? ` That is ${(statistics.codePoints / Math.max(1, gpt2.result.ids.length)).toFixed(2)} vs ${(statistics.codePoints / Math.max(1, o200k.result.ids.length)).toFixed(2)} characters per token.` : ''}
          {' '}Token IDs only mean something inside their own tokenizer: ID {gpt2.result.ids[0] ?? '—'} in GPT-2 and in o200k_base are different pieces.</p>}
        <p className="table-note">Legend: ␣ space, ⏎ new line, ⇥ tab. A token shown as ‹F0 9F› holds only part of a character’s bytes; the next token completes it.</p>
      </>}
    </section>

    <section className="panel challenge" aria-labelledby="challenge-title"><span className="step-label">04 / CHALLENGE</span>
      <h2 id="challenge-title">Find text where GPT-2 wins</h2>
      <p>The bigger vocabulary is not always shorter. Write text that GPT-2 encodes in <strong>fewer</strong> tokens than o200k_base.</p>
      <p className="feedback" role="status" data-testid="challenge-feedback">{!gpt2 || !o200k ? 'Waiting for both tokenizers.' : text.trim() === '' ? 'Type some text first.'
        : challengeDone ? `Challenge complete. GPT-2 uses ${gpt2.result.ids.length} tokens and o200k_base uses ${o200k.result.ids.length}.`
        : `Not yet. GPT-2 uses ${gpt2.result.ids.length} and o200k_base uses ${o200k.result.ids.length}.`}</p>
      <details><summary>Hint</summary><p>Look at how each tokenizer splits long numbers. o200k_base groups digits in threes; GPT-2 learned some longer digit strings.</p></details>
    </section>

    <ScenarioPanel experimentId="tokenizer-comparison" parameters={tooLong ? null : { text }} challengeComplete={Boolean(challengeDone)}
      onRestore={value => { const restored = TokenizerInputSchema.safeParse(value); if (restored.success) setText(restored.data.text); }} />
    <section className="panel" aria-labelledby="cost-title"><h2 id="cost-title">Optional: estimate input cost</h2>
      <p>Prices change and differ by provider, so this uses only the price you type. It is arithmetic, not a bill: chat messages add formatting tokens, and a provider may use a different tokenizer.</p>
      <div className="dimension-row">
        <label>Price per 1M input tokens (USD)<input className="small-input" type="number" min={0} max={1000} step="any" value={price} aria-invalid={!priceValid} onChange={event => setPrice(event.target.value)} /></label>
        <label>Price date<input className="small-input" type="date" value={priceDate} onChange={event => setPriceDate(event.target.value)} /></label>
        <label>Provider and model<input className="small-input" type="text" maxLength={60} value={priceSource} onChange={event => setPriceSource(event.target.value)} /></label>
      </div>
      {!priceValid ? <p className="control-hint invalid">Enter a price from 0 to 1000.</p> : priceValue !== null && gpt2 && o200k
        ? <p className="table-note" data-testid="cost-estimate">{tokenizerIds.map(id => { const tokens = (id === 'gpt2' ? gpt2 : o200k).result.ids.length;
          return `${TOKENIZER_ARTIFACTS[id].name}: ${tokens} × $${priceValue} ÷ 1,000,000 = $${(tokens * priceValue / 1_000_000).toFixed(8)}`; }).join(' · ')}.
          {' '}Price {priceSource ? `for ${priceSource} ` : ''}{priceDate ? `as of ${priceDate}` : '(no date entered)'}, typed by you.</p> : null}
    </section>

    <div className="detail-grid">
      <section className="panel"><h2>How the pieces are chosen</h2>
        <p>Both tokenizers use byte-pair encoding (BPE). Text is first split into rough chunks (words, numbers, punctuation, spaces) by a pattern, then turned into UTF-8 bytes. Starting from single bytes, the tokenizer repeatedly merges the pair it learned earliest, until no learned merge applies.</p>
        <p>Because everything starts from bytes, any text can be tokenized, even emoji or scripts the tokenizer rarely saw. Rare text just needs more, smaller pieces, sometimes only part of a character.</p>
        <h3>Special and chat tokens</h3>
        <p>Tokenizers also reserve special tokens such as “&lt;|endoftext|&gt;”. Applications insert them on purpose, for example to mark the end of a document or the start of a chat message. Here, typed text is never turned into a special token: “&lt;|endoftext|&gt;” is split like any other text. Chat formats add such tokens around each message, so a real request uses more tokens than the text alone.</p></section>
      <section className="panel"><h2>Tokenizer versions</h2><ul>{tokenizerIds.map(id => <li key={id}><strong>{TOKENIZER_ARTIFACTS[id].name}</strong>: {TOKENIZER_ARTIFACTS[id].source}. Licence: {TOKENIZER_ARTIFACTS[id].license}. Vocabulary file {megabytes(__TOKENIZER_ASSETS__[id].bytes)}, SHA-256 {__TOKENIZER_ASSETS__[id].sha256.slice(0, 16)}…</li>)}</ul>
        <h3>Learning objectives</h3><ul>{tokenizerExperiment.learningObjectives.map(objective => <li key={objective}>{objective}</li>)}</ul></section>
    </div>
    <div className="detail-grid"><section className="panel"><h2>Assumptions & limits</h2><ul>{tokenizerExperiment.assumptions.map(assumption => <li key={assumption}>{assumption}</li>)}</ul>
      <p className="table-note">{tokenizerExperiment.units} Version {tokenizerExperiment.version}. Token IDs checked against OpenAI’s Python tiktoken; independent scientific review pending.</p></section>
      <section className="panel"><h2>Next</h2><p>Tokens become vectors before attention runs. See <a href="/studio/conceptlab/attention/">Attention, step by step</a>.</p></section></div>
    <ReferencePanel references={tokenizerExperiment.references} />
  </>;
}
