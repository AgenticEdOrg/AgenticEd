/*!
 * inf-precision-microscope.js
 * AgenticEd Academy - LLM Inference, Lesson 6: Quantization
 *
 * <agenticed-inf-precision-microscope>
 * Two views. "Microscope": drag a weight along a number line and watch it, and a grid of twelve
 * weights, snap to the levels of FP16, INT8 or INT4. A lens magnifies the neighbouring levels.
 * "Deployment scenario": a short branching exercise on memory, latency and quality.
 *
 * Arithmetic (one scale factor for the whole grid):
 *   symmetric   s = max|x| / 127 (INT8) or / 7 (INT4), z = 0
 *   asymmetric  s = (max - min) / 255 or / 15, z = round(-min / s), range extended to include 0
 *   restored    s x (q - z), error |restored - x|
 *   FP16        nearest value with a 10-bit mantissa; it needs no scale factor
 * The twelve weights are illustrative. The scenario uses Llama 3.1 8B (8,030,261,248 parameters,
 * 131,072 bytes of FP16 KV cache per token) with a 10% margin; its accuracy figures are illustrative.
 *
 * Stack: Vanilla JS + Canvas 2D inside Shadow DOM. No frameworks, no external libraries.
 *
 * Embed (two lines):
 *   <script src="/animations/inf-precision-microscope.js" defer></script>
 *   <agenticed-inf-precision-microscope></agenticed-inf-precision-microscope>
 *
 * Optional CSS custom properties: --agx-font-heading, --agx-font-body.
 * Public API: configure({ format, scheme, selected, value }), view = 'microscope' | 'scenario',
 *   choose(index), reset(), state.
 * Events (bubble, composed): quantize, scenariochoice. detail: state.
 *
 * Accessibility: a native range input moves the weight; dragging the canvas is optional. Grid cells
 * and choices are buttons; one polite live region reports the result.
 * Layout: number line beside the readings from 720px, stacked below. Smallest text 12px.
 */
