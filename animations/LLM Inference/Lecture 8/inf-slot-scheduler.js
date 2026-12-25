/*!
 * inf-slot-scheduler.js
 * AgenticEd Academy - LLM Inference, Lesson 8: Static and Continuous Batching
 *
 * <agenticed-inf-slot-scheduler>
 * A timeline of four GPU slots. The same requests run through static and continuous batching at the
 * same time; a switch chooses which schedule is drawn. New requests can join while it runs.
 *
 * Model (a count of decode passes, not a time measurement):
 *   - one step = one decode pass = one token for every active request; prefill is not counted
 *   - static: a new batch starts only when every slot is free; results return when the batch ends
 *   - continuous: a free slot takes the next waiting request before every step
 *   - utilization = generated tokens / (steps x 4)
 * The default output lengths 2, 8, 3, 5, 4, 2, 6, 3 are illustrative and match the worked example.
 *
 * Stack: Vanilla JS + Canvas 2D inside Shadow DOM. No frameworks, no external libraries.
 *
 * Embed (two lines):
 *   <script src="/animations/inf-slot-scheduler.js" defer></script>
 *   <agenticed-inf-slot-scheduler></agenticed-inf-slot-scheduler>
 *
 * Optional CSS custom properties: --agx-font-heading, --agx-font-body.
 * Public API: play(), pause(), step(), finish(), add(length), load('mixed' | 'equal' | 'long'),
 *   view = 'static' | 'continuous', reset(), state.
 * Events (bubble, composed): schedulestep, schedulecomplete. detail: state.
 *
 * Accessibility: native buttons and one range input; the timeline is described in text; one polite
 * live region reports each step when stepping and the result when playing.
 * Layout: up to 20 steps are drawn from 480px and 14 below; older steps scroll out. Smallest text 12px.
 */
