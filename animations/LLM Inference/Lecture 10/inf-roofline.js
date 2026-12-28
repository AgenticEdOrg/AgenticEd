/*!
 * inf-roofline.js
 * AgenticEd Academy - LLM Inference, Lesson 10: Benchmarking and Optimizing Inference
 *
 * <agenticed-inf-roofline>
 * A roofline canvas. The learner configures a model and watches the operating point move along the
 * roof: under the slope the workload is memory-bound, under the flat part it is compute-bound.
 * Three missions ask the learner to reach a defined region.
 *
 * Basis: published peak values of the NVIDIA A100 80 GB SXM, 312e12 operations per second (FP16)
 * and 2,039e9 bytes per second. All times are THEORETICAL LOWER LIMITS, not measurements.
 *   decode:  operations = 2 x parameters x batch;  bytes = weights + batch x context x KV per token
 *   prefill: operations = 2 x parameters x batch x prompt tokens;  bytes = weights
 *   time = max(operations / peak computation, bytes / peak bandwidth)
 * INT8 and INT4 reduce the bytes of the weights; the arithmetic is assumed to run in FP16.
 * Llama 3.1 8B: 8,030,261,248 parameters, 131,072 bytes of FP16 KV cache per token.
 * Llama 3.1 70B: 70,553,706,496 parameters, 327,680 bytes. GPT-2: 124,439,808 and 36,864 bytes.
 *
 * Stack: Vanilla JS + Canvas 2D inside Shadow DOM. No frameworks, no external libraries.
 *
 * Embed (two lines):
 *   <script src="/animations/inf-roofline.js" defer></script>
 *   <agenticed-inf-roofline></agenticed-inf-roofline>
 *
 * Optional CSS custom properties: --agx-font-heading, --agx-font-body.
 * Public API: configure({ phase, model, precision, batch, tokens }), setMission(0-2), reset(), state.
 * Events (bubble, composed): rooflinechange, missioncomplete. detail: state.
 *
 * Accessibility: native buttons and range inputs; the position is stated in text; one polite live
 * region reports the limit and the mission result.
 * Layout: canvas beside the controls from 720px, stacked below. Smallest text 12px.
 */
