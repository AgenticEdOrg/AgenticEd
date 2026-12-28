/*!
 * inf-sampling-lab.js
 * AgenticEd Academy - LLM Inference, Lesson 4: Autoregressive Decoding and Sampling
 *
 * <agenticed-inf-sampling-lab>
 * "Be the Sampler": a probability wheel for the first output token of GPT-2. Three sliders set the
 * temperature, top-k and top-p; the wedges and bars reshape; each draw spins the wheel.
 *
 * Data: the five most likely next tokens of openai-community/gpt2 after "Write a birthday wish for
 * my friend" at T = 1, as measured in Lesson 1. The other 50,252 tokens share the remaining 66.66%.
 *
 * What is exact and what is estimated (the widget states this at all times):
 *   - Top-k between 1 and 5: exact at every temperature. Only listed tokens remain, and
 *     p_i(T) is proportional to p_i^(1/T), so the unlisted logits are not needed.
 *   - Top-k off, T = 1, nucleus inside the five tokens (or top-p = 1): exact.
 *   - Top-k off, T other than 1: estimate. The remaining 66.66% is treated as 50,252 equally likely
 *     tokens, because their individual logits are not part of this data set.
 *   - Nucleus reaching past the five tokens: estimate. The kept share of the other tokens is p minus
 *     the share of the five.
 *
 * Filter order: temperature, top-k, top-p, renormalize (as in Hugging Face Transformers).
 * Draws use a seeded generator (seed 42), so Reset repeats the same sequence of random numbers.
 *
 * Stack: Vanilla JS + Canvas 2D inside Shadow DOM. No frameworks, no external libraries, no build step.
 *
 * Embed (two lines):
 *   <script src="/animations/inf-sampling-lab.js" defer></script>
 *   <agenticed-inf-sampling-lab></agenticed-inf-sampling-lab>
 *
 * Optional CSS custom properties: --agx-font-heading, --agx-font-body, --agx-controls-position.
 * Public API: configure({ temperature, topK, topP }), draw(), drawMany(n), reset(), state.
 *   topK: 1 to 5, or 0 for off.
 * Events (bubble, composed): settingschange, draw. detail: state.
 *
 * Accessibility: native buttons and range inputs; every wedge is repeated as a text row; one polite
 * live region reports each draw; reduced motion removes the spin.
 * Layout: wheel beside the rows from 720px, stacked below. Smallest text 12px.
 */