(() => {
  'use strict';

  const TAG = 'agenticed-inf-slot-scheduler';
  if (typeof window === 'undefined' || !window.customElements || window.customElements.get(TAG)) return;

  const SLOTS = 4;
  const LOADS = { mixed: ['Mixed lengths', [2, 8, 3, 5, 4, 2, 6, 3]], equal: ['Equal lengths', [4, 4, 4, 4, 4, 4, 4, 4]], long: ['One long', [12, 2, 2, 2, 2, 2, 2, 2]] };
  const MAX_REQ = 16;
  const NAMES = 'ABCDEFGHJKLMNPQR';
  const COLORS = ['#7CB5FA', '#F9A8D4', '#86E0B0', '#FCD34D', '#C4B5FD', '#FDBA74', '#67E8F9', '#BEF264'];
  const TICK = 620;
  const MODES = [['static', 'Static batching'], ['continuous', 'Continuous batching']];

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
.views{margin-top:10px}
.stage{margin-top:9px;padding:8px 8px 6px}
canvas{display:block;width:100%;height:170px}
.key{display:flex;flex-wrap:wrap;gap:2px 16px;padding:2px 4px 0;font-size:12.5px;line-height:1.5;color:#C3C8DC}
.key i{display:inline-block;width:14px;height:12px;margin-right:6px;border-radius:3px;vertical-align:-1px;background:#7CB5FA}
.key .idle{background:repeating-linear-gradient(45deg,#5A6282 0 3px,#343B58 3px 6px)}
.queue{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:9px;min-height:30px;font-size:13px}
.queue b{font-weight:600}
.chip{padding:3px 8px;border-radius:7px;color:#0B1020;font-weight:600;font-size:12.5px;line-height:1.5;font-variant-numeric:tabular-nums}
.setup{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:9px}
.adder{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center}
table{width:100%;margin-top:9px;border-collapse:collapse;font-size:13px;line-height:1.4;font-variant-numeric:tabular-nums}
th,td{padding:5px 6px;border-bottom:1px solid #E6E9F0;text-align:right;font-weight:400}
th:first-child{text-align:left}
thead th{font-size:12px;color:#3D4459;vertical-align:bottom}
tbody th{font-weight:600}
tr.on{background:#F5F3FF}
@container agx (max-width:359px){th,td{padding:5px 3px}th:nth-child(4),td:nth-child(4){display:none}}
.fb{margin-top:9px;min-height:7.2em}
.ctl{position:sticky;bottom:0;z-index:3;display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 92px;gap:7px;margin:10px -12px 0;padding:9px 12px;border-top:1px solid #E6E9F0;background:#FFFFFF}
.ctl .btn{padding-left:6px;padding-right:6px}
@container agx (min-width:480px){.fb{min-height:4.4em}.ctl{margin:10px -18px 0;padding:9px 18px}}
@container agx (min-width:720px){
  .setup{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:16px;align-items:center}
  .ctl{grid-template-columns:minmax(0,2fr) minmax(0,1.4fr) minmax(0,1fr);margin:10px -20px 0;padding:9px 20px}
}`;

  const TEMPLATE = `
<div class="wrap"><section class="player" aria-labelledby="agx-title">
  <p class="title" id="agx-title">GPU Slot Scheduler</p>
  <p class="sub">Run the same requests through both methods and find the idle slots.</p>
  <div class="seg views" role="group" aria-label="Schedule shown">${MODES.map(([k, n]) => `<button type="button" data-view="${k}">${n}</button>`).join('')}</div>
  <div class="stage dark"><canvas role="img"></canvas><p class="key"><span><i></i>One generated token</span><span><i class="idle"></i>Idle slot</span></p></div>
  <div class="fb" aria-atomic="true"></div>
  <div class="queue"></div>
  <div class="setup">
    <div class="seg" role="group" aria-label="Workload">${Object.keys(LOADS).map((k) => `<button type="button" data-load="${k}">${LOADS[k][0]}</button>`).join('')}</div>
    <div class="adder"><label class="sl"><b>New request</b><output></output><input type="range" min="1" max="12" step="1" value="5"></label><button type="button" class="btn" data-act="add">Add</button></div>
  </div>
  <table><thead><tr><th scope="col">Method</th><th scope="col">Steps</th><th scope="col">Utilization</th><th scope="col">Tokens per step</th><th scope="col">Average completion</th></tr></thead>
    <tbody>${MODES.map(([k, n]) => `<tr data-row="${k}"><th scope="row">${n.split(' ')[0]}</th><td></td><td></td><td></td><td></td></tr>`).join('')}</tbody></table>
  <div class="ctl"><button type="button" class="btn btn--primary" data-act="play"></button><button type="button" class="btn" data-act="step">Next step</button><button type="button" class="btn" data-act="reset">Reset</button></div>
  <p class="note">One step is one decode pass. Output lengths are illustrative, and prefill is not counted. Average completion counts steps from the arrival of a request to its result.</p>
</section></div>`;

  const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

  class AgenticEdInfSlotScheduler extends HTMLElement {
    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>${TEMPLATE}`;
      this.$ = (q) => root.querySelector(q);
      this.$$ = (q) => Array.from(root.querySelectorAll(q));
      this._view = 'static';
      this._load = 'mixed';
      this._len = 5;
      root.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if (d.view) this.view = d.view;
        else if (d.load) this.load(d.load);
        else if (d.act === 'add') this.add(this._len);
        else if (d.act === 'play') { if (this._timer) this.pause(); else this.play(); }
        else if (d.act === 'step') { this.pause(); this.step(); }
        else this.reset();
      });
      root.addEventListener('input', (e) => { this._len = +e.target.value; this._render(); });
      this._init();
    }

    connectedCallback() {
      if ('ResizeObserver' in window) { this._ro = new ResizeObserver(() => this._paint(1)); this._ro.observe(this.$('canvas')); }
      if ('IntersectionObserver' in window) { this._io = new IntersectionObserver((es) => { if (!es[es.length - 1].isIntersecting) this.pause(); }); this._io.observe(this); }
      this._render();
    }

    disconnectedCallback() { this.pause(); cancelAnimationFrame(this._raf); [this._ro, this._io].forEach((o) => o && o.disconnect()); }

    /* ---- Public API ---- */
    get view() { return this._view; }
    set view(v) { if (v === 'static' || v === 'continuous') { this._view = v; this._render(); } }

    get state() {
      const m = (k) => ({ ...this._metrics(k), grid: this._m[k].grid.map((r) => r.map((c) => (c ? c.name : '.')).join('')) });
      return { time: this._t, view: this._view, requests: this._req.map((r) => ({ name: r.name, length: r.len, arrival: r.at })), static: m('static'), continuous: m('continuous'), complete: this._complete() };
    }

    load(k) { if (LOADS[k]) { this._load = k; this.reset(); } }
    reset() { this.pause(); this._init(); this._render(); }

    add(n) {
      if (this._req.length >= MAX_REQ) return;
      const r = this._push(Math.min(12, Math.max(1, Math.round(n))));
      this._msg = ['', `Request ${r.name} joins the queue with ${r.len} output tokens.`, 'Both methods receive it at the same step.'];
      this._render();
    }

    play() {
      if (this._timer) return;
      if (this._complete()) this._init();
      this._timer = setInterval(() => this.step(), TICK);
      this.step();
    }

    pause() { if (this._timer) { clearInterval(this._timer); this._timer = null; this._render(); } }

    finish() { this.pause(); while (!this._complete()) this._advance(); this._after(); }

    step() {
      if (this._complete()) return;
      this._advance();
      this._after();
      this._animate();
    }

    /* ---- Internals ---- */
    _init() {
      this._t = 0;
      this._req = [];
      LOADS[this._load][1].forEach((n) => this._push(n));
      this._m = Object.fromEntries(MODES.map(([k]) => [k, { slots: Array(SLOTS).fill(null), next: 0, grid: Array.from({ length: SLOTS }, () => []), done: {}, last: 0, tokens: 0 }]));
      this._msg = ['', 'Eight requests are waiting.', 'Select Play or Next step. Static batching waits for the longest request of each batch.'];
    }

    _push(len) { const i = this._req.length; const r = { name: NAMES[i], len, at: this._t || 0, color: COLORS[i % COLORS.length] }; this._req.push(r); return r; }
    _complete() { return MODES.every(([k]) => Object.keys(this._m[k].done).length === this._req.length); }

    _metrics(k) {
      const m = this._m[k];
      const d = Object.keys(m.done);
      const at = Object.fromEntries(this._req.map((r) => [r.name, r.at]));
      return { steps: m.last, utilization: m.last ? m.tokens / (m.last * SLOTS) : 0, tokensPerStep: m.last ? m.tokens / m.last : 0, averageCompletion: d.length ? d.reduce((s, n) => s + m.done[n] - at[n], 0) / d.length : 0, done: { ...m.done } };
    }

    /* One decode pass in both schedules. */
    _advance() {
      this._t += 1;
      this._events = {};
      MODES.forEach(([k]) => {
        const m = this._m[k];
        const ev = { start: [], end: [], idle: 0 };
        if (k === 'continuous' || m.slots.every((s) => !s)) {
          m.batch = [];
          m.slots.forEach((s, i) => {
            if (!s && m.next < this._req.length) {
              const r = this._req[m.next];
              m.next += 1;
              m.slots[i] = { r, left: r.len };
              m.batch.push(r.name);
              ev.start.push(`${r.name} in slot ${i}`);
            }
          });
        }
        if (m.slots.some((s) => s)) m.last = this._t;
        m.slots.forEach((s, i) => {
          const run = s && s.left > 0;
          m.grid[i].push(run ? s.r : null);
          if (!run) { ev.idle += 1; return; }
          m.tokens += 1;
          s.left -= 1;
          if (s.left === 0) {
            ev.end.push(s.r.name);
            if (k === 'continuous') { m.done[s.r.name] = this._t; m.slots[i] = null; }
          }
        });
        if (k === 'static' && m.slots.some((s) => s) && m.slots.every((s) => !s || s.left === 0)) {
          m.slots.forEach((s) => { if (s) m.done[s.r.name] = this._t; });
          m.slots = Array(SLOTS).fill(null);
          ev.batchEnd = true;
        }
        this._events[k] = ev;
      });
    }

    _after() {
      const done = this._complete();
      if (done) {
        if (this._timer) { clearInterval(this._timer); this._timer = null; }
        const s = this._metrics('static');
        const c = this._metrics('continuous');
        const same = s.steps === c.steps;
        this._msg = [same ? 'warn' : 'good', same ? `Both methods need ${s.steps} steps.` : `Continuous batching needs ${c.steps} steps instead of ${s.steps}.`,
          same ? (Math.abs(s.averageCompletion - c.averageCompletion) < 0.01 ? 'No slot became free before the others, so there was nothing to refill.' : 'The total is the same, but continuous batching returns the shorter results earlier.') : `Slot utilization is ${(100 * c.utilization).toFixed(1)}% instead of ${(100 * s.utilization).toFixed(1)}%. Switch the view to compare the idle slots.`];
      } else {
        const e = this._events[this._view];
        const parts = [];
        if (e.start.length) parts.push(`${list(e.start)} ${e.start.length > 1 ? 'start' : 'starts'}.`);
        if (e.end.length) parts.push(`${list(e.end)} ${e.end.length > 1 ? 'generate their last tokens' : 'generates its last token'}.`);
        if (e.batchEnd) parts.push('The batch is complete, so all its results are returned.');
        else if (e.idle && this._view === 'static') parts.push(`${e.idle} ${e.idle > 1 ? 'slots wait' : 'slot waits'} for the batch to end.`);
        else if (e.idle) parts.push(`${e.idle} ${e.idle > 1 ? 'slots are' : 'slot is'} idle because no request is waiting.`);
        if (!parts.length) parts.push('All four slots generate a token.');
        this._msg = ['', `Step ${this._t}, ${this._view} batching.`, parts.join(' ')];
      }
      this._render();
      this.dispatchEvent(new CustomEvent('schedulestep', { detail: this.state, bubbles: true, composed: true }));
      if (done) this.dispatchEvent(new CustomEvent('schedulecomplete', { detail: this.state, bubbles: true, composed: true }));
    }

    _render() {
      this.$$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === this._view)));
      this.$$('[data-load]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.load === this._load)));
      this.$('output').textContent = `${this._len} ${this._len === 1 ? 'token' : 'tokens'}`;
      this.$('[data-act="add"]').disabled = this._req.length >= MAX_REQ;
      const done = this._complete();
      this.$('[data-act="play"]').textContent = this._timer ? 'Pause' : done ? 'Replay' : 'Play';
      this.$('[data-act="step"]').disabled = done;
      const m = this._m[this._view];
      const wait = this._req.slice(m.next);
      this.$('.queue').innerHTML = `<b>Queue (${this._view})</b>${wait.length ? wait.map((r) => `<span class="chip" style="background:${r.color}">${r.name} \u00B7 ${r.len}</span>`).join('') : '<span>Empty</span>'}`;
      MODES.forEach(([k]) => {
        const v = this._metrics(k);
        const row = this.$(`[data-row="${k}"]`);
        row.classList.toggle('on', k === this._view);
        const c = row.querySelectorAll('td');
        c[0].textContent = v.steps;
        c[1].textContent = v.steps ? `${(100 * v.utilization).toFixed(1)}%` : '\u2013';
        c[2].textContent = v.steps ? v.tokensPerStep.toFixed(2) : '\u2013';
        c[3].textContent = v.averageCompletion ? v.averageCompletion.toFixed(1) : '\u2013';
      });
      const fb = this.$('.fb');
      fb.setAttribute('aria-live', this._timer ? 'off' : 'polite');
      fb.className = `fb ${this._msg[0]}`;
      fb.innerHTML = `<b>${this._msg[1]}</b> ${this._msg[2]}`;
      this.$('canvas').setAttribute('aria-label', `Timeline of ${this._view} batching after ${this._t} steps. ${m.grid.map((r, i) => `Slot ${i}: ${r.length ? r.map((x) => (x ? x.name : 'idle')).join(' ') : 'empty'}`).join('. ')}.`);
      this._paint(1);
    }

    _animate() {
      cancelAnimationFrame(this._raf);
      if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const t0 = performance.now();
      const run = (t) => { const p = Math.min(1, (t - t0) / 260); this._paint(1 - (1 - p) ** 3); if (p < 1) this._raf = requestAnimationFrame(run); };
      this._paint(0);
      this._raf = requestAnimationFrame(run);
    }

    /* p: progress of the drop of the newest column, 0 to 1 */
    _paint(p) {
      const c = this.$('canvas');
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (!w || !h) return;
      const r = Math.min(window.devicePixelRatio || 1, 3);
      if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
      const g = c.getContext('2d');
      g.setTransform(r, 0, 0, r, 0, 0);
      g.clearRect(0, 0, w, h);
      const cols = w < 440 ? 14 : 20;
      const left = 42;
      const cw = (w - left - 4) / cols;
      const top = 22;
      const ch = (h - top - 4) / SLOTS;
      const grid = this._m[this._view].grid;
      const len = grid[0].length;
      const from = Math.max(0, len - cols);
      const m = this._m[this._view];
      const over = m.next >= this._req.length && m.slots.every((s) => !s) ? m.last : len;   // nothing is drawn after the last request
      const font = (px, wt) => { g.font = `${wt} ${px}px Inter,ui-sans-serif,system-ui,'Segoe UI',Arial,sans-serif`; };
      const box = (x, y, bw, bh) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, bw, bh, 4); else g.rect(x, y, bw, bh); };
      g.textBaseline = 'middle';
      font(12, 600);
      g.fillStyle = '#C3C8DC';
      g.textAlign = 'left';
      g.fillText('Step', 2, 10);
      g.textAlign = 'center';
      for (let i = 0; i < cols; i += 1) { const s = from + i + 1; if (s === 1 || s % (cw < 22 ? 4 : 2) === 0) g.fillText(String(s), left + (i + 0.5) * cw, 10); }
      for (let s = 0; s < SLOTS; s += 1) {
        const y = top + s * ch;
        g.textAlign = 'left'; g.fillStyle = '#C3C8DC'; font(12, 600);
        g.fillText(`Slot ${s}`, 2, y + ch / 2);
        for (let i = 0; i < cols; i += 1) {
          const at = from + i;
          const x = left + i * cw + 1;
          const bw = cw - 2;
          const bh = ch - 4;
          if (at >= Math.min(len, over)) { g.strokeStyle = '#2E3656'; g.lineWidth = 1; box(x + 0.5, y + 2.5, bw - 1, bh - 1); g.stroke(); continue; }
          const fresh = at === len - 1;
          const cell = grid[s][at];
          const dy = fresh ? -(1 - p) * (y + ch) : 0;
          if (!cell) {
            g.save();
            box(x, y + 2, bw, bh); g.fillStyle = '#343B58'; g.fill(); g.clip();
            g.strokeStyle = '#5A6282'; g.lineWidth = 3; g.beginPath();
            for (let k = -bh; k < bw; k += 9) { g.moveTo(x + k, y + 2 + bh); g.lineTo(x + k + bh, y + 2); }
            g.stroke(); g.restore();
          } else {
            box(x, y + 2 + dy, bw, bh); g.fillStyle = cell.color; g.fill();
            g.fillStyle = '#0B1020'; g.textAlign = 'center'; font(cw > 24 ? 14 : 12, 700);
            g.fillText(cell.name, x + bw / 2, y + ch / 2 + dy);
          }
        }
      }
    }
  }

  window.customElements.define(TAG, AgenticEdInfSlotScheduler);
})();
