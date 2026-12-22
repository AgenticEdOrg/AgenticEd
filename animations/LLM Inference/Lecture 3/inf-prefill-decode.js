/*!
 * inf-prefill-decode.js
 * AgenticEd Academy - LLM Inference, Lesson 3: The Prefill and Decode Phases
 *
 * <agenticed-inf-prefill-decode>
 * "Head-to-Head Bot Race": two decoders generate the same 15 GPT-2 tokens side by side.
 *   Bot A  no KV cache    every pass processes the complete sequence again
 *   Bot B  with KV cache  one prefill pass, then one token per pass plus cached Keys and Values
 *
 * Timing: a replay of one measured CPU run in Google Colab, as listed in
 * content/llm-inference/lesson-03.md.
 *   Bot A  decode 5158.7 ms for 15 tokens (343.9 ms/token). Its prefill was not timed separately.
 *   Bot B  prefill 473.9 ms, then decode 1649.2 ms for 15 tokens (109.9 ms/token).
 *   Each measured total is spread evenly over the 15 tokens. The 3.1x speedup compares decode time.
 *
 * Token counts are calculated, not measured (P = 7 prompt tokens, N = 15 output tokens):
 *   Bot A  7 + 8 + ... + 21 = 210
 *   Bot B  7 + 14 = 21   (the prefill pass already supplies the logits for output token 1)
 *
 * The text is the real greedy output of openai-community/gpt2.
 *
 * Stack: Vanilla JS + Canvas 2D inside Shadow DOM. No frameworks, no external
 * libraries, no font imports, no build step.
 *
 * Embed (two lines):
 *   <script src="/animations/inf-prefill-decode.js" defer></script>
 *   <agenticed-inf-prefill-decode></agenticed-inf-prefill-decode>
 *
 * Optional CSS custom properties (set on the element from the host page):
 *   --agx-font-heading, --agx-font-body   Override the font stacks.
 *   --agx-controls-position               "sticky" (default) or "static". Sticky keeps the race controls
 *                                         at the bottom of the screen while the tracks are in view.
 *
 * Public API: start(), pause(), reset(), seek(ms), speed (1 or 0.5), state.
 * Events (bubble, composed): racestart, racepause, racefinish, racereset. detail: state.
 *
 * Accessibility:
 *   - All controls are real <button>s. There are no global key listeners.
 *   - The canvas is decorative detail with a text label; every value is also DOM text.
 *   - An aria-live="polite" line announces start, pause and the result, not every token.
 *   - With prefers-reduced-motion, the tracks change once per token instead of continuously.
 *
 * Layout: tracks side by side when the player is at least 720px wide (the site's lesson
 * column is 780px), stacked below that. No text is smaller than 12px, on the canvas included.
 */
