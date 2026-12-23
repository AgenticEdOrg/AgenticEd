/*!
 * inf-training-vs-inference.js
 * AgenticEd Academy - LLM Inference, Lesson 2: Training and Inference
 *
 * <agenticed-inf-training-vs-inference>
 * "Save the Production Server": an incident switchboard. A server for GPT-2 was started with
 * its training configuration and is out of memory. Four independent PyTorch switches change the
 * memory footprint and the behaviour of the model until the server is ready for inference.
 *
 * Memory model (approximate FP32 footprint, 124,439,808 parameters x 4 bytes, 1 MB = 10^6 bytes):
 *   weights 498 MB | gradients 498 MB | AdamW states (m + v) 996 MB | activations about 250 MB
 *   The activation value and the 900 MB container limit are illustrative.
 *   The model is additive: each memory switch removes exactly one buffer. In PyTorch the switches
 *   interact (with every parameter frozen, autograd has no graph to record); the note under the
 *   switches states this.
 *
 * Stack: Vanilla JS + HTML/CSS inside Shadow DOM. No frameworks, no external
 * libraries, no font imports, no build step.
 *
 * Embed (two lines):
 *   <script src="/animations/inf-training-vs-inference.js" defer></script>
 *   <agenticed-inf-training-vs-inference></agenticed-inf-training-vs-inference>
 *
 * Optional CSS custom properties (set on the element from the host page):
 *   --agx-font-heading, --agx-font-body   Override the font stacks.
 *   --agx-sticky-top                      Distance of the pinned memory gauge from the top of the
 *                                         screen (default 69px, the height of the site navigation).
 *
 * Events (bubble, composed):
 *   statechange  detail: { eval, noGrad, frozen, noOptimizer, memory, limit, status }
 *                status: "oom" | "incomplete" | "healthy"
 *
 * Accessibility:
 *   - Each control is a <button role="switch"> with aria-checked; Tab moves, Space or Enter toggles.
 *   - One aria-live="polite" region explains the last change and gives the new total.
 *   - Every state is given in words as well as colour.
 *   - prefers-reduced-motion switches off all transitions and the counting total.
 *
 * Layout: two columns of switches when the player is at least 720px wide (the site's lesson column
 * is 780px), one column below that. The memory gauge stays pinned under the site navigation while
 * the switches are in view. Text is HTML and never scales below 12px.
 */
