/*!
 * inf-vram-tower.js
 * AgenticEd Academy - LLM Inference, Lesson 5: GPU Memory Requirements
 *
 * <agenticed-inf-vram-tower>
 * An isometric tower of three slabs (weights, KV cache, margin) inside a wireframe that marks the
 * memory limit of a GPU. Sliders change the model, precision, batch size and context length.
 *
 * Formulas (1 GB = 10^9 bytes):
 *   weights  = parameters x bytes per parameter                         exact
 *   KV cache = 2 x layers x KV heads x head_dim x context x batch x bytes   exact
 *   margin   = 10% of weights + KV cache                                illustrative planning value
 *   The KV cache uses FP32 with FP32 weights and FP16 otherwise, because quantizing the weights
 *   does not quantize the cache.
 *
 * Models: openai-community/gpt2, openai-community/gpt2-xl, meta-llama/Llama-3.1-8B and
 * meta-llama/Llama-3.1-70B, with the parameter counts and dimensions of the published checkpoints.
 *
 * Stack: Vanilla JS + CSS 3D transforms inside Shadow DOM. No frameworks, no external libraries.
 *
 * Embed (two lines):
 *   <script src="/animations/inf-vram-tower.js" defer></script>
 *   <agenticed-inf-vram-tower></agenticed-inf-vram-tower>
 *
 * Optional CSS custom properties: --agx-font-heading, --agx-font-body.
 * Public API: configure({ gpu, model, precision, batch, context }), reset(), state.
 *   gpu: 8 | 24 | 48 | 80 (GB). model: 0-3. precision: 'FP32' | 'FP16' | 'INT8' | 'INT4'.
 * Events (bubble, composed): memorychange. detail: state.
 *
 * Accessibility: native buttons and range inputs; every slab is repeated as text; one polite live
 * region states whether the configuration fits. Dragging the tower turns it and is optional.
 * Layout: tower beside the controls from 720px, stacked below. Smallest text 12px.
 */