(() => {
  'use strict';

  const TAG = 'agenticed-inf-prefill-decode';
  if (typeof window === 'undefined' || !window.customElements || window.customElements.get(TAG)) return;

  /* ------------------------------------------------------------------ */
  /* Data                                                                */
  /* ------------------------------------------------------------------ */

  const PROMPT = ['Write', ' a', ' birthday', ' wish', ' for', ' my', ' friend'];
  const OUTPUT = ['.', '\n', '\n', 'I', "'m", ' not', ' sure', ' if', ' I', "'m", ' going', ' to', ' be', ' able', ' to'];
  const TOKENS = PROMPT.concat(OUTPUT);
  const P = PROMPT.length;
  const N = OUTPUT.length;

  const PREFILL = 473.9;   // ms, measured
  const DECODE_A = 5158.7; // ms for 15 tokens, measured
  const DECODE_B = 1649.2; // ms for 15 tokens, measured
  const END_A = DECODE_A;
  const END_B = PREFILL + DECODE_B;
  const END = Math.max(END_A, END_B);

  // Token positions processed in the first k passes of Bot A: P + (P + 1) + ...
  const doneA = (k) => k * P + (k * (k - 1)) / 2;

  // State of each bot at race time t (ms).
  function botA(t) {
    const slot = DECODE_A / N;
    const pass = Math.min(N, Math.floor(t / slot + 1e-9)); // completed passes = tokens generated
    const frac = pass >= N ? 0 : t / slot - pass;
    const len = P + pass;                                  // length of the sequence now being processed
    return { made: pass, frac, len, count: doneA(pass) + (pass >= N ? 0 : Math.floor(frac * len)), done: pass >= N, clock: Math.min(t, END_A) };
  }
  function botB(t) {
    if (t < PREFILL) return { made: 0, frac: t / PREFILL, prefill: true, seq: 0, count: 0, done: false, clock: t };
    const slot = DECODE_B / N;
    const made = Math.min(N, Math.floor((t - PREFILL) / slot + 1e-9));
    const frac = made >= N ? 0 : (t - PREFILL) / slot - made;
    // Token 1 is chosen from the prefill logits. Each later token needs one pass over the newest token.
    const count = P + Math.min(made, N - 1);
    return { made, frac, prefill: false, seq: count, count, done: made >= N, clock: Math.min(t, END_B) };
  }

  const show = (tok) => tok.replace(/\n/g, '\\n').replace(/^ /, '\u2423');
  const ms = (n) => `${n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ms`;

  /* ------------------------------------------------------------------ */
  /* Styles                                                              */
  /* ------------------------------------------------------------------ */

  const CSS = `
:host{display:block;max-width:100%;color:#0B1020;
  --agx-font-heading:'Outfit',ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;
  --agx-font-body:'Inter',ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif}
:host([hidden]){display:none}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
p{margin:0}

.wrap{container-type:inline-size;container-name:agx-pds;width:100%}
.player{background:#FFFFFF;border:1px solid #DCE0EA;border-radius:16px;padding:14px 12px 12px;font-family:var(--agx-font-body);font-size:15px;line-height:1.5;text-align:left}
.head{margin-bottom:10px}
.title{font-family:var(--agx-font-heading);font-weight:600;font-size:18px;line-height:1.3}
.sub{margin-top:2px;font-size:14px;line-height:1.45;color:#3D4459}

.tracks{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
.track{min-width:0;padding:10px 12px;border-radius:12px;background:#0E1224;color:#FFFFFF;border:2px solid #0E1224;transition:border-color .3s ease}
.track.is-done{border-color:#34D399}
.t-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.t-name{font-family:var(--agx-font-heading);font-weight:600;font-size:15px;line-height:1.3}
.a .t-name{color:#F9A8D4}.b .t-name{color:#7DD3FC}
.clock{font-family:var(--agx-font-heading);font-weight:600;font-size:18px;line-height:1.3;white-space:nowrap;font-variant-numeric:tabular-nums}
.stats{display:flex;justify-content:space-between;gap:8px;margin-top:2px;font-size:13px;line-height:1.45;color:#C3C8DC}
.stats b{font-weight:600;color:#FFFFFF;font-variant-numeric:tabular-nums}
canvas{display:block;width:100%;height:92px;margin-top:4px}
.phase{min-height:2.9em;font-size:12.5px;line-height:1.45;color:#C3C8DC}
.out{height:5.4em;margin-top:4px;padding:6px 9px;border-radius:8px;background:#1A2040;font-size:13px;line-height:1.45;white-space:pre-wrap;overflow:hidden;color:#C3C8DC}
.out b{font-weight:600;color:#FFFFFF}

.bar{position:var(--agx-controls-position,sticky);bottom:0;z-index:2;margin:10px -12px 0;padding:10px 12px 10px;border-top:1px solid #E6E9F0;background:#FFFFFF;border-radius:0 0 15px 15px}
.controls{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:8px}
.btn{min-height:44px;margin:0;padding:8px 14px;border:1.5px solid #0B1020;border-radius:10px;background:#FFFFFF;color:#0B1020;
  font-family:var(--agx-font-heading);font-weight:600;font-size:15px;line-height:1;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}
.btn:hover{background:#F1ECFE}
.btn--primary{background:#0B1020;color:#FFFFFF}
.btn--primary:hover{background:#262D47}
.btn:focus,.sp:focus{outline:none}
.btn:focus-visible,.sp:focus-visible{outline:3px solid #8B5CF6;outline-offset:2px}
.speed{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:12px;background:#EEF0F6}
.sp{min-height:36px;margin:0;padding:6px 10px;border:0;border-radius:9px;background:transparent;color:#3D4459;
  font-family:var(--agx-font-heading);font-weight:600;font-size:14px;line-height:1.1;white-space:nowrap;cursor:pointer}
.sp:hover{background:#E3E6EE}
.sp[aria-pressed="true"]{background:#0B1020;color:#FFFFFF}
.live{min-height:2.9em;margin-top:8px;padding-right:104px;font-size:14px;line-height:1.45;font-weight:600}
.src{font-size:12.5px;line-height:1.45;color:#3D4459}

.sum{margin-top:12px}
.sum h3{margin:0 0 6px;font-family:var(--agx-font-heading);font-weight:600;font-size:16px;line-height:1.3}
table{width:100%;border-collapse:collapse;font-size:13.5px;line-height:1.4}
th,td{padding:6px 8px;border-bottom:1px solid #E1E4ED;text-align:right;vertical-align:top;font-variant-numeric:tabular-nums}
th{font-weight:600}
th:first-child{padding-left:0;text-align:left}
td:last-child,th:last-child{padding-right:0}
tbody th{font-weight:400;color:#3D4459}
tr.win th,tr.win td{font-weight:600;color:#065F46;border-bottom:0}
.note{margin-top:10px;font-size:12.5px;line-height:1.5;color:#3D4459}

/* ---- Responsive (container queries) ---- */
@container agx-pds (max-width:359px){.live{min-height:4.35em}}
@container agx-pds (min-width:480px){
  .player{padding:18px 18px 14px}
  .bar{margin:12px -18px 0;padding:12px 18px}
  .controls{grid-template-columns:auto auto minmax(0,1fr);align-items:center}
  .btn{min-width:104px}
  .btn--primary{min-width:140px}
  .speed{grid-column:auto;justify-self:end}
  .live{min-height:1.45em;padding-right:0}
  .out{height:5.4em}
}
/* Tracks side by side from 720px, so they show inside the site's 780px lesson column. */
@container agx-pds (min-width:720px){
  .player{padding:20px 20px 16px}
  .title{font-size:20px}
  .sub{font-size:15px}
  .tracks{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  canvas{height:168px;margin-top:6px}
  .clock{font-size:21px}
  .bar{margin:12px -20px 0;padding:12px 20px 10px}
  table{font-size:14px}
}
@media (prefers-reduced-motion:reduce){.track{transition:none}}
`;

  /* ------------------------------------------------------------------ */
  /* Markup                                                              */
  /* ------------------------------------------------------------------ */

  const track = (id, name, label) => `
      <div class="track ${id}" role="group" aria-label="${name}">
        <div class="t-top"><p class="t-name">${name}</p><p class="clock"></p></div>
        <div class="stats"><span>Tokens processed: <b class="n"></b></span><span>Output: <b class="m"></b></span></div>
        <canvas role="img" aria-label="${label}"></canvas>
        <p class="phase"></p>
        <p class="out"></p>
      </div>`;

  const TEMPLATE = `
<div class="wrap">
  <section class="player" aria-labelledby="agx-title">
    <div class="head">
      <p class="title" id="agx-title">Head-to-Head Bot Race</p>
      <p class="sub">Two decoders generate the same ${N} GPT-2 tokens. Only one of them uses a KV cache.</p>
      <p class="src">Replayed at measured Colab CPU timings (1\u00D7 = 5.2 s total).</p>
    </div>
    <div class="tracks">
      ${track('a', 'Bot A: No KV cache', 'Attention lines from every position to all earlier positions, drawn again in each pass.')}
      ${track('b', 'Bot B: With KV cache', 'The newest token connects to stored Key and Value blocks, one pair for each earlier position.')}
    </div>
    <div class="bar">
      <div class="controls" role="group" aria-label="Race controls">
        <button type="button" class="btn btn--primary" data-action="go">Start Race</button>
        <button type="button" class="btn" data-action="reset">Reset</button>
        <div class="speed" role="group" aria-label="Playback speed">
          <button type="button" class="sp" data-speed="1">1\u00D7 Real-Time</button>
          <button type="button" class="sp" data-speed="0.5">0.5\u00D7 Slow-Mo</button>
        </div>
      </div>
      <p class="live" aria-live="polite"></p>
    </div>
    <div class="sum" hidden>
      <h3>Race summary</h3>
      <table>
        <thead><tr><th scope="col">Result</th><th scope="col">Bot A: no cache</th><th scope="col">Bot B: KV cache</th></tr></thead>
        <tbody>
          <tr><th scope="row">Total decode time, ${N} tokens</th><td>${ms(DECODE_A)}</td><td>${ms(DECODE_B)}</td></tr>
          <tr><th scope="row">Average per token</th><td>343.9 ms</td><td>109.9 ms</td></tr>
          <tr><th scope="row">Prefill, ${P} tokens</th><td>Not timed separately</td><td>${ms(PREFILL)}</td></tr>
          <tr><th scope="row">Total token evaluations</th><td>${doneA(N)}</td><td>${P + N - 1}</td></tr>
          <tr class="win"><th scope="row">Decode speedup</th><td>1\u00D7 (reference)</td><td>3.1\u00D7 faster</td></tr>
        </tbody>
      </table>
    </div>
    <p class="note">Single CPU run, not a GPU benchmark. Bot B\u2019s stopwatch includes its prefill pass; the 3.1\u00D7 speedup compares decode time only. Each measured total is spread evenly over the ${N} tokens. Token counts are calculated from the sequence lengths.</p>
  </section>
</div>`;

  /* ------------------------------------------------------------------ */
  /* Canvas drawing                                                      */
  /* ------------------------------------------------------------------ */

  const FONT = "600 12px Inter,ui-sans-serif,system-ui,'Segoe UI',Arial,sans-serif";
  const C = { prompt: '#93A0C8', made: '#F9A8D4', madeB: '#7DD3FC', empty: '#39416B', text: '#FFFFFF' };

  function dot(g, x, y, r, fill, glow) {
    g.save();
    if (glow) { g.shadowColor = fill; g.shadowBlur = glow; }
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Token label centred on x but kept inside the canvas.
  function label(g, s, x, y, w) {
    g.font = FONT;
    g.fillStyle = C.text;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const tw = g.measureText(s).width;
    g.fillText(s, Math.min(Math.max(x - tw / 2, 2), w - tw - 2), y);
  }

  function drawA(g, w, h, s) {
    const pad = 8;
    const step = (w - pad * 2) / TOKENS.length;
    const X = (i) => pad + (i + 0.5) * step;
    const y = h - 26;
    const top = 6;
    // The current pass processes `len` positions. The web is redrawn from the left in every pass.
    const len = s.done ? TOKENS.length - 1 : s.len;
    const upto = s.done ? len : Math.max(1, Math.ceil(s.frac * len));
    const arc = (from, to) => {
      const d = (to - from) / (TOKENS.length - 1);
      const cy = y - 5 - (y - top) * 2 * Math.sqrt(d) * 0.96;
      g.beginPath();
      g.moveTo(X(from), y - 5);
      g.quadraticCurveTo((X(from) + X(to)) / 2, cy, X(to), y - 5);
      g.stroke();
    };
    g.lineWidth = 1;
    if (s.started) {
      for (let to = 1; to < upto; to += 1) {
        const head = !s.done && to === upto - 1;
        g.strokeStyle = head ? 'rgba(249,168,212,.95)' : 'rgba(236,72,153,.34)';
        for (let from = 0; from < to; from += 1) arc(from, to);
      }
    }
    for (let i = 0; i < TOKENS.length; i += 1) {
      const known = i < P + s.made;
      const hot = s.started && !s.done && i < upto && known;
      dot(g, X(i), y, Math.min(4.5, step * 0.36), !known ? C.empty : (hot ? '#F472B6' : (i < P ? C.prompt : C.made)), hot && i === upto - 1 ? 10 : 0);
    }
    const last = P + s.made - 1;
    label(g, show(TOKENS[last]), X(last), h - 9, w);
  }

  function drawB(g, w, h, s) {
    const padL = 20;
    const step = (w - padL - 8) / TOKENS.length;
    const X = (i) => padL + (i + 0.5) * step;
    const y = 28;
    const bh = Math.min(20, h * 0.17);
    const yK = h - bh * 2 - 8;
    const yV = h - bh - 3;
    const newest = P + s.made - 1;

    // Lines from the newest token to every cached block.
    const reading = s.started && !s.prefill && !s.done && s.made > 0;
    if (reading) {
      const reach = Math.min(1, s.frac * 2.4);
      g.lineWidth = 1.2;
      g.strokeStyle = 'rgba(125,211,252,.75)';
      for (let i = 0; i < newest; i += 1) {
        g.beginPath();
        g.moveTo(X(newest), y + 5);
        g.lineTo(X(newest) + (X(i) - X(newest)) * reach, y + 5 + (yK - 2 - y - 5) * reach);
        g.stroke();
      }
    }
    // Prefill: all prompt positions are written to the cache together.
    if (s.started && s.prefill) {
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(251,191,36,.9)';
      for (let i = 0; i < P; i += 1) {
        g.beginPath();
        g.moveTo(X(i), y + 5);
        g.lineTo(X(i), y + 5 + (yK - 2 - y - 5) * s.frac);
        g.stroke();
      }
    }
    const bw = Math.max(2, step - 2);
    for (let i = 0; i < TOKENS.length - 1; i += 1) {
      const stored = i < s.seq;
      const fresh = reading && i === newest;
      g.save();
      g.fillStyle = stored ? (fresh ? '#FBBF24' : '#8B5CF6') : '#1D2447';
      if (stored && s.started) { g.shadowColor = g.fillStyle; g.shadowBlur = reading ? 9 : 4; }
      g.fillRect(X(i) - bw / 2, yK, bw, bh);
      g.fillStyle = stored ? (fresh ? '#FBBF24' : '#38BDF8') : '#1D2447';
      if (stored && s.started) g.shadowColor = g.fillStyle;
      g.fillRect(X(i) - bw / 2, yV, bw, bh);
      g.restore();
    }
    g.font = FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#C3C8DC';
    g.fillText('K', 4, yK + bh / 2);
    g.fillText('V', 4, yV + bh / 2);

    for (let i = 0; i < TOKENS.length; i += 1) {
      const known = i < P + s.made;
      const hot = s.started && !s.done && (s.prefill ? i < P : i === newest);
      dot(g, X(i), y, Math.min(4.5, step * 0.36), !known ? C.empty : (hot ? '#FBBF24' : (i < P ? C.prompt : C.madeB)), hot ? 10 : 0);
    }
    label(g, show(TOKENS[newest]), X(newest), 10, w);
  }

  /* ------------------------------------------------------------------ */
  /* Custom element                                                      */
  /* ------------------------------------------------------------------ */

  class AgenticEdInfPrefillDecode extends HTMLElement {
    constructor() {
      super();
      this._t = 0;
      this._speed = 1;
      this._running = false;
      this._raf = 0;
      this._last = 0;
      this._mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>${TEMPLATE}`;
      const q = (sel) => root.querySelector(sel);
      const lane = (id) => {
        const el = q(`.track.${id}`);
        const f = (c) => el.querySelector(c);
        return { el, clock: f('.clock'), n: f('.n'), m: f('.m'), canvas: f('canvas'), phase: f('.phase'), out: f('.out'), made: -1 };
      };
      this._a = lane('a');
      this._b = lane('b');
      this._go = q('[data-action="go"]');
      this._live = q('.live');
      this._sum = q('.sum');
      this._speeds = Array.prototype.slice.call(root.querySelectorAll('.sp'));
      root.querySelector('.player').addEventListener('click', (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('button') : null;
        if (!btn) return;
        if (btn.hasAttribute('data-speed')) this.speed = Number(btn.getAttribute('data-speed'));
        else if (btn.getAttribute('data-action') === 'reset') this.reset();
        else if (this._running) this.pause();
        else this.start();
      });
      this._onVisibility = () => { if (document.hidden) this.pause(); };
      this._tick = this._tick.bind(this);
    }

    connectedCallback() {
      document.addEventListener('visibilitychange', this._onVisibility);
      if ('ResizeObserver' in window) {
        this._ro = new ResizeObserver(() => this._paint());
        this._ro.observe(this._a.canvas);
      }
      this._sync();
      this._say('Ready. Both bots start from the 7-token prompt.');
      this._render();
    }

    disconnectedCallback() {
      this.pause();
      document.removeEventListener('visibilitychange', this._onVisibility);
      if (this._ro) { this._ro.disconnect(); this._ro = null; }
    }

    /* ---- Public API ---- */
    get speed() { return this._speed; }
    set speed(v) { if (v === 1 || v === 0.5) { this._speed = v; this._sync(); } }

    get state() {
      const a = botA(this._t);
      const b = botB(this._t);
      return {
        time: this._t, running: this._running, finished: this._t >= END, speed: this._speed,
        a: { tokens: a.made, processed: a.count, clock: a.clock }, b: { tokens: b.made, processed: b.count, clock: b.clock, seqLen: b.seq },
      };
    }

    start() {
      if (this._running) return;
      if (this._t >= END) this._t = 0;
      this._say(this._t > 0 ? 'Race resumed.' : 'Race started.');
      this._running = true;
      this._last = performance.now();
      this._sync();
      this._render();
      this._raf = requestAnimationFrame(this._tick);
      this._emit('racestart');
    }

    pause() {
      if (!this._running) return;
      cancelAnimationFrame(this._raf);
      this._running = false;
      this._sync();
      this._say(`Paused. Bot A has ${botA(this._t).made} of ${N} tokens; Bot B has ${botB(this._t).made} of ${N}.`);
      this._emit('racepause');
    }

    reset() {
      cancelAnimationFrame(this._raf);
      this._running = false;
      this._t = 0;
      this._sync();
      this._say('Ready. Both bots start from the 7-token prompt.');
      this._render();
      this._emit('racereset');
    }

    seek(t) {
      this.pause();
      this._t = Math.min(Math.max(Number(t) || 0, 0), END);
      this._sync();
      this._render();
      if (this._t >= END) this._finish();
      else this._say(`Paused. Bot A has ${botA(this._t).made} of ${N} tokens; Bot B has ${botB(this._t).made} of ${N}.`);
    }

    /* ---- Internals ---- */
    _emit(name) { this.dispatchEvent(new CustomEvent(name, { detail: this.state, bubbles: true, composed: true })); }

    _say(s) { if (this._live.textContent !== s) this._live.textContent = s; }

    _finish() {
      this._say('Race finished. Decoding with the KV cache was 3.1\u00D7 faster.');
      this._emit('racefinish');
    }

    _tick() {
      if (!this._running) return;
      // Read the clock directly: frame timestamps can lag behind it in some browsers.
      const now = performance.now();
      const before = botB(this._t).done;
      this._t = Math.min(END, this._t + Math.max(0, now - this._last) * this._speed);
      this._last = now;
      if (this._t >= END) {
        this._running = false;
        this._sync();
        this._render();
        this._finish();
        return;
      }
      if (!before && botB(this._t).done) this._say(`Bot B finished. Bot A has ${botA(this._t).made} of ${N} tokens.`);
      this._render();
      this._raf = requestAnimationFrame(this._tick);
    }

    _sync() {
      this._go.textContent = this._running ? 'Pause' : (this._t >= END ? 'Race Again' : (this._t > 0 ? 'Resume' : 'Start Race'));
      this._speeds.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.getAttribute('data-speed')) === this._speed)));
    }

    _text(lane, made) {
      if (lane.made === made) return;
      lane.made = made;
      lane.m.textContent = `${made} / ${N}`;
      lane.out.textContent = PROMPT.join('');
      const b = document.createElement('b');
      b.textContent = OUTPUT.slice(0, made).join('');
      lane.out.appendChild(b);
    }

    _render() {
      const a = botA(this._t);
      const b = botB(this._t);
      const started = this._t > 0 || this._running;
      const set = (el, s) => { if (el.textContent !== s) el.textContent = s; };

      set(this._a.clock, ms(a.clock));
      set(this._b.clock, ms(b.clock));
      set(this._a.n, String(a.count));
      set(this._b.n, String(b.count));
      this._text(this._a, a.made);
      this._text(this._b, b.made);
      this._a.el.classList.toggle('is-done', a.done);
      this._b.el.classList.toggle('is-done', b.done);

      set(this._a.phase, !started ? 'No cache: every pass processes the complete sequence.'
        : (a.done ? `Finished: ${N} passes over a growing sequence, ${a.count} tokens processed.`
          : `Pass ${a.made + 1} of ${N}: all ${a.len} tokens processed again.`));
      const shape = `K and V: (1, 12, ${b.seq}, 64) per layer.`;
      let pb;
      if (!started) pb = 'KV cache: empty until the prefill pass.';
      else if (b.prefill) pb = `Prefill: ${P} prompt tokens processed in one parallel pass.`;
      else if (b.done) pb = `Finished: ${b.count} tokens processed. ${shape}`;
      else if (b.made === 0) pb = `Token 1: chosen from the prefill logits. ${shape}`;
      else pb = `Decode: 1 new token, ${b.seq - 1} read from the cache. ${shape}`;
      set(this._b.phase, pb);

      this._sum.hidden = this._t < END;
      this._paint();
    }

    _paint() {
      const reduced = !!(this._mq && this._mq.matches);
      const started = this._t > 0 || this._running;
      [[this._a, botA(this._t), drawA], [this._b, botB(this._t), drawB]].forEach(([lane, s, draw]) => {
        const c = lane.canvas;
        const w = c.clientWidth;
        const h = c.clientHeight;
        if (!w || !h) return;
        const r = Math.min(window.devicePixelRatio || 1, 3);
        const W = Math.round(w * r);
        const H = Math.round(h * r);
        if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
        const g = c.getContext('2d');
        g.setTransform(r, 0, 0, r, 0, 0);
        g.clearRect(0, 0, w, h);
        s.started = started;
        if (reduced && !s.done) s.frac = 1; // one picture per token
        draw(g, w, h, s);
      });
    }
  }

  window.customElements.define(TAG, AgenticEdInfPrefillDecode);
})();