(() => {
  'use strict';

  const TAG = 'agenticed-inf-roofline';
  if (typeof window === 'undefined' || !window.customElements || window.customElements.get(TAG)) return;

  const F = 312e12;
  const B = 2039e9;
  const RIDGE = F / B;
  const CAP = 80e9;
  const MODELS = [['GPT-2', 124439808, 36864, 1024], ['Llama 3.1 8B', 8030261248, 131072, 131072], ['Llama 3.1 70B', 70553706496, 327680, 131072]];
  const PREC = [['FP16', 2], ['INT8', 1], ['INT4', 0.5]];
  const BATCH = [1, 2, 4, 8, 16, 32, 64, 128, 256];
  const TOKENS = [1, 16, 64, 128, 256, 512, 1024, 2048, 4096, 8192];
  const START = { phase: 'decode', model: 1, precision: 'FP16', batch: 1, tokens: 1024 };
  const MISSIONS = [
    { name: 'Faster for one user', text: 'Decode with batch size 1 on Llama 3.1 8B. Lower the limit per pass below 3 ms.', ok: (s, r) => s.phase === 'decode' && s.model === 1 && s.batch === 1 && s.tokens >= 1024 && r.time < 0.003, hint: 'Keep at least 1,024 tokens. One pass is limited by the bytes it reads.', done: 'Fewer bytes per weight mean less data to read, so each token can arrive sooner.' },
    { name: 'More users', text: 'Decode Llama 3.1 8B in FP16 with at least 1,024 tokens. Raise the limit above 5,000 tokens per second.', ok: (s, r) => s.phase === 'decode' && s.model === 1 && s.precision === 'FP16' && s.tokens >= 1024 && r.rate > 5000 && r.fits, hint: 'The weights are read once per pass, whatever the number of sequences.', done: 'A larger batch shares each reading of the weights. It also needs more KV cache.' },
    { name: 'Cross the ridge', text: 'Make a single request compute-bound with Llama 3.1 8B in FP16.', ok: (s, r) => s.model === 1 && s.precision === 'FP16' && s.batch === 1 && r.intensity > RIDGE, hint: 'Decoding processes one position per pass. The other phase processes many.', done: 'Prefill processes many positions for each reading of the weights, so computation becomes the limit.' },
  ];

  const int = (n) => Math.round(n).toLocaleString('en-US');
  const fmt = (x) => (x >= 100 ? int(x) : x >= 10 ? x.toFixed(1) : x.toFixed(2));

  function roof(s) {
    const [, params, kv] = MODELS[s.model];
    const weights = params * PREC.find((p) => p[0] === s.precision)[1];
    const cache = s.batch * s.tokens * kv;
    const dec = s.phase === 'decode';
    const ops = 2 * params * s.batch * (dec ? 1 : s.tokens);
    const bytes = weights + (dec ? cache : 0);
    const time = Math.max(ops / F, bytes / B);
    return { ops, bytes, intensity: ops / bytes, time, rate: (dec ? s.batch : s.batch * s.tokens) / time, attainable: ops / time, bound: ops / bytes < RIDGE ? 'memory' : 'computation', memory: weights + cache, fits: 1.1 * (weights + cache) <= CAP };
  }

  const CSS = `
:host{display:block;max-width:100%;color:#0B1020;
  --agx-font-heading:'Outfit',ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;
  --agx-font-body:'Inter',ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;
  --mono:ui-monospace,Consolas,Menlo,monospace}
:host([hidden]){display:none}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
p,ul,ol,h3,h4{margin:0;padding:0;list-style:none}
.wrap{container-type:inline-size;container-name:agx;width:100%}
.player{background:#FFFFFF;border:1px solid #DCE0EA;border-radius:16px;padding:14px 12px 12px;font-family:var(--agx-font-body);font-size:14.5px;line-height:1.5;text-align:left}
.title{font-family:var(--agx-font-heading);font-weight:600;font-size:18px;line-height:1.3}
.sub{margin-top:2px;font-size:14px;line-height:1.45;color:#3D4459}
.dark{background:#0E1224;color:#E8EAF4;border-radius:12px}
.btn{min-height:44px;margin:0;padding:8px 16px;border:1.5px solid #0B1020;border-radius:10px;background:#FFFFFF;color:#0B1020;
  font-family:var(--agx-font-heading);font-weight:600;font-size:15px;line-height:1.15;cursor:pointer;-webkit-tap-highlight-color:transparent}
.btn:hover{background:#F1ECFE}
.btn--primary{background:#0B1020;color:#FFFFFF}
.btn--primary:hover{background:#262D47}
.btn[aria-disabled="true"],.btn:disabled{border-color:#C3C8D6;background:#F4F5F9;color:#5B6178;cursor:not-allowed}
.seg{display:flex;gap:4px;padding:4px;border-radius:12px;background:#EEF0F6}
.seg button{flex:1 1 0;min-width:0;min-height:36px;margin:0;padding:6px 8px;border:0;border-radius:9px;background:transparent;color:#3D4459;
  font-family:var(--agx-font-heading);font-weight:600;font-size:14px;line-height:1.15;cursor:pointer}
.seg button:hover{background:#E3E6EE}
.seg button[aria-pressed="true"]{background:#0B1020;color:#FFFFFF}
.sl{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 10px;font-size:13.5px;line-height:1.4}
.sl b{font-weight:600}
.sl output{font-weight:600;font-variant-numeric:tabular-nums;text-align:right}
.sl input{grid-column:1/-1;width:100%;height:28px;margin:0;accent-color:#7C3AED;cursor:pointer}
button:focus,input:focus,[tabindex]:focus{outline:none}
button:focus-visible,input:focus-visible,[tabindex]:focus-visible{outline:3px solid #8B5CF6;outline-offset:2px;border-radius:8px}
.fb{padding:10px 14px;border:1px solid #DCE0EA;border-left:4px solid #8B5CF6;border-radius:10px;background:#FAF9FE;font-size:14px;line-height:1.5}
.fb b{font-weight:600}
.fb.good{border-color:#A7E3CB;border-left-color:#047857;background:#ECFDF5}
.fb.bad{border-color:#F3BDBD;border-left-color:#B91C1C;background:#FEF2F2}
.fb.warn{border-color:#F5DDB0;border-left-color:#B45309;background:#FFFBEB}
.note{margin-top:10px;font-size:12.5px;line-height:1.5;color:#3D4459}
.num{font-variant-numeric:tabular-nums}
@container agx (min-width:480px){.player{padding:18px 18px 14px}}
@container agx (min-width:720px){.player{padding:20px 20px 16px}.title{font-size:20px}}
@media (prefers-reduced-motion:reduce){.player *,.player *::before,.player *::after{transition:none!important;animation:none!important}}
@container agx (max-width:359px){.seg button{padding:6px 2px;font-size:13px}}
.miss{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin-top:10px}
.miss p{font-size:14px;line-height:1.5}
.lab{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-top:9px}
.stage{padding:6px}
canvas{display:block;width:100%;height:264px}
.side{display:grid;gap:8px;align-content:start}
.sls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 14px}
.sls .wide{grid-column:1/-1}
.reads{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
.reads div{padding:5px 9px;border:1px solid #E6E9F0;border-radius:9px;font-size:12.5px;line-height:1.35;color:#3D4459}
.reads b{display:block;font-weight:600;font-size:15px;color:#0B1020;font-variant-numeric:tabular-nums}
.foot{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;margin-top:10px}
.fb{min-height:8.6em}
@container agx (min-width:480px){.fb{min-height:5.8em}}
@container agx (min-width:720px){.lab{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px}canvas{height:290px}.fb{min-height:4.4em}}`;

  const sl = (k, n, max, c) => `<label class="sl${c ? ' wide' : ''}"><b data-n="${k}">${n}</b><output></output><input type="range" data-in="${k}" min="0" max="${max}" step="1"></label>`;
  const TEMPLATE = `
<div class="wrap"><section class="player" aria-labelledby="agx-title">
  <p class="title" id="agx-title">Roofline Canvas</p>
  <p class="sub">Configure a model and see whether memory or computation limits it.</p>
  <div class="miss"><div class="seg" role="group" aria-label="Mission">${MISSIONS.map((m, i) => `<button type="button" data-mission="${i}">${m.name}</button>`).join('')}</div><p class="goal"></p></div>
  <div class="lab">
    <div class="stage dark"><canvas role="img"></canvas></div>
    <div class="side">
      <div class="seg" role="group" aria-label="Phase"><button type="button" data-phase="prefill">Prefill</button><button type="button" data-phase="decode">Decode</button></div>
      <div class="sls">${sl('model', 'Model', 2, 1)}${sl('precision', 'Weights', 2)}${sl('batch', 'Batch size', BATCH.length - 1)}${sl('tokens', 'Cached tokens', TOKENS.length - 1, 1)}</div>
      <div class="reads"><div data-box>Operations per byte<b data-r="i"></b></div><div data-box>Limited by<b data-r="b"></b></div><div data-box>Time per pass, at least<b data-r="t"></b></div><div data-box>Tokens per second, at most<b data-r="q"></b></div></div>
    </div>
  </div>
  <div class="foot"><div class="fb" aria-live="polite" aria-atomic="true"></div><button type="button" class="btn" data-act="reset">Reset</button></div>
  <p class="note">Theoretical limits from published peak values of an NVIDIA A100 80 GB, not measurements. Real systems are slower. INT8 and INT4 weights are assumed to be calculated in FP16.</p>
</section></div>`;

  class AgenticEdInfRoofline extends HTMLElement {
    constructor() {
      super();
      this._s = { ...START };
      this._mission = 0;
      this._won = [false, false, false];
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>${TEMPLATE}`;
      this.$ = (q) => root.querySelector(q);
      this.$$ = (q) => Array.from(root.querySelectorAll(q));
      root.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('button');
        if (!b) return;
        if (b.dataset.mission) this.setMission(+b.dataset.mission);
        else if (b.dataset.phase) this.configure({ phase: b.dataset.phase });
        else this.reset();
      });
      root.addEventListener('input', (e) => {
        const k = e.target.dataset.in;
        const v = +e.target.value;
        this.configure({ [k]: { model: v, precision: PREC[v] && PREC[v][0], batch: BATCH[v], tokens: TOKENS[v] }[k] });
      });
    }

    connectedCallback() {
      if ('ResizeObserver' in window) { this._ro = new ResizeObserver(() => this._paint()); this._ro.observe(this.$('canvas')); }
      this._pos = null;
      this._render();
    }

    disconnectedCallback() { if (this._ro) this._ro.disconnect(); cancelAnimationFrame(this._raf); }

    /* ---- Public API ---- */
    get state() { return { ...this._s, model: MODELS[this._s.model][0], ...roof(this._s), ridge: RIDGE, mission: this._mission, missions: this._won.slice() }; }

    configure(o) {
      const s = this._s;
      if (o.phase === 'prefill' || o.phase === 'decode') s.phase = o.phase;
      if (MODELS[o.model]) s.model = o.model;
      if (PREC.some((p) => p[0] === o.precision)) s.precision = o.precision;
      if (o.batch >= 1) s.batch = Math.round(o.batch);
      if (o.tokens >= 1) s.tokens = Math.round(o.tokens);
      s.tokens = Math.min(s.tokens, MODELS[s.model][3]);
      const m = MISSIONS[this._mission];
      const now = m.ok(s, roof(s));
      const fresh = now && !this._won[this._mission];
      if (now) this._won[this._mission] = true;
      this._render();
      const ev = (n) => this.dispatchEvent(new CustomEvent(n, { detail: this.state, bubbles: true, composed: true }));
      ev('rooflinechange');
      if (fresh) ev('missioncomplete');
    }

    setMission(i) { if (MISSIONS[i]) { this._mission = i; this._s = { ...START }; this._render(); } }
    reset() { this._won = [false, false, false]; this._s = { ...START }; this._mission = 0; this._render(); }

    /* ---- Internals ---- */
    _render() {
      const s = this._s;
      const r = roof(s);
      const m = MISSIONS[this._mission];
      const met = m.ok(s, r);
      this.$$('[data-mission]').forEach((b) => { const i = +b.dataset.mission; b.setAttribute('aria-pressed', String(i === this._mission)); b.textContent = `${this._won[i] ? '\u2713 ' : ''}${MISSIONS[i].name}`; });
      this.$('.goal').innerHTML = `<b>Mission:</b> ${m.text}`;
      this.$$('[data-phase]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.phase === s.phase)));
      this.$('[data-n="tokens"]').textContent = s.phase === 'decode' ? 'Cached tokens per sequence' : 'Prompt tokens per sequence';
      const near = (l, v) => l.reduce((b, x, i) => (Math.abs(x - v) < Math.abs(l[b] - v) ? i : b), 0);
      const val = { model: [s.model, MODELS[s.model][0]], precision: [PREC.findIndex((p) => p[0] === s.precision), s.precision], batch: [near(BATCH, s.batch), int(s.batch)], tokens: [near(TOKENS, s.tokens), int(s.tokens)] };
      this.$$('[data-in]').forEach((n) => { const [i, t] = val[n.dataset.in]; n.value = i; n.setAttribute('aria-valuetext', t); n.previousElementSibling.textContent = t; });
      const ms = r.time * 1000;
      const set = { i: fmt(r.intensity), b: r.bound === 'memory' ? 'Memory' : 'Computation', t: `${ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${fmt(ms)} ms`}`, q: fmt(r.rate) };
      this.$$('[data-r]').forEach((n) => { n.textContent = set[n.dataset.r]; });

      const fb = this.$('.fb');
      const busy = r.bound === 'memory' ? (100 * r.intensity) / RIDGE : 100;
      const where = r.bound === 'memory' ? `Memory-bound: at most ${busy < 1 ? busy.toFixed(1) : busy.toFixed(0)}% of the peak computation can be used.` : 'Compute-bound: the peak computation is the limit.';
      const advice = r.bound === 'memory' ? 'Fewer bytes per weight or a larger batch can raise the limit.' : 'Fewer tokens to process, for example through prefix caching, can reduce the time.';
      const mem = r.fits ? '' : ` This configuration needs ${(1.1 * r.memory / 1e9).toFixed(0)} GB with a 10% margin, so it does not fit on one GPU with 80 GB.`;
      fb.className = `fb ${met ? 'good' : r.fits ? '' : 'warn'}`;
      fb.innerHTML = met ? `<b>Mission complete.</b> ${m.done} ${where}` : `<b>${where}</b> ${advice}${mem} Hint: ${m.hint}`;
      this.$('canvas').setAttribute('aria-label', `Roofline graph. The workload has ${fmt(r.intensity)} operations per byte and is limited by ${r.bound}. The ridge point is 153 operations per byte.`);
      this._move(r);
    }

    /* Moves the point smoothly in logarithmic coordinates. */
    _move(r) {
      const to = [Math.log10(r.intensity), Math.log10(r.attainable)];
      cancelAnimationFrame(this._raf);
      const still = !this._pos || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (still) { this._pos = to; this._paint(); return; }
      const from = this._pos.slice();
      const t0 = performance.now();
      const go = (t) => {
        const p = Math.min(1, Math.max(0, (t - t0) / 420));
        const e = 1 - (1 - p) ** 3;
        const x = from[0] + (to[0] - from[0]) * e;
        this._pos = p < 1 ? [x, Math.min(Math.log10(F), x + Math.log10(B))] : to;
        this._paint();
        if (p < 1) this._raf = requestAnimationFrame(go);
      };
      this._raf = requestAnimationFrame(go);
    }

    _paint() {
      const c = this.$('canvas');
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (!w || !h || !this._pos) return;
      const d = Math.min(window.devicePixelRatio || 1, 3);
      if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
      const g = c.getContext('2d');
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, w, h);
      const L = 46;
      const R = w - 10;
      const T = 34;
      const Bt = h - 40;
      const x0 = -1; const x1 = 5;      // operations per byte, powers of ten
      const y0 = 11; const y1 = 15;     // operations per second, powers of ten
      const X = (v) => L + ((v - x0) / (x1 - x0)) * (R - L);
      const Y = (v) => Bt - ((v - y0) / (y1 - y0)) * (Bt - T);
      const lr = Math.log10(RIDGE);
      const lf = Math.log10(F);
      const lb = Math.log10(B);
      const text = (s, x, y, col, al = 'left', wt = 600) => { g.font = `${wt} 12px Inter,ui-sans-serif,system-ui,'Segoe UI',Arial,sans-serif`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
      const line = (pts, col, lw, dash) => { g.strokeStyle = col; g.lineWidth = lw; g.setLineDash(dash || []); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]); };
      const area = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
      const left = X(x0);
      const yl = Y(x0 + lb);
      area([[left, Bt], [left, yl], [X(lr), Y(lf)], [X(lr), Bt]], 'rgba(96,165,250,.16)');
      area([[X(lr), Bt], [X(lr), Y(lf)], [R, Y(lf)], [R, Bt]], 'rgba(251,191,36,.13)');
      ['0.1', '1', '10', '100', '1K', '10K', '100K'].forEach((t, i) => { line([[X(x0 + i), Bt], [X(x0 + i), T]], '#222A48', 1); text(t, i === 6 ? R : X(x0 + i), Bt + 13, '#C3C8DC', i === 6 ? 'right' : 'center'); });
      ['0.1T', '1T', '10T', '100T', '1000T'].forEach((t, i) => { line([[L, Y(y0 + i)], [R, Y(y0 + i)]], '#222A48', 1); text(t, L - 5, Y(y0 + i), '#C3C8DC', 'right'); });
      text('Operations per byte', (L + R) / 2, h - 9, '#C3C8DC', 'center');
      text('Operations per second', 4, 12, '#C3C8DC');
      line([[left, yl], [X(lr), Y(lf)]], '#60A5FA', 3);
      line([[X(lr), Y(lf)], [R, Y(lf)]], '#FBBF24', 3);
      line([[X(lr), Y(lf)], [X(lr), Bt]], '#8E97BD', 1.5, [4, 4]);
      text('Memory-bound', X(lr) - 8, Bt - 12, '#93C5FD', 'right');
      text('Compute-bound', X(lr) + 8, Bt - 12, '#FDE68A');
      text('Peak 312T', R, Y(lf) - 13, '#FDE68A', 'right');
      text('Ridge 153', X(lr) - 8, Y(lf) - 13, '#C3C8DC', 'right');
      const px = X(this._pos[0]);
      const py = Y(this._pos[1]);
      line([[px, py], [px, Bt]], 'rgba(255,255,255,.45)', 1.5, [3, 4]);
      g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(px, py, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#F472B6'; g.strokeStyle = '#FFFFFF'; g.lineWidth = 2.5; g.beginPath(); g.arc(px, py, 7.5, 0, Math.PI * 2); g.fill(); g.stroke();
      const tag = this._s.phase === 'decode' ? 'Decode' : 'Prefill';
      if (px < X(lr)) text(tag, Math.max(px - 16, L + 46), py - 13, '#FFFFFF', 'right'); else text(tag, Math.min(px, R - 24), py + 24, '#FFFFFF', 'center');
    }
  }

  window.customElements.define(TAG, AgenticEdInfRoofline);
})();