(() => {
  'use strict';

  const TAG = 'agenticed-inf-precision-microscope';
  if (typeof window === 'undefined' || !window.customElements || window.customElements.get(TAG)) return;

  const GRID = [0.30, -0.72, 0.05, 0.91, -0.18, 0.44, -0.36, 0.12, -0.55, 0.67, -0.08, 0.23];
  const FORMATS = ['FP16', 'INT8', 'INT4'];

  const f16step = (x) => 2 ** (Math.max(-14, Math.floor(Math.log2(Math.max(Math.abs(x), 1e-12)))) - 10);
  const num = (x, d) => x.toFixed(d).replace('-', '\u2212');

  /* Quantizer for the whole grid: level(x), restore(q), spacing near x. */
  function quantizer(values, format, scheme) {
    if (format === 'FP16') {
      return { s: null, z: null, level: () => null, value: (x) => { const st = f16step(x); return Math.round(x / st) * st; }, step: f16step, near: (x, k) => { const st = f16step(x); return (Math.round(x / st) + k) * st; } };
    }
    const bits = format === 'INT8' ? 8 : 4;
    let s;
    let z = 0;
    let lo;
    let hi;
    if (scheme === 'symmetric') {
      hi = 2 ** (bits - 1) - 1; lo = -hi;
      s = Math.max(...values.map(Math.abs), 1e-9) / hi;
    } else {
      lo = 0; hi = 2 ** bits - 1;
      const min = Math.min(0, ...values);
      s = Math.max((Math.max(0, ...values) - min) / hi, 1e-9);
      z = Math.round(-min / s);
    }
    const level = (x) => Math.min(hi, Math.max(lo, Math.round(x / s) + z));
    return { s, z, lo, hi, level, value: (x) => (level(x) - z) * s, step: () => s, near: (x, k) => { const q = level(x) + k; return q < lo || q > hi ? null : (q - z) * s; } };
  }

  /* Scenario: sizes in GB with a 10% margin. */
  const W = { FP16: 16.060522496, INT8: 8.030261248, INT4: 4.015130624 };
  const need = (p, users) => 1.1 * (W[p] + users * 1.073741824);
  const gb = (x) => `${x.toFixed(2)} GB`;
  const SCENES = {
    start: {
      title: 'Decision 1 of 2: choose a precision',
      text: 'A team serves Llama 3.1 8B on a GPU with 12 GB. Two users are active at once, with 8,192 tokens each. In the team\u2019s own test, INT8 lost 0.4 points of accuracy and INT4 lost 2.1 points. The release limit is 1 point.',
      options: ['FP16', 'INT8', 'INT4'].map((p) => ({
        name: `Deploy in ${p}`,
        meters: [[`Memory: ${gb(need(p, 2))}`, need(p, 2) <= 12], [`Read per token: ${gb(W[p])}`, p !== 'FP16'], [{ FP16: 'Quality: reference', INT8: 'Quality: \u22120.4 points', INT4: 'Quality: \u22122.1 points' }[p], p !== 'INT4']],
        ok: p === 'INT8',
        text: { FP16: 'FP16 needs more memory than the GPU has, so the server stops with an out-of-memory error. Quality does not matter if the model cannot run.', INT8: 'INT8 fits, reads half as many bytes per token as FP16, and stays within the quality limit. It is the highest precision that fits.', INT4: 'INT4 leaves the most memory free and reads the fewest bytes, but its measured loss is above the release limit. A saving that breaks a requirement is not a saving.' }[p],
        next: p === 'INT8' ? 'grow' : null,
      })),
    },
    grow: {
      title: 'Decision 2 of 2: demand doubles',
      text: `Four users are now active at once. INT8 needs ${gb(need('INT8', 4))}, which is more than the GPU has. The quality limit is still 1 point.`,
      options: [
        { name: 'Keep INT8 and queue users beyond two', ok: true, next: 'end', meters: [[`Memory: ${gb(need('INT8', 2))}`, true], ['Latency: users wait in a queue', false], ['Quality: \u22120.4 points', true]], text: 'This is valid without new hardware. The cost moves to the users in the queue, whose time to first token rises.' },
        { name: 'Switch to INT4 now', ok: false, next: null, meters: [[`Memory: ${gb(need('INT4', 4))}`, true], [`Read per token: ${gb(W.INT4)}`, true], ['Quality: \u22122.1 points', false]], text: 'INT4 fits four users, but it still breaks the quality limit. A finer granularity or a method such as GPTQ or AWQ may recover the loss. The new version must be measured before release.' },
        { name: 'Move INT8 to a GPU with 16 GB', ok: true, next: 'end', meters: [[`Memory: ${gb(need('INT8', 4))}`, true], [`Read per token: ${gb(W.INT8)}`, true], ['Quality: \u22120.4 points', true]], text: 'This meets every requirement. The cost is a larger GPU, so the team should confirm that the higher demand will last.' },
      ],
    },
  };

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
.tabs{margin-top:10px}
.lab{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-top:10px}
.stage{padding:8px 6px 6px;touch-action:pan-y;cursor:ew-resize}
canvas{display:block;width:100%;height:206px}
.opts{display:grid;gap:8px}
.weight{margin-top:6px}
.reads{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
.reads div{padding:5px 10px;border:1px solid #E6E9F0;border-radius:9px;font-size:12.5px;line-height:1.35;color:#3D4459}
.reads b{display:block;font-weight:600;font-size:15px;color:#0B1020;font-variant-numeric:tabular-nums}
.gridh{margin-top:12px;font-size:13px;line-height:1.4;color:#3D4459}
.gridh b{color:#0B1020;font-weight:600}
.cells{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin-top:6px}
.cell{min-height:46px;margin:0;padding:4px 2px;border:1.5px solid transparent;border-radius:8px;color:#0B1020;font:inherit;font-size:12.5px;line-height:1.3;text-align:center;font-variant-numeric:tabular-nums;cursor:pointer;transition:background-color .25s ease}
.cell b{display:block;font-weight:600;font-size:13.5px}
.cell[aria-pressed="true"]{border-color:#0B1020}
.foot{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;margin-top:10px}
.fb{min-height:7.2em}
.scene{margin-top:12px}
.scene h3{font-family:var(--agx-font-heading);font-weight:600;font-size:17px;line-height:1.3}
.scene>p{margin-top:4px;font-size:14.5px;line-height:1.55}
.choices{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:10px}
.choice{display:flex;flex-direction:column;gap:5px;min-height:52px;margin:0;padding:11px 13px;border:1.5px solid #C3C8D6;border-radius:12px;background:#FFFFFF;color:#0B1020;font:inherit;text-align:left;cursor:pointer}
.choice:hover{border-color:#8B5CF6}
.choice strong{font-family:var(--agx-font-heading);font-weight:600;font-size:15.5px;line-height:1.3}
.choice span{font-size:13px;line-height:1.4;color:#3D4459}
.choice .good{color:#065F46}.choice .bad{color:#991B1B}
.choice .good::before{content:"\\2713\\00a0"}.choice .bad::before{content:"\\2717\\00a0"}
.choice.is-ok{border-color:#047857;background:#F0FDF7}
.choice.is-no{border-color:#B91C1C;background:#FEF6F6}
@container agx (min-width:480px){.cells{grid-template-columns:repeat(6,minmax(0,1fr))}.fb{min-height:4.4em}}
@container agx (min-width:720px){
  .lab{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:16px}
  .cells{grid-template-columns:repeat(12,minmax(0,1fr))}
  .choices{grid-template-columns:repeat(3,minmax(0,1fr))}
  .choice{min-height:128px}
}`;

  const TEMPLATE = `
<div class="wrap"><section class="player" aria-labelledby="agx-title">
  <p class="title" id="agx-title">Precision Microscope</p>
  <p class="sub">Move a weight and watch it snap to the levels of a number format.</p>
  <div class="seg tabs" role="group" aria-label="View"><button type="button" data-view="microscope">Microscope</button><button type="button" data-view="scenario">Deployment scenario</button></div>
  <div data-pane="microscope">
    <div class="lab">
      <div>
        <div class="stage dark"><canvas role="img" aria-label="Number line with the levels of the format and a magnified view around the selected weight."></canvas></div>
        <label class="sl weight"><b>Selected weight</b><output></output><input type="range" min="-1" max="1" step="0.01"></label>
      </div>
      <div class="opts">
        <div class="seg" role="group" aria-label="Number format">${FORMATS.map((f) => `<button type="button" data-format="${f}">${f}</button>`).join('')}</div>
        <div class="seg" role="group" aria-label="Scheme"><button type="button" data-scheme="symmetric">Symmetric</button><button type="button" data-scheme="asymmetric">Asymmetric</button></div>
        <div class="reads">
          <div data-box>Scale factor<b data-r="s"></b></div><div data-box>Zero-point<b data-r="z"></b></div>
          <div data-box>Stored level<b data-r="q"></b></div><div data-box>Restored value<b data-r="v"></b></div>
          <div data-box>Rounding error<b data-r="e"></b></div><div data-box>Grid average error<b data-r="m"></b></div>
        </div>
      </div>
    </div>
    <p class="gridh"><b>Weight grid.</b> Select a cell to move that weight. Upper value: original. Lower value: restored. Darker cells have larger errors.</p>
    <div class="cells" role="group" aria-label="Weights that share one scale factor">${GRID.map((_, i) => `<button type="button" class="cell" data-cell="${i}"><b></b><span></span></button>`).join('')}</div>
  </div>
  <div data-pane="scenario" hidden><div class="scene"></div></div>
  <div class="foot"><div class="fb" aria-live="polite" aria-atomic="true"></div><button type="button" class="btn" data-act="reset">Reset</button></div>
  <p class="note"></p>
</section></div>`;

  class AgenticEdInfPrecisionMicroscope extends HTMLElement {
    constructor() {
      super();
      this._init();
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>${TEMPLATE}`;
      this.$ = (q) => root.querySelector(q);
      this.$$ = (q) => Array.from(root.querySelectorAll(q));
      root.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if (d.view) this.view = d.view;
        else if (d.format) this.configure({ format: d.format });
        else if (d.scheme) this.configure({ scheme: d.scheme });
        else if (d.cell) this.configure({ selected: +d.cell });
        else if (d.choice) this.choose(+d.choice);
        else if (d.act === 'next') { this._scene = this._next; this._pick = null; this._next = null; this._render(); this.$('.scene h3').focus(); }
        else this.reset();
      });
      root.addEventListener('input', (e) => { if (e.target.type === 'range') this.configure({ value: +e.target.value }); });
      const st = this.$('.stage');
      let on = false;
      const move = (e) => {
        const r = this.$('canvas').getBoundingClientRect();
        this.configure({ value: -1 + (2 * (e.clientX - r.left - 16)) / (r.width - 32) });
      };
      st.addEventListener('pointerdown', (e) => { on = true; st.setPointerCapture(e.pointerId); move(e); });
      st.addEventListener('pointermove', (e) => { if (on) move(e); });
      ['pointerup', 'pointercancel'].forEach((n) => st.addEventListener(n, () => { on = false; }));
    }

    _init() { this._w = GRID.slice(); this._i = 0; this._f = 'INT4'; this._sc = 'symmetric'; this._view = this._view || 'microscope'; this._scene = 'start'; this._pick = null; this._next = null; }

    connectedCallback() {
      if ('ResizeObserver' in window) { this._ro = new ResizeObserver(() => this._paint()); this._ro.observe(this.$('canvas')); }
      this._render();
    }

    disconnectedCallback() { if (this._ro) this._ro.disconnect(); }

    /* ---- Public API ---- */
    get view() { return this._view; }
    set view(v) { if (v === 'microscope' || v === 'scenario') { this._view = v; this._render(); } }

    get state() {
      const q = quantizer(this._w, this._f, this._sc);
      const x = this._w[this._i];
      return { view: this._view, format: this._f, scheme: this._sc, weights: this._w.slice(), selected: this._i, scale: q.s, zeroPoint: q.z, level: q.level(x), restored: q.value(x), error: Math.abs(q.value(x) - x), scene: this._scene, choice: this._pick };
    }

    configure(o) {
      if (FORMATS.includes(o.format)) this._f = o.format;
      if (o.scheme === 'symmetric' || o.scheme === 'asymmetric') this._sc = o.scheme;
      if (o.selected >= 0 && o.selected < GRID.length) this._i = Math.round(o.selected);
      if (o.value !== undefined) this._w[this._i] = Math.round(Math.min(1, Math.max(-1, Number(o.value))) * 100) / 100;
      this._render();
      this.dispatchEvent(new CustomEvent('quantize', { detail: this.state, bubbles: true, composed: true }));
    }

    choose(i) {
      const opt = SCENES[this._scene] && SCENES[this._scene].options[i];
      if (!opt) return;
      this._pick = i;
      this._next = opt.next;
      this._render();
      this.dispatchEvent(new CustomEvent('scenariochoice', { detail: this.state, bubbles: true, composed: true }));
    }

    reset() { this._init(); this._render(); }

    /* ---- Internals ---- */
    _render() {
      const scen = this._view === 'scenario';
      this.$$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === this._view)));
      this.$$('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== this._view; });
      this.$('.note').textContent = scen
        ? 'Memory includes weights, an FP16 KV cache and the 10% margin from Lesson 5. The accuracy figures are illustrative.'
        : 'The twelve weights are illustrative and share one scale factor. FP16 stores each value directly and needs none.';
      if (scen) this._scenario(); else this._micro();
    }

    _micro() {
      const q = quantizer(this._w, this._f, this._sc);
      const x = this._w[this._i];
      const v = q.value(x);
      const err = this._w.map((w) => Math.abs(q.value(w) - w));
      const avg = err.reduce((a, b) => a + b, 0) / err.length;
      const fp = this._f === 'FP16';
      const d = this._f === 'INT4' ? 4 : 6;
      this.$$('[data-format]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.format === this._f)));
      this.$$('[data-scheme]').forEach((b) => { b.setAttribute('aria-pressed', String(!fp && b.dataset.scheme === this._sc)); b.disabled = fp; });
      const set = { s: fp ? 'None' : num(q.s, 6), z: fp ? 'None' : String(q.z), q: fp ? 'Direct' : num(q.level(x), 0), v: num(v, 6), e: num(err[this._i], 6), m: num(avg, 6) };
      this.$$('[data-r]').forEach((n) => { n.textContent = set[n.dataset.r]; });
      const r = this.$('input[type=range]');
      r.value = x;
      r.setAttribute('aria-valuetext', `${num(x, 2)}, restored as ${num(v, 4)}`);
      r.previousElementSibling.textContent = num(x, 2);
      this.$$('[data-cell]').forEach((c) => {
        const i = +c.dataset.cell;
        c.setAttribute('aria-pressed', String(i === this._i));
        c.querySelector('b').textContent = num(this._w[i], 2);
        c.querySelector('span').textContent = num(q.value(this._w[i]), 3);
        c.style.backgroundColor = `rgba(244,114,182,${(0.08 + Math.min(1, err[i] / 0.0715) * 0.62).toFixed(2)})`;
        c.setAttribute('aria-label', `Weight ${num(this._w[i], 2)}, restored as ${num(q.value(this._w[i]), 3)}`);
      });
      const fb = this.$('.fb');
      fb.className = 'fb';
      if (fp) fb.innerHTML = `<b>FP16 stores ${num(x, 2)} as ${num(v, 6)}.</b> The error is ${num(err[this._i], 6)}. The distance between neighbouring values depends on the size of the number, so small weights are stored more precisely.`;
      else {
        const big = this._sc === 'symmetric' ? this._w.reduce((a, w) => (Math.abs(w) > Math.abs(a) ? w : a), 0) : null;
        const head = `${num(x, 2)} is stored as level ${num(q.level(x), 0)} and restored as ${num(v, d)}.`;
        const cause = big !== null ? `The largest weight, ${num(big, 2)}, sets the scale factor for all twelve.` : `The range from ${num(Math.min(0, ...this._w), 2)} to ${num(Math.max(0, ...this._w), 2)} sets the scale factor.`;
        fb.innerHTML = `<b>${head}</b> The error is ${num(err[this._i], d)}, within the limit of ${num(q.s / 2, d)}. ${cause}${x !== 0 && v === 0 ? ' This weight has been rounded to zero.' : ''}`;
      }
      this._paint();
    }

    _scenario() {
      const box = this.$('.scene');
      const fb = this.$('.fb');
      if (this._scene === 'end') {
        box.innerHTML = '<h3 tabindex="-1">Scenario complete</h3><p>Both decisions followed the same order. Check that the configuration fits in memory, confirm that quality stays within the limit, and then compare latency and cost.</p>';
        fb.className = 'fb good';
        fb.innerHTML = '<b>All requirements met.</b> Select Reset to try the other options.';
        return;
      }
      const s = SCENES[this._scene];
      box.innerHTML = `<h3 tabindex="-1">${s.title}</h3><p>${s.text}</p><div class="choices">${s.options.map((o, i) => {
        const on = this._pick === i;
        return `<button type="button" class="choice${on ? (o.ok ? ' is-ok' : ' is-no') : ''}" data-choice="${i}" aria-pressed="${on}"><strong>${o.name}</strong>${on ? o.meters.map(([t, ok]) => `<span class="${ok ? 'good' : 'bad'}">${t}</span>`).join('') : ''}</button>`;
      }).join('')}</div>`;
      if (this._pick === null) { fb.className = 'fb'; fb.innerHTML = '<b>Select an option</b> to see its memory, latency and quality.'; return; }
      const o = s.options[this._pick];
      fb.className = `fb ${o.ok ? 'good' : 'bad'}`;
      fb.innerHTML = `<b>${o.ok ? 'Valid choice.' : 'Requirement not met.'}</b> ${o.text}${o.next ? ` <button type="button" class="btn" data-act="next" style="display:block;margin-top:8px">${o.next === 'end' ? 'Finish' : 'Next decision'}</button>` : ' Select another option.'}`;
      const c = this.$(`[data-choice="${this._pick}"]`);
      if (c) c.focus({ preventScroll: true });
    }

    _paint() {
      if (this._view !== 'microscope') return;
      const c = this.$('canvas');
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (!w || !h) return;
      const r = Math.min(window.devicePixelRatio || 1, 3);
      if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
      const g = c.getContext('2d');
      g.setTransform(r, 0, 0, r, 0, 0);
      g.clearRect(0, 0, w, h);
      const q = quantizer(this._w, this._f, this._sc);
      const x = this._w[this._i];
      const v = q.value(x);
      const X = (t) => 16 + ((t + 1) / 2) * (w - 32);
      const line = (x1, y1, x2, y2, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
      const text = (s, tx, ty, col, al = 'center') => {
        g.font = "600 12px Inter,ui-sans-serif,system-ui,'Segoe UI',Arial,sans-serif";
        g.fillStyle = col; g.textBaseline = 'middle'; g.textAlign = 'left';
        const tw = g.measureText(s).width;
        const left = al === 'center' ? tx - tw / 2 : tx;
        g.fillText(s, Math.min(Math.max(left, 4), w - tw - 4), ty);
      };
      // Complete range
      const y1 = 46;
      line(16, y1, w - 16, y1, '#5B648C', 1.5);
      if (this._f === 'FP16') { g.fillStyle = 'rgba(167,139,250,.5)'; g.fillRect(16, y1 - 8, w - 32, 16); }
      else for (let k = q.lo; k <= q.hi; k += 1) { const t = (k - q.z) * q.s; if (t >= -1.001 && t <= 1.001) line(X(t), y1 - 8, X(t), y1 + 8, this._f === 'INT8' ? 'rgba(167,139,250,.75)' : '#A78BFA', this._f === 'INT8' ? 1 : 2); }
      [-1, 0, 1].forEach((t) => text(num(t, 0), X(t), y1 + 19, '#C3C8DC'));
      g.fillStyle = '#FBBF24'; g.beginPath(); g.moveTo(X(x), y1 - 10); g.lineTo(X(x) - 7, y1 - 22); g.lineTo(X(x) + 7, y1 - 22); g.closePath(); g.fill();
      text(`Weight ${num(x, 2)}`, X(x), y1 - 32, '#FDE68A');
      // Lens: seven level distances wide
      const top = 88;
      const bot = h - 6;
      const st = q.step(x);
      const half = st * 2.6;
      const Z = (t) => w / 2 + ((t - x) / half) * (w / 2 - 22);
      line(X(x), y1 + 10, 10, top, 'rgba(195,200,220,.35)', 1);
      line(X(x), y1 + 10, w - 10, top, 'rgba(195,200,220,.35)', 1);
      g.fillStyle = '#1A2040'; g.strokeStyle = '#5B648C'; g.lineWidth = 1.5;
      g.beginPath(); if (g.roundRect) g.roundRect(8, top, w - 16, bot - top, 10); else g.rect(8, top, w - 16, bot - top); g.fill(); g.stroke();
      const y2 = top + 58;
      line(16, y2, w - 16, y2, '#5B648C', 1.5);
      const dg = this._f === 'INT4' ? 2 : this._f === 'INT8' ? 4 : 5;
      for (let k = -3; k <= 3; k += 1) {
        const t = q.near(x, k);
        if (t !== null && Math.abs(t - x) <= half) {
          const hit = Math.abs(t - v) < 1e-12;
          line(Z(t), y2 - 13, Z(t), y2 + 13, hit ? '#34D399' : '#A78BFA', hit ? 4 : 2);
          if (hit || w > 330 || k % 2 === 0) text(num(t, dg), Z(t), y2 + 25, hit ? '#A7F3D0' : '#C3C8DC');
        }
      }
      if (Math.abs(v - x) > 0) line(Z(x), y2, Z(v), y2, '#F87171', 5);
      g.fillStyle = '#FBBF24'; g.beginPath(); g.arc(Z(x), y2, 6, 0, Math.PI * 2); g.fill();
      text(`Magnified: levels are ${st < 0.001 ? st.toExponential(1).replace('-', '\u2212') : num(st, 4)} apart`, w / 2, top + 14, '#C3C8DC');
      text('Yellow: weight. Green: nearest level.', w / 2, bot - 11, '#C3C8DC');
    }
  }

  window.customElements.define(TAG, AgenticEdInfPrecisionMicroscope);
})();