(() => {
  'use strict';

  const TAG = 'agenticed-inf-training-vs-inference';
  if (typeof window === 'undefined' || !window.customElements || window.customElements.get(TAG)) return;

  /* ------------------------------------------------------------------ */
  /* Content                                                             */
  /* ------------------------------------------------------------------ */

  const LIMIT = 900;  // simulated container limit, MB
  const SCALE = 2400; // right end of the memory bar, MB

  // off: true when the buffer is absent in the given state
  const BUFFERS = [
    { id: 'weights', name: 'Weights', mb: 498, on: 'Always required', off: '', gone: () => false },
    { id: 'grads', name: 'Gradients', mb: 498, on: 'One per parameter', off: 'Not allocated', gone: (s) => s.frozen },
    { id: 'optim', name: 'AdamW states', mb: 996, on: 'm and v values', off: 'Removed', gone: (s) => s.noOptimizer },
    { id: 'acts', name: 'Activations', mb: 250, approx: true, on: 'Saved for autograd', off: 'Not saved', gone: (s) => s.noGrad },
  ];

  const SWITCHES = [
    {
      id: 'eval', code: 'model.eval()', effect: 'Dropout inactive', delta: '0 MB',
      on: 'model.eval() makes dropout inactive, so repeated requests return the same logits. It frees no memory: gradients and the autograd graph are controlled separately.',
      off: 'The model is back in training behaviour. Dropout removes activations at random, so repeated requests return different logits. Memory is unchanged.',
    },
    {
      id: 'noGrad', code: 'torch.no_grad()', effect: 'Autograd graph not recorded', delta: '\u2212250 MB',
      on: 'torch.no_grad() stops autograd from recording the forward pass, so activations are no longer saved for a backward pass. It does not delete gradient buffers that already exist.',
      off: 'Autograd records each forward pass again and saves about 250 MB of activations for a backward pass that the server never runs.',
    },
    {
      id: 'frozen', code: 'requires_grad = False', effect: 'Parameters frozen', delta: '\u2212498 MB',
      on: 'With requires_grad = False on every parameter, no gradient buffers are allocated. The 498 MB of weights remain, because the forward pass reads them.',
      off: 'Every parameter is trainable again. The start-up training step allocates one gradient value per parameter, 498 MB in total.',
    },
    {
      id: 'noOptimizer', code: 'del optimizer', effect: 'AdamW removed', delta: '\u2212996 MB',
      on: 'AdamW keeps two values per parameter, m and v, which only a weight update uses. Removing the optimizer frees 996 MB, the largest single saving.',
      off: 'The AdamW states are loaded again: two values per parameter, 996 MB in total. An inference server never uses them.',
    },
  ];

  const INITIAL = { eval: false, noGrad: false, frozen: false, noOptimizer: false };
  const INTRO = 'The server was started with its training configuration. Use the switches to remove what inference does not need, and make repeated requests return the same logits.';

  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const memoryOf = (s) => BUFFERS.reduce((sum, b) => sum + (b.gone(s) ? 0 : b.mb), 0);

  /* ------------------------------------------------------------------ */
  /* Styles                                                              */
  /* ------------------------------------------------------------------ */

  const CSS = `
:host{display:block;max-width:100%;color:#0B1020;
  --agx-font-heading:'Outfit',ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;
  --agx-font-body:'Inter',ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;
  --mono:ui-monospace,Consolas,Menlo,monospace}
:host([hidden]){display:none}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
p,ul{margin:0;padding:0;list-style:none}

.wrap{container-type:inline-size;container-name:agx-tvi;width:100%}
.player{background:#FFFFFF;border:1px solid #1F2440;border-radius:16px;font-family:var(--agx-font-body);font-size:15px;line-height:1.5;text-align:left}
.dark{background:#0E1224;color:#E8EAF4;padding-left:12px;padding-right:12px}

.head{padding-top:14px;padding-bottom:8px;border-radius:15px 15px 0 0}
.title{font-family:var(--agx-font-heading);font-weight:600;font-size:18px;line-height:1.3;color:#FFFFFF}
.sub{margin-top:2px;font-size:13.5px;line-height:1.45;color:#B4B9CE}

/* Gauge: pinned, so the memory bar is visible while any switch is used. */
.gauge{position:sticky;top:var(--agx-sticky-top,69px);z-index:3;padding-top:4px;padding-bottom:12px}
.status{display:flex;align-items:center;gap:9px;min-height:44px;padding:7px 12px;border-radius:10px;border:1.5px solid;
  font-family:var(--agx-font-heading);font-weight:600;font-size:15px;line-height:1.25;transition:background-color .3s ease,border-color .3s ease}
.status i{flex:none;width:10px;height:10px;border-radius:50%;background:currentColor}
.oom .status{background:#4A1220;border-color:#F87171;color:#FECACA}
.incomplete .status{background:#3D2C0A;border-color:#FBBF24;color:#FDE68A}
.healthy .status{background:#0B3B2C;border-color:#34D399;color:#A7F3D0}
.read{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:0 12px;margin-top:8px;font-size:13px;color:#B4B9CE}
.read b{font-family:var(--agx-font-heading);font-weight:600;font-size:22px;line-height:1.25;color:#FFFFFF;font-variant-numeric:tabular-nums}
.oom .read b{color:#FCA5A5}
.healthy .read b{color:#6EE7B7}
.bar{position:relative;display:flex;height:30px;margin-top:6px;border-radius:6px;background:#23294A;overflow:hidden}
.seg{flex:none;height:100%;border-right:2px solid #0E1224;transition:width .6s ease}
.seg.is-gone{border-right-width:0}
.over{position:absolute;top:0;bottom:0;left:${(100 * LIMIT) / SCALE}%;border:2px solid #EF4444;border-left:0;
  background:repeating-linear-gradient(135deg,rgba(220,38,38,.82) 0 7px,rgba(153,27,27,.82) 7px 14px);transition:width .6s ease,opacity .3s ease}
.limit{position:absolute;top:0;bottom:0;left:${(100 * LIMIT) / SCALE}%;width:3px;margin-left:-1px;background:#FFFFFF}
.axis{position:relative;height:17px;margin-top:2px;font-size:12px;line-height:17px;color:#B4B9CE}
.axis span{position:absolute;white-space:nowrap}
.axis .lim{left:${(100 * LIMIT) / SCALE}%;transform:translateX(-50%);font-weight:600;color:#FFFFFF}
.axis .end{right:0}
.c-weights{background:#60A5FA}.c-grads{background:#FBBF24}.c-optim{background:#A78BFA}.c-acts{background:#2DD4BF}

.detail{padding-bottom:14px}
.buffers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.buf{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:8px;align-items:center;padding:7px 10px;border-radius:9px;background:#1A2040;font-size:12.5px;line-height:1.4;color:#B4B9CE}
.buf i{width:10px;height:10px;border-radius:3px}
.buf b{font-weight:600;font-size:13px;color:#FFFFFF}
.buf span{grid-column:2}
.buf .mb{font-weight:600;color:#E8EAF4;font-variant-numeric:tabular-nums}
.buf.is-gone i{background:transparent;border:1.5px solid #7C83A3}
.buf.is-gone b,.buf.is-gone .mb{color:#B4B9CE}
.probes{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:9px;font-size:13px;line-height:1.45;color:#B4B9CE}
.probes b{font-weight:600;color:#FCD34D}
.probes .good b{color:#6EE7B7}

/* Switches */
.panel{padding:12px 12px 14px}
.switches{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
.sw{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:2px 12px;align-items:center;width:100%;min-height:60px;margin:0;padding:9px 12px;
  border:1.5px solid #C3C8D6;border-radius:12px;background:#FFFFFF;color:#0B1020;font:inherit;text-align:left;cursor:pointer;
  scroll-margin-top:290px;transition:border-color .2s ease,background-color .2s ease;-webkit-tap-highlight-color:transparent}
.sw:hover{border-color:#8B5CF6}
.sw:focus,.btn:focus{outline:none}
.sw:focus-visible,.btn:focus-visible{outline:3px solid #8B5CF6;outline-offset:2px}
.knob{position:relative;width:48px;height:26px;border-radius:13px;background:#8A91A8;transition:background-color .2s ease}
.knob::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#FFFFFF;transition:transform .2s ease}
.sw[aria-checked="true"]{border-color:#047857;background:#F0FDF7}
.sw[aria-checked="true"] .knob{background:#047857}
.sw[aria-checked="true"] .knob::after{transform:translateX(22px)}
.sw code{display:block;font-family:var(--mono);font-weight:600;font-size:14px;line-height:1.35;overflow-wrap:anywhere}
.sw .ef{display:block;font-size:13px;line-height:1.4;color:#3D4459}
.sw .dl{font-weight:600;font-size:13px;line-height:1.35;text-align:right;white-space:nowrap}
.sw .dl small{display:block;font-weight:400;font-size:12px;color:#3D4459}
.foot{display:grid;gap:10px;margin-top:10px}
.fb{min-height:8.6em;padding:10px 14px;border:1px solid #DCE0EA;border-left:4px solid #8B5CF6;border-radius:10px;background:#FAF9FE;font-size:14.5px;line-height:1.5}
.fb b{display:block;font-weight:600}
.healthy .fb{border-color:#A7E3CB;border-left-color:#047857;background:#ECFDF5}
.btn{min-height:44px;margin:0;padding:8px 22px;border:1.5px solid #0B1020;border-radius:10px;background:#FFFFFF;color:#0B1020;
  font-family:var(--agx-font-heading);font-weight:600;font-size:15px;line-height:1;cursor:pointer}
.btn:hover{background:#F1ECFE}
.note{margin-top:10px;font-size:12.5px;line-height:1.5;color:#3D4459}

/* ---- Responsive (container queries) ---- */
@container agx-tvi (min-width:480px){
  .dark{padding-left:18px;padding-right:18px}
  .panel{padding:14px 18px 16px}
  .fb{min-height:5.6em}
}
@container agx-tvi (min-width:720px){
  .dark{padding-left:20px;padding-right:20px}
  .head{padding-top:16px;padding-bottom:6px}
  .title{font-size:20px}
  .top{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:20px;align-items:center}
  .read{display:block;margin:0;text-align:right}
  .read b{display:block;line-height:1.1}
  .bar{margin-top:8px}
  .gauge{padding-bottom:8px}
  .buffers{grid-template-columns:repeat(4,minmax(0,1fr))}
  .detail{padding-bottom:12px}
  .panel{padding:12px 20px 14px}
  .switches{grid-template-columns:repeat(2,minmax(0,1fr))}
  .foot{grid-template-columns:minmax(0,1fr) auto;gap:14px;align-items:center}
  .fb{min-height:7.6em}
}

@media (prefers-reduced-motion:reduce){
  .player *,.player *::before,.player *::after{transition:none!important}
}
`;

  /* ------------------------------------------------------------------ */
  /* Markup                                                              */
  /* ------------------------------------------------------------------ */

  const TEMPLATE = `
<div class="wrap">
  <section class="player oom" aria-labelledby="agx-title">
    <div class="dark head">
      <p class="title" id="agx-title">Save the Production Server</p>
      <p class="sub">Incident switchboard \u00B7 openai-community/gpt2 \u00B7 124,439,808 FP32 parameters</p>
    </div>
    <div class="dark gauge">
      <div class="top">
        <div class="status"><i aria-hidden="true"></i><span class="s-text"></span></div>
        <div class="read"><b class="mem"></b><span>required, limit ${LIMIT} MB</span></div>
      </div>
      <div class="bar" role="img">${BUFFERS.map((b) => `<div class="seg c-${b.id}" data-seg="${b.id}"></div>`).join('')}<div class="over"></div><div class="limit"></div></div>
      <div class="axis" aria-hidden="true"><span>0</span><span class="lim">${LIMIT} MB limit</span><span class="end">${fmt(SCALE)} MB</span></div>
    </div>
    <div class="dark detail">
      <ul class="buffers" aria-label="Memory buffers, approximate FP32 footprint">${BUFFERS.map((b) => `<li class="buf" data-buf="${b.id}"><i class="c-${b.id}" aria-hidden="true"></i><b>${b.name}</b><span class="mb"></span><span class="nt"></span></li>`).join('')}</ul>
      <ul class="probes" aria-label="Server indicators"><li data-probe="outputs">Repeated requests: <b></b></li><li data-probe="graph">Autograd graph: <b></b></li><li data-probe="params">Parameters: <b></b></li></ul>
    </div>
    <div class="panel">
      <div class="switches" role="group" aria-label="PyTorch settings">${SWITCHES.map((s) => `<button type="button" class="sw" role="switch" aria-checked="false" data-sw="${s.id}"><span class="knob" aria-hidden="true"></span><span><code>${s.code}</code><span class="ef">${s.effect}</span></span><span class="dl">${s.delta}<small>memory</small></span></button>`).join('')}</div>
      <div class="foot">
        <div class="fb" aria-live="polite" aria-atomic="true"></div>
        <button type="button" class="btn" data-action="reset">Reset</button>
      </div>
      <p class="note">Approximate FP32 memory footprint: 4 bytes per value, 1 MB = 10<sup>6</sup> bytes. The 250 MB of activations and the ${LIMIT} MB limit are illustrative. Each switch removes one buffer in this model. In PyTorch the effects overlap: with every parameter frozen, autograd also has no graph to record.</p>
    </div>
  </section>
</div>`;

  /* ------------------------------------------------------------------ */
  /* Custom element                                                      */
  /* ------------------------------------------------------------------ */

  class AgenticEdInfTrainingVsInference extends HTMLElement {
    constructor() {
      super();
      this._s = Object.assign({}, INITIAL);
      this._shown = memoryOf(INITIAL);
      this._raf = 0;
      this._mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>${TEMPLATE}`;
      const q = (sel) => root.querySelector(sel);
      const qa = (sel) => Array.prototype.slice.call(root.querySelectorAll(sel));
      this._el = {
        player: q('.player'), status: q('.s-text'), mem: q('.mem'), bar: q('.bar'), over: q('.over'),
        segs: qa('[data-seg]'), bufs: qa('[data-buf]'), probes: qa('[data-probe]'), sws: qa('[data-sw]'), fb: q('.fb'),
      };
      this._el.player.addEventListener('click', (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('button') : null;
        if (!btn) return;
        if (btn.hasAttribute('data-sw')) this.toggle(btn.getAttribute('data-sw'));
        else this.reset();
      });
    }

    connectedCallback() { this._render('', INTRO); }

    disconnectedCallback() { cancelAnimationFrame(this._raf); clearTimeout(this._late); }

    /* ---- Public API ---- */
    get state() {
      const memory = memoryOf(this._s);
      return Object.assign({}, this._s, { memory, limit: LIMIT, status: this._status(memory) });
    }

    toggle(id) {
      const sw = SWITCHES.find((x) => x.id === id);
      if (!sw) return;
      this._s[id] = !this._s[id];
      this._render(`${sw.code}: ${this._s[id] ? 'on' : 'off'}`, this._s[id] ? sw.on : sw.off);
      this._emit();
    }

    reset() {
      this._s = Object.assign({}, INITIAL);
      this._render('Training configuration restored', INTRO);
      this._emit();
    }

    /* ---- Internals ---- */
    _status(memory) {
      if (memory > LIMIT) return 'oom';
      return SWITCHES.every((x) => this._s[x.id]) ? 'healthy' : 'incomplete';
    }

    _emit() { this.dispatchEvent(new CustomEvent('statechange', { detail: this.state, bubbles: true, composed: true })); }

    // Count the total towards its new value. The final value is always written, even if
    // the browser stops animation frames in a background tab.
    _countTo(to) {
      const el = this._el.mem;
      const from = this._shown;
      cancelAnimationFrame(this._raf);
      clearTimeout(this._late);
      const end = () => { cancelAnimationFrame(this._raf); this._shown = to; el.textContent = `${fmt(to)} MB`; };
      if (from === to || (this._mq && this._mq.matches)) { end(); return; }
      const t0 = performance.now();
      const tick = (now) => {
        const k = Math.min(1, Math.max(0, (now - t0) / 600));
        this._shown = from + (to - from) * (1 - (1 - k) ** 3);
        el.textContent = `${fmt(this._shown)} MB`;
        if (k < 1) this._raf = requestAnimationFrame(tick);
      };
      this._raf = requestAnimationFrame(tick);
      this._late = setTimeout(end, 700);
    }

    _render(heading, text) {
      const el = this._el;
      const s = this._s;
      const memory = memoryOf(s);
      const status = this._status(memory);
      const missing = SWITCHES.filter((x) => !s[x.id]).map((x) => x.code);

      el.player.className = `player ${status}`;
      el.status.textContent = {
        oom: 'CUDA Out of Memory (OOM)',
        incomplete: 'Within memory limit \u2014 configuration incomplete',
        healthy: 'Server Healthy \u2014 Inference Ready',
      }[status];

      el.segs.forEach((seg) => {
        const b = BUFFERS.find((x) => x.id === seg.getAttribute('data-seg'));
        const gone = b.gone(s);
        seg.style.width = gone ? '0%' : `${(100 * b.mb) / SCALE}%`;
        seg.classList.toggle('is-gone', gone);
      });
      const over = Math.max(0, memory - LIMIT);
      el.over.style.width = `${(100 * over) / SCALE}%`;
      el.over.style.opacity = over ? '1' : '0';
      el.bar.setAttribute('aria-label', `Memory required: ${fmt(memory)} MB of a ${LIMIT} MB limit${over ? `, ${fmt(over)} MB over the limit` : ''}.`);
      this._countTo(memory);

      el.bufs.forEach((n) => {
        const b = BUFFERS.find((x) => x.id === n.getAttribute('data-buf'));
        const gone = b.gone(s);
        n.classList.toggle('is-gone', gone);
        n.querySelector('.mb').textContent = gone ? '0 MB' : `${b.approx ? '~' : ''}${b.mb} MB`;
        n.querySelector('.nt').textContent = gone ? b.off : b.on;
      });

      const probe = { outputs: [s.eval, 'logits match', 'logits differ'], graph: [s.noGrad, 'not recorded', 'recorded'], params: [s.frozen, 'frozen', 'trainable'] };
      el.probes.forEach((p) => {
        const v = probe[p.getAttribute('data-probe')];
        p.classList.toggle('good', v[0]);
        p.querySelector('b').textContent = v[0] ? v[1] : v[2];
      });
      el.sws.forEach((b) => b.setAttribute('aria-checked', String(s[b.getAttribute('data-sw')])));

      const result = {
        oom: `${fmt(memory)} MB required, ${fmt(over)} MB over the limit.`,
        incomplete: `${fmt(memory)} MB required. Still to set: ${missing.join(', ')}.`,
        healthy: `Server healthy: ${fmt(memory)} MB of ${LIMIT} MB, with only the weights held.`,
      }[status];
      el.fb.textContent = '';
      if (heading) { const h = document.createElement('b'); h.textContent = heading; el.fb.appendChild(h); }
      el.fb.appendChild(document.createTextNode(`${text} ${result}`));
    }
  }

  window.customElements.define(TAG, AgenticEdInfTrainingVsInference);
})();