(() => {
  'use strict';

  const TAG = 'agenticed-inf-sampling-lab';
  if (typeof window === 'undefined' || !window.customElements || window.customElements.get(TAG)) return;

  const TOKENS = [
    { t: "'.'", p: 0.1146, c: '#A78BFA' },
    { t: "','", p: 0.1046, c: '#38BDF8' },
    { t: "' and'", p: 0.0595, c: '#2DD4BF' },
    { t: "' who'", p: 0.0311, c: '#FBBF24' },
    { t: "'!'", p: 0.0236, c: '#F472B6' },
  ];
  const OTHER_N = 50252;
  const OTHER = { t: 'Other tokens (50,252)', short: 'Other', p: 1 - TOKENS.reduce((a, x) => a + x.p, 0), c: '#64708F' };
  const ALL = TOKENS.concat(OTHER);
  const SEED = 42;
  const PRESETS = [
    { n: 'Unfiltered', s: { temperature: 1, topK: 0, topP: 1 } },
    { n: 'Top-k 5', s: { temperature: 1, topK: 5, topP: 1 } },
    { n: 'Top-p 0.3', s: { temperature: 1, topK: 0, topP: 0.3 } },
    { n: 'Greedy', s: { temperature: 1, topK: 1, topP: 1 } },
  ];
  const EPS = 1e-9;
  const pct = (x) => `${(100 * x).toFixed(2)}%`;

  /* Distribution after temperature, top-k, top-p and renormalization. */
  function distribution({ temperature: T, topK, topP }) {
    const w = TOKENS.map((x) => x.p ** (1 / T));
    w.push(topK ? 0 : OTHER_N * (OTHER.p / OTHER_N) ** (1 / T));
    if (topK) for (let i = topK; i < 5; i += 1) w[i] = 0;
    let sum = w.reduce((a, b) => a + b, 0);
    let q = w.map((x) => x / sum);
    let reason = '';
    if (!topK && T !== 1) reason = 'The other 50,252 tokens are treated as equally likely, because their logits are not in this data set.';
    if (topP < 1) {
      let cum = 0;
      const kept = q.map(() => 0);
      for (let i = 0; i < 5 && cum < topP - EPS; i += 1) { kept[i] = q[i]; cum += q[i]; }
      if (q[5] > 0 && cum < topP - EPS) {
        kept[5] = Math.min(q[5], topP - cum);
        if (!reason) reason = 'The nucleus extends past the five listed tokens, so the kept share of the others is approximate.';
      }
      sum = kept.reduce((a, b) => a + b, 0);
      q = kept.map((x) => x / sum);
    }
    return { q, reason };
  }

  function generator(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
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
.seg{margin-top:10px}
.lab{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin-top:10px}
.stage{display:flex;flex-direction:column;align-items:center;padding:10px}
canvas{display:block;width:210px;height:222px}
.basis{width:100%;min-height:2.9em;font-size:12.5px;line-height:1.45;color:#C3C8DC;text-align:center}
.basis b{color:#6EE7B7}.basis.est b{color:#FCD34D}
.rows{display:grid;gap:3px}
.row{display:grid;grid-template-columns:12px minmax(62px,auto) minmax(0,1fr) 58px 62px;gap:0 8px;align-items:center;min-height:30px;padding:2px 4px;border-radius:8px;font-size:13px;line-height:1.3}
.row.hit{background:#F1ECFE}
.row i{width:12px;height:12px;border-radius:3px}
.row code{font-family:var(--mono);font-weight:600;font-size:13px;white-space:pre}
.row .bar{position:relative;height:12px;border-radius:3px;background:#EEF0F6;overflow:hidden}
.row .bar span{position:absolute;inset:0 auto 0 0;border-radius:3px;transition:width .35s ease}
.row .p,.row .o{text-align:right;font-variant-numeric:tabular-nums}
.row .p{font-weight:600}
.row .o{font-size:12.5px;color:#3D4459}
.row.cut code,.row.cut .p{color:#5B6178;font-weight:400}
.row.cut code{text-decoration:line-through}
.row.cut i{background:#C3C8D6!important}
.row.head{min-height:0;font-size:12px;color:#3D4459}
.row.head .p,.row.head .o{font-weight:400;font-size:12px}
.row.other{grid-template-columns:12px minmax(0,1fr) 58px 62px}
.row.other .bar{grid-column:2/5;grid-row:2;height:8px}
.sls{display:grid;grid-template-columns:minmax(0,1fr);gap:2px 18px;margin-top:8px}
.ctl{position:var(--agx-controls-position,sticky);bottom:0;z-index:2;margin:8px -12px 0;padding:10px 12px;border-top:1px solid #E6E9F0;background:#FFFFFF;border-radius:0 0 15px 15px}
.btns{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.live{min-height:4.35em;margin-top:8px;padding-right:104px;font-size:14px;line-height:1.45}
.live b{font-weight:600}
@container agx (min-width:480px){
  .ctl{margin:8px -18px 0;padding:12px 18px}
  .sls{grid-template-columns:repeat(3,minmax(0,1fr))}
  .btns{grid-template-columns:auto auto auto;justify-content:start}
  .live{min-height:2.9em;padding-right:0}
}
@container agx (min-width:720px){
  .lab{grid-template-columns:270px minmax(0,1fr);gap:18px;align-items:center}
  canvas{width:236px;height:248px}
  .basis{min-height:4.35em}
  .ctl{margin:10px -20px 0;padding:12px 20px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:18px;align-items:center}
  .live{margin:0}
}`;

  const TEMPLATE = `
<div class="wrap"><section class="player" aria-labelledby="agx-title">
  <p class="title" id="agx-title">Be the Sampler</p>
  <p class="sub">The first output token of GPT-2 after \u201CWrite a birthday wish for my friend\u201D.</p>
  <div class="seg" role="group" aria-label="Presets">${PRESETS.map((x, i) => `<button type="button" data-preset="${i}">${x.n}</button>`).join('')}</div>
  <div class="lab">
    <div class="stage dark"><canvas role="img" aria-label="Probability wheel. The rows beside it list every wedge."></canvas><p class="basis"></p></div>
    <div>
      <div class="rows">
        <div class="row head"><span></span><span>Token</span><span></span><span class="p">Probability</span><span class="o">Drawn</span></div>
        ${ALL.map((x, i) => `<div class="row${i === 5 ? ' other' : ''}" data-row="${i}"><i style="background:${x.c}"></i>${i === 5 ? `<span>${x.t}</span>` : `<code>${x.t}</code>`}${i === 5 ? '' : `<div class="bar"><span style="background:${x.c}"></span></div>`}<span class="p"></span><span class="o"></span>${i === 5 ? `<div class="bar"><span style="background:${x.c}"></span></div>` : ''}</div>`).join('')}
      </div>
    </div>
  </div>
  <div class="sls">
    <label class="sl"><b>Temperature</b><output></output><input type="range" data-in="temperature" min="0.2" max="2" step="0.1"></label>
    <label class="sl"><b>Top-k</b><output></output><input type="range" data-in="topK" min="1" max="6" step="1"></label>
    <label class="sl"><b>Top-p</b><output></output><input type="range" data-in="topP" min="0.05" max="1" step="0.05"></label>
  </div>
  <div class="ctl">
    <div class="btns" role="group" aria-label="Draw controls">
      <button type="button" class="btn btn--primary" data-act="draw">Draw token</button>
      <button type="button" class="btn" data-act="many">Draw 100</button>
      <button type="button" class="btn" data-act="reset">Reset</button>
    </div>
    <p class="live" aria-live="polite"></p>
  </div>
</section></div>`;

  class AgenticEdInfSamplingLab extends HTMLElement {
    constructor() {
      super();
      this._s = { temperature: 1, topK: 0, topP: 1 };
      this._mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>${TEMPLATE}`;
      this.$ = (q) => root.querySelector(q);
      this.$$ = (q) => Array.from(root.querySelectorAll(q));
      this._clear();
      root.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('button');
        if (!b) return;
        if (b.dataset.preset) this.configure(PRESETS[+b.dataset.preset].s);
        else if (b.dataset.act === 'draw') this.draw();
        else if (b.dataset.act === 'many') this.drawMany(100);
        else this.reset();
      });
      root.addEventListener('input', (e) => {
        const k = e.target.dataset && e.target.dataset.in;
        if (!k) return;
        const v = Number(e.target.value);
        this.configure({ [k]: k === 'topK' ? v % 6 : v });
      });
    }

    connectedCallback() {
      if ('ResizeObserver' in window) { this._ro = new ResizeObserver(() => this._paint()); this._ro.observe(this.$('canvas')); }
      this._render();
      this._say('', 'Set the sliders, then draw a token.');
    }

    disconnectedCallback() { cancelAnimationFrame(this._raf); clearTimeout(this._late); if (this._ro) this._ro.disconnect(); }

    /* ---- Public API ---- */
    get state() { const d = distribution(this._s); return { ...this._s, probabilities: d.q, exact: !d.reason, counts: this._counts.slice(), draws: this._n, last: this._last }; }

    configure(o) {
      const c = (v, a, b) => Math.min(b, Math.max(a, Number(v)));
      if (o.temperature !== undefined) this._s.temperature = Math.round(c(o.temperature, 0.2, 2) * 10) / 10;
      if (o.topK !== undefined) this._s.topK = Math.round(c(o.topK, 0, 5));
      if (o.topP !== undefined) this._s.topP = Math.round(c(o.topP, 0.05, 1) * 100) / 100;
      this._stop();
      this._clear();
      this._render();
      this._say('', 'Settings changed. The draw count starts again.');
      this.dispatchEvent(new CustomEvent('settingschange', { detail: this.state, bubbles: true, composed: true }));
    }

    draw() {
      this._stop();
      const { i, u } = this._pick();
      const from = this._rot;
      // The pointer is at the top of the wheel. Turn until the drawn position u is under it.
      const full = Math.PI * 2;
      let to = -Math.PI / 2 - u * full;
      while (to < from + full * 2) to += full;
      this._show(i, u);
      if (this._mq && this._mq.matches) { this._rot = to % full; this._paint(); return; }
      const t0 = performance.now();
      const end = () => { cancelAnimationFrame(this._raf); clearTimeout(this._late); this._end = null; this._rot = to % full; this._paint(); };
      this._end = end;
      const tick = () => {
        const k = Math.min(1, (performance.now() - t0) / 1300);
        this._rot = from + (to - from) * (1 - (1 - k) ** 4);
        if (k >= 1) { end(); return; }
        this._paint();
        this._raf = requestAnimationFrame(tick);
      };
      this._raf = requestAnimationFrame(tick);
      this._late = setTimeout(end, 1500);
    }

    drawMany(n) {
      this._stop();
      let r;
      for (let k = 0; k < n; k += 1) r = this._pick();
      this._show(r.i, r.u, n);
      this._rot = -Math.PI / 2 - r.u * Math.PI * 2;
      this._paint();
    }

    reset() { this._stop(); this.configure({ temperature: 1, topK: 0, topP: 1 }); this._say('', 'Reset. The random numbers start again from seed 42.'); }

    /* ---- Internals ---- */
    _clear() { this._rng = generator(SEED); this._counts = [0, 0, 0, 0, 0, 0]; this._n = 0; this._last = null; this._rot = -Math.PI / 2; }

    _stop() { if (this._end) this._end(); }

    _pick() {
      const { q } = distribution(this._s);
      const u = this._rng();
      let c = 0;
      let i = 0;
      for (let k = 0; k < 6; k += 1) { if (q[k] > 0) i = k; c += q[k]; if (u < c) break; }
      this._counts[i] += 1; this._n += 1; this._last = i;
      return { i, u };
    }

    _show(i, u, many) {
      this._render();
      const name = i === 5 ? 'one of the other 50,252 tokens' : TOKENS[i].t;
      this._say(many ? `${many} tokens drawn.` : `Draw ${this._n}: ${name}.`,
        many ? `${this._n} draws in total. Observed shares move towards the probabilities as the count grows.` : `The random number ${u.toFixed(4)} falls inside this wedge.`);
      this.dispatchEvent(new CustomEvent('draw', { detail: this.state, bubbles: true, composed: true }));
    }

    _say(b, t) {
      const el = this.$('.live');
      el.textContent = '';
      if (b) { const x = document.createElement('b'); x.textContent = `${b} `; el.appendChild(x); }
      el.appendChild(document.createTextNode(t));
    }

    _render() {
      const s = this._s;
      const { q, reason } = distribution(s);
      const val = { temperature: s.temperature.toFixed(1), topK: s.topK ? String(s.topK) : 'Off', topP: s.topP < 1 ? s.topP.toFixed(2) : 'Off (1.00)' };
      this.$$('[data-in]').forEach((n) => {
        const k = n.dataset.in;
        n.value = k === 'topK' ? (s.topK || 6) : s[k];
        n.setAttribute('aria-valuetext', val[k]);
        n.previousElementSibling.textContent = val[k];
      });
      this.$$('[data-preset]').forEach((b) => {
        const x = PRESETS[+b.dataset.preset].s;
        b.setAttribute('aria-pressed', String(Object.keys(x).every((k) => x[k] === s[k])));
      });
      this.$$('[data-row]').forEach((r) => {
        const i = +r.dataset.row;
        r.classList.toggle('cut', !q[i]);
        r.classList.toggle('hit', this._last === i);
        r.querySelector('.bar span').style.width = `${100 * q[i]}%`;
        r.querySelector('.p').textContent = q[i] ? pct(q[i]) : 'Removed';
        r.querySelector('.o').textContent = this._n ? `${this._counts[i]} of ${this._n}` : '\u2013';
      });
      const b = this.$('.basis');
      b.className = `basis${reason ? ' est' : ''}`;
      b.innerHTML = reason ? `<b>Estimate.</b> ${reason}` : '<b>Exact.</b> Calculated from the measured probabilities.';
      this._paint();
    }

    _paint() {
      const c = this.$('canvas');
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (!w || !h) return;
      const r = Math.min(window.devicePixelRatio || 1, 3);
      if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
      const g = c.getContext('2d');
      g.setTransform(r, 0, 0, r, 0, 0);
      g.clearRect(0, 0, w, h);
      const cx = w / 2;
      const R = w / 2 - 6;
      const cy = h - R - 4;
      const { q } = distribution(this._s);
      let a = this._rot;
      q.forEach((x, i) => {
        if (!x) return;
        const b = a + x * Math.PI * 2;
        g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a, b); g.closePath();
        g.fillStyle = ALL[i].c; g.fill();
        if (x < 0.9999) { g.strokeStyle = '#0E1224'; g.lineWidth = 2; g.stroke(); }
        if (x > 0.055) {
          const m = (a + b) / 2;
          g.fillStyle = i === 5 ? '#FFFFFF' : '#0B1020';
          g.font = '600 13px ui-monospace,Consolas,Menlo,monospace';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(i === 5 ? 'Other' : ALL[i].t, cx + Math.cos(m) * R * 0.7, cy + Math.sin(m) * R * 0.7);
        }
        a = b;
      });
      g.beginPath(); g.arc(cx, cy, R * 0.2, 0, Math.PI * 2); g.fillStyle = '#0E1224'; g.fill();
      g.beginPath(); g.moveTo(cx - 9, 1); g.lineTo(cx + 9, 1); g.lineTo(cx, 19); g.closePath();
      g.fillStyle = '#FFFFFF'; g.fill(); g.strokeStyle = '#0E1224'; g.lineWidth = 2; g.stroke();
    }
  }

  window.customElements.define(TAG, AgenticEdInfSamplingLab);
})();