(() => {
  'use strict';

  const TAG = 'agenticed-inf-vram-tower';
  if (typeof window === 'undefined' || !window.customElements || window.customElements.get(TAG)) return;

  const MODELS = [
    { n: 'GPT-2', params: 124439808, layers: 12, kv: 12, dim: 64, max: 1024 },
    { n: 'GPT-2 XL', params: 1557611200, layers: 48, kv: 25, dim: 64, max: 1024 },
    { n: 'Llama 3.1 8B', params: 8030261248, layers: 32, kv: 8, dim: 128, max: 131072 },
    { n: 'Llama 3.1 70B', params: 70553706496, layers: 80, kv: 8, dim: 128, max: 131072 },
  ];
  const PREC = [['FP32', 4], ['FP16', 2], ['INT8', 1], ['INT4', 0.5]];
  const BATCH = [1, 2, 3, 4, 5, 6, 8, 12, 16, 24, 32, 48, 64, 128];
  const CTX = [256, 512, 1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072];
  const GPUS = [8, 24, 48, 80];
  const MARGIN = 0.1;
  const START = { gpu: 24, model: 2, precision: 'FP16', batch: 4, context: 8192 };
  const H = 190;            // height of the memory limit, px
  const MAXH = 246;         // tallest tower that is drawn, px

  const int = (n) => Math.round(n).toLocaleString('en-US');
  const gb = (b) => (b >= 1e8 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1e6).toFixed(b < 1e7 ? 2 : 1)} MB`);

  function memory(s) {
    const m = MODELS[s.model];
    const bytes = PREC.find((p) => p[0] === s.precision)[1];
    const kvBytes = s.precision === 'FP32' ? 4 : 2;
    const perToken = 2 * m.layers * m.kv * m.dim * kvBytes;
    const weights = m.params * bytes;
    const kv = perToken * s.context * s.batch;
    const margin = MARGIN * (weights + kv);
    const limit = s.gpu * 1e9;
    const maxBatch = Math.max(0, Math.floor((limit / (1 + MARGIN) - weights) / (perToken * s.context) + 1e-9));
    return { weights, kv, margin, total: weights + kv + margin, limit, perToken, bytes, kvBytes, maxBatch };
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
.lab{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-top:10px}
.stage{position:relative;height:318px;overflow:hidden;touch-action:pan-y;cursor:grab;transition:box-shadow .3s ease}
.stage.oom{box-shadow:inset 0 0 0 2px #EF4444}
.stage:active{cursor:grabbing}
.legend{position:absolute;left:12px;top:10px;font-size:12.5px;line-height:1.4;color:#C3C8DC}
.legend b{display:block;font-family:var(--agx-font-heading);font-size:20px;line-height:1.2;color:#FFFFFF;font-variant-numeric:tabular-nums}
.oom .legend b{color:#FCA5A5}
.lim{position:absolute;right:12px;top:10px;font-size:12.5px;line-height:1.4;color:#C3C8DC;text-align:right}
.lim::before{content:"";display:inline-block;width:20px;margin-right:6px;border-top:2px dashed #7DD3FC;vertical-align:middle}
.scene{position:absolute;left:50%;bottom:44px;width:0;height:0;transform-style:preserve-3d;transform:rotateX(-24deg) rotateY(var(--ry,-38deg))}
.box{--w:104px;position:absolute;left:calc(var(--w) / -2);bottom:0;width:var(--w);height:0;transform-style:preserve-3d;transition:height .55s cubic-bezier(.2,.8,.2,1),bottom .55s cubic-bezier(.2,.8,.2,1),opacity .3s ease}
.box i{position:absolute;display:block}
.box .f,.box .r,.box .l,.box .b{inset:0}
.box .f{transform:translateZ(calc(var(--w) / 2))}
.box .b{transform:translateZ(calc(var(--w) / -2))}
.box .r{transform:rotateY(90deg) translateZ(calc(var(--w) / 2))}
.box .l{transform:rotateY(90deg) translateZ(calc(var(--w) / -2))}
.box .t{left:0;top:calc(var(--w) / -2);width:var(--w);height:var(--w);transform:rotateX(90deg)}
.s-weights .f{background:#2F7DE1}.s-weights .r{background:#1D5CB0}.s-weights .l{background:#1D5CB0}.s-weights .t{background:#7CB5FA}
.s-kv .f{background:#7C4DF0}.s-kv .r{background:#5B31BF}.s-kv .l{background:#5B31BF}.s-kv .t{background:#B9A0FC}
.s-margin .f{background:#0F9C8B}.s-margin .r{background:#0A7065}.s-margin .l{background:#0A7065}.s-margin .t{background:#5EDCCB}
.cage{--w:132px;height:${H}px}
.cage .f,.cage .r,.cage .l,.cage .b{border:1.5px dashed rgba(125,211,252,.6);background:rgba(125,211,252,.035)}
.cage .t{border:2px dashed #7DD3FC;background:rgba(125,211,252,.1)}
.over{--w:112px}
.over i{background:rgba(239,68,68,.72);border:1px solid #FECACA}
/* Animate the faces, not the box: opacity on a preserve-3d element flattens it. */
.stage.oom .over i{animation:agx-pulse 1.2s ease-in-out infinite alternate}
@keyframes agx-pulse{from{opacity:.72}to{opacity:1}}
.cut{position:absolute;left:12px;right:12px;bottom:8px;font-size:12px;line-height:1.35;color:#FCA5A5;text-align:center}
.side{display:grid;gap:8px;align-content:start}
.parts{display:grid;gap:4px}
.part{display:grid;grid-template-columns:12px minmax(0,1fr) auto;gap:0 9px;align-items:center;padding:5px 10px;border:1px solid #E6E9F0;border-radius:9px;font-size:13px;line-height:1.4}
.part i{width:12px;height:12px;border-radius:3px}
.part b{font-weight:600}
.part .v{font-weight:600;font-variant-numeric:tabular-nums}
.part small{grid-column:2/4;font-size:12px;color:#3D4459;overflow-wrap:anywhere}
.sls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 14px}
.lbl{font-size:13.5px;font-weight:600;margin-bottom:3px}
.foot{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;margin-top:10px}
.fb{min-height:5.7em}
@container agx (max-width:359px){.sls{grid-template-columns:minmax(0,1fr)}}
@container agx (min-width:480px){.fb{min-height:4.2em}}
@container agx (min-width:720px){
  .lab{grid-template-columns:300px minmax(0,1fr);gap:18px}
  .stage{height:100%;min-height:330px}
  .fb{min-height:4.2em}
}`;

  const cuboid = (c) => `<div class="box ${c}"><i class="b"></i><i class="l"></i><i class="f"></i><i class="r"></i><i class="t"></i></div>`;
  const slider = (k, n, max) => `<label class="sl"><b>${n}</b><output></output><input type="range" data-in="${k}" min="0" max="${max}" step="1"></label>`;
  const part = (k, n, c) => `<div class="part" data-part="${k}" data-box><i style="background:${c}"></i><b>${n}</b><span class="v"></span><small></small></div>`;

  const TEMPLATE = `
<div class="wrap"><section class="player" aria-labelledby="agx-title">
  <p class="title" id="agx-title">GPU Memory Tower</p>
  <p class="sub">Stack weights, KV cache and margin below the memory limit of the GPU.</p>
  <div class="lab">
    <div class="stage dark">
      <div class="scene" data-3d aria-hidden="true">${cuboid('s-weights')}${cuboid('s-kv')}${cuboid('s-margin')}${cuboid('over')}${cuboid('cage')}</div>
      <p class="legend"><b class="num"></b>required</p><p class="lim"></p><p class="cut" hidden></p>
    </div>
    <div class="side">
      <div><p class="lbl" id="agx-gpu">GPU memory limit</p><div class="seg" role="group" aria-labelledby="agx-gpu">${GPUS.map((g) => `<button type="button" data-gpu="${g}">${g} GB</button>`).join('')}</div></div>
      <div class="sls">${slider('model', 'Model', 3)}${slider('precision', 'Weights', 3)}${slider('batch', 'Batch size', BATCH.length - 1)}${slider('context', 'Context', CTX.length - 1)}</div>
      <div class="parts">${part('margin', 'Activations and overhead', '#0F9C8B')}${part('kv', 'KV cache', '#7C4DF0')}${part('weights', 'Weights', '#2F7DE1')}</div>
    </div>
  </div>
  <div class="foot"><div class="fb" aria-live="polite" aria-atomic="true"></div><button type="button" class="btn" data-act="reset">Reset</button></div>
  <p class="note">Weights and KV cache use exact formulas; the 10% margin is illustrative. The KV cache is stored in FP16, or in FP32 when the weights are FP32. 1 GB = 10<sup>9</sup> bytes.</p>
</section></div>`;

  class AgenticEdInfVramTower extends HTMLElement {
    constructor() {
      super();
      this._s = { ...START };
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>${TEMPLATE}`;
      this.$ = (q) => root.querySelector(q);
      this.$$ = (q) => Array.from(root.querySelectorAll(q));
      root.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('button');
        if (!b) return;
        if (b.dataset.gpu) this.configure({ gpu: +b.dataset.gpu }); else this.reset();
      });
      root.addEventListener('input', (e) => {
        const k = e.target.dataset.in;
        const v = +e.target.value;
        this.configure({ [k]: k === 'model' ? v : k === 'precision' ? PREC[v][0] : k === 'batch' ? BATCH[v] : CTX[v] });
      });
      const stage = this.$('.stage');
      let x0 = null;
      let a0 = -38;
      this._angle = -38;
      stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; a0 = this._angle; stage.setPointerCapture(e.pointerId); });
      stage.addEventListener('pointermove', (e) => {
        if (x0 === null) return;
        this._angle = Math.min(-15, Math.max(-75, a0 + (e.clientX - x0) * 0.4));
        this.$('.scene').style.setProperty('--ry', `${this._angle}deg`);
      });
      ['pointerup', 'pointercancel'].forEach((n) => stage.addEventListener(n, () => { x0 = null; }));
    }

    connectedCallback() { this._render(); }

    /* ---- Public API ---- */
    get state() { const m = memory(this._s); return { ...this._s, model: MODELS[this._s.model].n, ...m, fits: m.total <= m.limit }; }

    configure(o) {
      const s = this._s;
      if (GPUS.includes(o.gpu)) s.gpu = o.gpu;
      if (MODELS[o.model]) s.model = o.model;
      if (PREC.some((p) => p[0] === o.precision)) s.precision = o.precision;
      if (o.batch >= 1) s.batch = Math.round(o.batch);
      if (o.context >= 1) s.context = Math.round(o.context);
      this._capped = s.context > MODELS[s.model].max;
      s.context = Math.min(s.context, MODELS[s.model].max);
      this._render();
      this.dispatchEvent(new CustomEvent('memorychange', { detail: this.state, bubbles: true, composed: true }));
    }

    reset() { this._angle = -38; this.$('.scene').style.removeProperty('--ry'); this.configure(START); }

    /* ---- Internals ---- */
    _render() {
      const s = this._s;
      const m = memory(s);
      const model = MODELS[s.model];
      const oom = m.total > m.limit;

      this.$$('[data-gpu]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.gpu === s.gpu)));
      const near = (list, v) => list.reduce((best, x, i) => (Math.abs(x - v) < Math.abs(list[best] - v) ? i : best), 0);
      const val = { model: [s.model, model.n], precision: [PREC.findIndex((p) => p[0] === s.precision), s.precision], batch: [near(BATCH, s.batch), String(s.batch)], context: [near(CTX, s.context), int(s.context)] };
      this.$$('[data-in]').forEach((n) => {
        const [i, t] = val[n.dataset.in];
        n.value = i;
        n.setAttribute('aria-valuetext', n.dataset.in === 'context' ? `${t} tokens` : t);
        n.previousElementSibling.textContent = t;
      });

      // Tower: heights are proportional to memory. Above MAXH the tower is cut and a note says so.
      let y = 0;
      [['weights', m.weights], ['kv', m.kv], ['margin', m.margin]].forEach(([k, v]) => {
        const h = Math.max(0, Math.min((H * v) / m.limit, MAXH - y));
        const b = this.$(`.s-${k}`);
        b.style.bottom = `${y}px`;
        b.style.height = `${h}px`;
        b.style.opacity = h > 0 ? '1' : '0';
        y += h;
      });
      const over = this.$('.over');
      over.style.bottom = `${H}px`;
      over.style.height = `${oom ? Math.max(4, y - H) : 0}px`;
      over.style.visibility = oom ? 'visible' : 'hidden';
      this.$('.stage').classList.toggle('oom', oom);
      const full = (H * m.total) / m.limit;
      const cut = this.$('.cut');
      cut.hidden = full <= MAXH;
      cut.textContent = full > MAXH ? `Tower cut: its full height is ${(m.total / m.limit).toFixed(1)}\u00D7 the limit.` : '';
      this.$('.legend b').textContent = gb(m.total);
      this.$('.lim').textContent = `${s.gpu} GB limit`;

      const text = {
        weights: [m.weights, `${int(model.params)} \u00D7 ${m.bytes} bytes`],
        kv: [m.kv, `${int(m.perToken)} bytes \u00D7 ${int(s.context)} tokens \u00D7 ${s.batch}`],
        margin: [m.margin, '10% of weights and KV cache'],
      };
      this.$$('[data-part]').forEach((p) => {
        const [v, f] = text[p.dataset.part];
        p.querySelector('.v').textContent = gb(v);
        p.querySelector('small').textContent = f;
      });

      const fb = this.$('.fb');
      fb.className = `fb ${oom ? 'bad' : 'good'}`;
      const max = m.maxBatch;
      const alone = m.weights * (1 + MARGIN) > m.limit;
      let head;
      let body;
      if (!oom) {
        head = `Fits: ${((100 * m.total) / m.limit).toFixed(1)}% of the memory is in use.`;
        body = `At ${int(s.context)} tokens, the largest batch that fits is ${int(max)}. ${m.kv > m.weights ? 'The KV cache is larger than the weights.' : `The KV cache is ${((100 * m.kv) / m.weights).toFixed(1)}% of the size of the weights.`}`;
      } else {
        head = `Out of memory: ${gb(m.total - m.limit)} over the limit.`;
        if (alone) body = 'The weights and their margin do not fit, so no batch size can help. Use a smaller model, a lower precision or a larger GPU.';
        else if (max < 1) body = `The weights fit, but one sequence of ${int(s.context)} tokens does not. Shorten the context or lower the precision.`;
        else body = `The weights fit. The KV cache is the cause: at ${int(s.context)} tokens, the largest batch that fits is ${int(max)}.`;
      }
      if (this._capped) body += ` ${model.n} accepts at most ${int(model.max)} tokens.`;
      fb.innerHTML = `<b>${head}</b> ${body}`;
    }
  }

  window.customElements.define(TAG, AgenticEdInfVramTower);
})();
