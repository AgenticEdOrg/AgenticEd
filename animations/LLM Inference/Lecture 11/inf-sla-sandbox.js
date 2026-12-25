/*!
 * inf-sla-sandbox.js
 * AgenticEd Academy - LLM Inference, Lesson 11: Model Serving and Deployment
 *
 * <agenticed-inf-sla-sandbox>
 * A live simulation of a serving system: gateway, load balancer and up to eight replicas. The learner
 * chooses traffic, model, routing, replicas and limits, can stop a replica during the run, and must
 * serve at least 95% of the requests within the target for the time to first token.
 *
 * Model (ILLUSTRATIVE; it does not measure a real system):
 *   - 60 simulated seconds in steps of 0.05 s; seeded random arrivals that depend only on the pattern
 *   - 75% of the requests generate 100 tokens and 25% generate 500 (average about 200)
 *   - a replica has 12 slots and shares its throughput equally; at most 100 tokens/s per request
 *   - throughput per replica: GPT-2 XL 2,000, 8B FP16 1,000, 70B INT4 500 tokens/s (illustrative)
 *   - prefill takes 0.30 s, or 0.05 s if the replica holds the prefix (12 prefixes, room for 4)
 *   - a new or restarted replica first loads its weights (3.12, 16.06 or 35.28 GB) at 2 GB/s
 *   - a request misses the target if it is late, rejected or interrupted after its first token
 *   - one replica costs 2 US dollars per hour
 *
 * Stack: Vanilla JS + Canvas 2D inside Shadow DOM. No frameworks, no external libraries.
 *
 * Embed (two lines):
 *   <script src="/animations/inf-sla-sandbox.js" defer></script>
 *   <agenticed-inf-sla-sandbox></agenticed-inf-sla-sandbox>
 *
 * Optional CSS custom properties: --agx-font-heading, --agx-font-body.
 * Public API: configure({ traffic, model, replicas, route, target, limit }), play(), pause(),
 *   fail(), finish(), reset(), state.
 * Events (bubble, composed): servingstart, servingcomplete, replicafail. detail: state.
 *
 * Accessibility: native buttons and range inputs; the canvas has a text description; a polite live
 * region reports the start, failures and the result, but not every frame.
 * Layout: settings beside each other from 720px, stacked below. Smallest text 12px.
 */
(() => {
  'use strict';

  const TAG = 'agenticed-inf-sla-sandbox';
  if (typeof window === 'undefined' || !window.customElements || window.customElements.get(TAG)) return;

  /* ---- Simulation: seeded, independent of the drawing ---- */
  const DT = 0.05;
  const END = 60;
  const SLOTS = 12;
  const SPEED = 100;
  const MODELS = [
    { n: 'GPT-2 XL', gb: 3.115, rate: 2000 },
    { n: '8B FP16', gb: 16.061, rate: 1000 },
    { n: '70B INT4', gb: 35.277, rate: 500 },
  ];
  const TRAFFIC = {
    steady: ['Steady', () => 12],
    burst: ['Burst', (t) => (t >= 20 && t < 35 ? 24 : 8)],
    ramp: ['Ramp', (t) => 4 + (20 * t) / END],
  };
  const ROUTES = { rr: 'Round robin', least: 'Least busy', prefix: 'Prefix-aware' };
  const START = { traffic: 'burst', model: 1, replicas: 4, route: 'least', target: 1, limit: 0 };
  const loadTime = (m) => MODELS[m].gb / 2;       // seconds at an assumed 2 GB/s

  function rng(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* Arrivals depend only on the traffic pattern, so every configuration receives the same requests. */
  function arrivals(kind) {
    const r = rng(11);
    const out = [];
    let t = 0;
    while (t < END) {
      t += -Math.log(1 - r()) / 24;
      const keep = r() < TRAFFIC[kind][1](t) / 24;
      const long = r() < 0.25;
      const group = Math.floor(r() * 12);
      if (keep && t < END) out.push({ at: t, tokens: long ? 500 : 100, group });
    }
    return out;
  }

  class Sim {
    constructor(cfg) {
      this.cfg = { ...cfg };
      this.t = 0;
      this.plan = arrivals(cfg.traffic);
      this.next = 0;
      this.reps = [];
      this.turn = 0;
      this.reqs = [];
      this.rejected = 0;
      this.interrupted = 0;
      this.busy = 0;
      this.ready = 0;
      this.repTime = 0;
      this.id = 0;
      this.secs = [];
      this.moves = [];
      this.scale(cfg.replicas, true);
    }

    scale(n, now) {
      const alive = this.reps.filter((r) => !r.dead);
      for (let i = alive.length; i < n; i += 1) { this.id += 1; this.reps.push({ id: this.id, up: now ? 0 : this.t + loadTime(this.cfg.model), active: [], queue: [], seen: new Set() }); }
      for (let i = alive.length; i > n; i -= 1) this.stop(alive[i - 1], false);
      this.cfg.replicas = n;
    }

    /* A failed replica returns after its model has been loaded again. */
    fail() {
      const r = this.reps.filter((x) => !x.dead && x.up <= this.t).sort((a, b) => b.active.length - a.active.length)[0];
      if (!r) return null;
      const lost = this.stop(r, true);
      return { id: r.id, lost };
    }

    stop(r, restart) {
      const back = r.active.concat(r.queue);
      const lost = r.active.length;
      r.active = []; r.queue = []; r.seen = new Set();
      if (restart) r.up = this.t + loadTime(this.cfg.model); else { r.dead = true; this.reps = this.reps.filter((x) => x !== r); }
      back.forEach((q) => { if (q.ttft !== null) { q.broken = true; this.interrupted += 1; } q.left = q.tokens; this.route(q); });
      return lost;
    }

    route(q) {
      const ok = this.reps.filter((r) => r.up <= this.t);
      const pool = ok.length ? ok : this.reps;
      if (!pool.length) { q.rejected = true; this.rejected += 1; return; }
      const size = (r) => r.active.length + r.queue.length;
      const least = pool.reduce((a, b) => (size(b) < size(a) ? b : a));
      let to = least;
      if (this.cfg.route === 'rr') { to = pool[this.turn % pool.length]; this.turn += 1; }
      if (this.cfg.route === 'prefix') {
        const home = pool[q.group % pool.length];
        to = size(home) <= size(least) + 4 ? home : least;
      }
      to.queue.push(q);
      this.moves.push({ to: to.id, t: this.t });
    }

    waiting() { return this.reps.reduce((s, r) => s + r.queue.length, 0); }

    step() {
      this.t += DT;
      while (this.next < this.plan.length && this.plan[this.next].at <= this.t) {
        const p = this.plan[this.next];
        this.next += 1;
        const q = { ...p, left: p.tokens, ttft: null, prefill: 0 };
        this.reqs.push(q);
        if (this.cfg.limit && this.waiting() >= this.cfg.limit) { q.rejected = true; this.rejected += 1; } else this.route(q);
      }
      this.reps.forEach((r) => {
        this.repTime += DT;
        if (r.up > this.t) return;
        this.ready += DT;
        while (r.active.length < SLOTS && r.queue.length) {
          const q = r.queue.shift();
          q.prefill = r.seen.has(q.group) ? 0.05 : 0.3;
          r.seen.add(q.group);
          if (r.seen.size > 4) r.seen.delete(r.seen.values().next().value);      // room for four prefixes
          r.active.push(q);
        }
        const run = r.active.filter((q) => q.prefill <= 0).length;
        const each = run ? Math.min(MODELS[this.cfg.model].rate / run, SPEED) : 0;
        this.busy += (each * run * DT) / MODELS[this.cfg.model].rate;
        r.active.forEach((q) => {
          if (q.prefill > 0) { q.prefill -= DT; if (q.prefill <= 1e-9) { q.prefill = 0; if (q.ttft === null) q.ttft = this.t - q.at; } } else q.left -= each * DT;
        });
        r.active = r.active.filter((q) => { if (q.left <= 0) q.done = true; return q.left > 0; });
      });
      const s = Math.floor(this.t - 1e-9);
      if (!this.secs[s]) this.secs[s] = { n: 0, late: 0, wait: 0 };
      this.secs[s].wait = this.waiting();
    }

    metrics() {
      const goal = this.cfg.target;
      let ok = 0;
      let judged = 0;
      const seen = [];
      const secs = {};
      this.reqs.forEach((q) => {
        const late = q.rejected || q.broken || (q.ttft === null ? this.t - q.at > goal : q.ttft > goal);
        if (q.ttft !== null) seen.push(q.ttft);
        if (q.ttft === null && !late) return;
        judged += 1;
        if (!late) ok += 1;
        const k = Math.floor(q.at);
        secs[k] = secs[k] || [0, 0];
        secs[k][late ? 1 : 0] += 1;
      });
      seen.sort((a, b) => a - b);
      return { arrived: this.reqs.length, within: judged ? ok / judged : 1, p95: seen.length ? seen[Math.ceil(0.95 * seen.length) - 1] : 0, rejected: this.rejected, interrupted: this.interrupted, waiting: this.waiting(), load: this.ready ? this.busy / this.ready : 0, cost: this.cfg.replicas * 2, secs };
    }
  }

  const GOAL = 0.95;
  const PACE = 3;                         // simulated seconds per real second
  const TARGETS = [0.5, 1, 2, 3];
  const LIMITS = [0, 10, 20, 40];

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
.stage{margin-top:10px;padding:6px}
canvas{display:block;width:100%;height:330px}
.kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:9px}
.kpi{padding:5px 10px;border:1px solid #E6E9F0;border-radius:10px;font-size:12.5px;line-height:1.35;color:#3D4459}
.kpi b{display:block;font-family:var(--agx-font-heading);font-weight:600;font-size:17px;color:#0B1020;font-variant-numeric:tabular-nums}
.kpi.good{border-color:#A7E3CB;background:#ECFDF5}.kpi.bad{border-color:#F3BDBD;background:#FEF2F2}
.fb{margin-top:9px;min-height:8.6em}
.set{display:grid;grid-template-columns:minmax(0,1fr);gap:9px 16px;margin-top:10px}
.lbl{font-size:13px;font-weight:600;margin-bottom:3px}
.ctl{position:sticky;bottom:0;z-index:3;display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) 92px;gap:7px;margin:10px -12px 0;padding:9px 12px;border-top:1px solid #E6E9F0;background:#FFFFFF}
.ctl .btn{padding-left:6px;padding-right:6px}
.ctl [data-act="reset"]{grid-column:3;grid-row:1}
.ctl .sl{grid-column:1/3}
@container agx (min-width:480px){.kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.kpi:first-child{grid-column:span 1}.fb{min-height:5.8em}.ctl{margin:10px -18px 0;padding:9px 18px}}
@container agx (min-width:720px){
  canvas{height:238px}
  .kpis{grid-template-columns:repeat(6,minmax(0,1fr))}
  .kpi{padding:5px 8px}
  .set{grid-template-columns:repeat(2,minmax(0,1fr))}
  .fb{min-height:4.4em}
  .ctl{grid-template-columns:minmax(0,1.3fr) minmax(0,1.5fr) minmax(0,1.6fr) auto;align-items:center;margin:10px -20px 0;padding:9px 20px}
  .ctl .sl,.ctl [data-act="reset"]{grid-column:auto;grid-row:auto}
}`;

  const seg = (name, key, items) => `<div><p class="lbl">${name}</p><div class="seg" role="group" aria-label="${name}">${items.map(([v, n]) => `<button type="button" data-set="${key}" data-v="${v}">${n}</button>`).join('')}</div></div>`;
  const kpi = (k, n) => `<div class="kpi" data-k="${k}" data-box><b></b>${n}</div>`;
  const TEMPLATE = `
<div class="wrap"><section class="player" aria-labelledby="agx-title">
  <p class="title" id="agx-title">Serving Sandbox</p>
  <p class="sub">Serve 95% of the requests within the target at the lowest cost.</p>
  <div class="stage dark"><canvas role="img"></canvas></div>
  <div class="kpis">${kpi('within', 'within target')}${kpi('p95', 'p95 TTFT')}${kpi('waiting', 'waiting now')}${kpi('rejected', 'rejected')}${kpi('load', 'utilization')}${kpi('cost', 'per hour')}</div>
  <div class="fb" aria-live="polite" aria-atomic="true"></div>
  <div class="ctl">
    <button type="button" class="btn btn--primary" data-act="play"></button><button type="button" class="btn" data-act="fail">Stop a replica</button>
    <label class="sl"><b>Replicas</b><output></output><input type="range" min="1" max="8" step="1"></label>
    <button type="button" class="btn" data-act="reset">Reset</button>
  </div>
  <div class="set">
    ${seg('Traffic', 'traffic', Object.keys(TRAFFIC).map((k) => [k, TRAFFIC[k][0]]))}
    ${seg('Model', 'model', MODELS.map((m, i) => [i, m.n]))}
    ${seg('Routing', 'route', Object.entries(ROUTES))}
    ${seg('Target for the first token', 'target', TARGETS.map((t) => [t, `${t} s`]))}
    ${seg('Queue limit (all replicas)', 'limit', LIMITS.map((l) => [l, l || 'None']))}
  </div>
  <p class="note">Illustrative simulation, not a measurement. One run covers 60 simulated seconds. The number of replicas can change during a run; a new replica must first load the model.</p>
</section></div>`;

  class AgenticEdInfSlaSandbox extends HTMLElement {
    constructor() {
      super();
      this._c = { ...START };
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>${TEMPLATE}`;
      this.$ = (q) => root.querySelector(q);
      this.$$ = (q) => Array.from(root.querySelectorAll(q));
      root.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if (d.set) this.configure({ [d.set]: ['model', 'target', 'limit'].includes(d.set) ? +d.v : d.v });
        else if (d.act === 'play') { if (this._run) this.pause(); else this.play(); }
        else if (d.act === 'fail') this.fail();
        else this.reset();
      });
      root.addEventListener('input', (e) => this.configure({ replicas: +e.target.value }));
      this._fresh();
    }

    connectedCallback() {
      if ('ResizeObserver' in window) { this._ro = new ResizeObserver(() => this._paint()); this._ro.observe(this.$('canvas')); }
      if ('IntersectionObserver' in window) { this._io = new IntersectionObserver((es) => { if (!es[es.length - 1].isIntersecting) this.pause(); }); this._io.observe(this); }
      this._render();
    }

    disconnectedCallback() { this.pause(); [this._ro, this._io].forEach((o) => o && o.disconnect()); }

    /* ---- Public API ---- */
    get state() { const m = this._sim.metrics(); delete m.secs; return { ...this._c, model: MODELS[this._c.model].n, time: Math.round(this._sim.t * 100) / 100, running: Boolean(this._run), complete: this._over(), met: this._over() && m.within >= GOAL, ...m }; }

    /* The number of replicas may change during a run. Every other setting starts a new run. */
    configure(o) {
      const c = this._c;
      const n = { ...c };
      if (TRAFFIC[o.traffic]) n.traffic = o.traffic;
      if (MODELS[o.model]) n.model = o.model;
      if (ROUTES[o.route]) n.route = o.route;
      if (TARGETS.includes(o.target)) n.target = o.target;
      if (LIMITS.includes(o.limit)) n.limit = o.limit;
      if (o.replicas >= 1 && o.replicas <= 8) n.replicas = Math.round(o.replicas);
      const other = ['traffic', 'model', 'route', 'target', 'limit'].some((k) => n[k] !== c[k]);
      const grow = n.replicas - c.replicas;
      this._c = n;
      if (!other && !this._over() && this._sim.t > 0) {
        if (grow) {
          this._sim.scale(n.replicas, false);
          this._msg = ['', `The service now has ${n.replicas} ${n.replicas === 1 ? 'replica' : 'replicas'}.`, grow > 0 ? `A new replica loads the model for ${loadTime(n.model).toFixed(1)} s before it accepts requests.` : 'Requests of the removed replica move to the others.'];
        }
      } else { this.pause(); this._fresh(); }
      this._render();
    }

    play() {
      if (this._run) return;
      if (this._over()) this._fresh();
      if (this._sim.t === 0) {
        this._msg = ['', 'The run has started.', 'Change the number of replicas or stop one while requests arrive.'];
        this._emit('servingstart');
      }
      this._last = null;
      const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      let shown = 0;
      const loop = (t) => {
        const dt = this._last === null ? 0 : Math.min(0.1, (t - this._last) / 1000);
        this._last = t;
        this._owed = (this._owed || 0) + dt * PACE;
        while (this._owed >= DT && !this._over()) { this._sim.step(); this._owed -= DT; }
        if (this._over()) { this._end(); return; }
        if (!calm || t - shown > 500) { shown = t; this._live(); }
        this._run = requestAnimationFrame(loop);
      };
      this._run = requestAnimationFrame(loop);
      this._render();
    }

    pause() { if (this._run) { cancelAnimationFrame(this._run); this._run = null; this._render(); } }
    finish() { if (this._over()) this._fresh(); while (!this._over()) this._sim.step(); this._end(); }
    reset() { this.pause(); this._c = { ...START }; this._fresh(); this._render(); }

    fail() {
      if (this._over()) return;
      const f = this._sim.fail();
      if (!f) return;
      this._msg = ['warn', `Replica ${f.id} has stopped.`, `${f.lost} active ${f.lost === 1 ? 'request moves' : 'requests move'} to other replicas and must start again. The replica returns after ${loadTime(this._c.model).toFixed(1)} s, when the model has been loaded.`];
      this._render();
      this._emit('replicafail');
    }

    /* ---- Internals ---- */
    _over() { return this._sim.t >= END - 1e-6; }
    _emit(n) { this.dispatchEvent(new CustomEvent(n, { detail: this.state, bubbles: true, composed: true })); }

    _fresh() {
      this._sim = new Sim(this._c);
      this._owed = 0;
      const need = { steady: 'about 12 requests per second', burst: 'about 8 requests per second, with a burst of 24 between seconds 20 and 35', ramp: 'a rise from 4 to 24 requests per second' }[this._c.traffic];
      this._msg = ['', 'Ready to run.', `The traffic contains ${need}. Each request generates about 200 tokens on average, and one replica generates up to ${MODELS[this._c.model].rate.toLocaleString('en-US')} tokens per second.`];
    }

    _end() {
      if (this._run) cancelAnimationFrame(this._run);
      this._run = null;
      const m = this._sim.metrics();
      const pct = `${(100 * m.within).toFixed(1)}%`;
      if (m.within >= GOAL) this._msg = ['good', `Objective met: ${pct} within ${this._c.target} s.`, `The average utilization was ${(100 * m.load).toFixed(0)}%. ${this._c.replicas > 1 ? 'Try one replica fewer, or stop a replica during the run.' : 'This is the smallest possible service. It cannot tolerate a failure.'}`];
      else {
        const peak = { steady: 12, burst: 24, ramp: 24 }[this._c.traffic] * 200;
        const have = this._c.replicas * MODELS[this._c.model].rate;
        const why = peak > have ? `The highest demand is about ${peak.toLocaleString('en-US')} tokens per second, but the replicas generate at most ${have.toLocaleString('en-US')}. Add replicas, or limit the queue to protect accepted requests.` : m.interrupted > 0 ? 'Interrupted requests and the reduced capacity after the failure caused the misses.' : 'The capacity is close to the demand, so short groups of arrivals formed queues. Add a replica or choose another routing strategy.';
        this._msg = ['bad', `Objective missed: ${pct} within ${this._c.target} s.`, why];
      }
      this._render();
      this._emit('servingcomplete');
    }

    _render() {
      const c = this._c;
      this.$$('[data-set]').forEach((b) => b.setAttribute('aria-pressed', String(String(c[b.dataset.set]) === b.dataset.v)));
      const r = this.$('input[type=range]');
      r.value = c.replicas;
      this.$('output').textContent = c.replicas;
      this.$('[data-act="play"]').textContent = this._run ? 'Pause' : this._over() ? 'Run again' : this._sim.t > 0 ? 'Continue' : 'Run';
      this.$('[data-act="fail"]').disabled = this._over() || (!this._run && this._sim.t === 0);
      const fb = this.$('.fb');
      fb.className = `fb ${this._msg[0]}`;
      const html = `<b>${this._msg[1]}</b> ${this._msg[2]}`;
      if (this._html !== html) { this._html = html; fb.innerHTML = html; }
      this._live();
    }

    _live() {
      const m = this._sim.metrics();
      const on = this._sim.t > 0;
      const set = { within: on ? `${(100 * m.within).toFixed(1)}%` : '\u2013', p95: on && m.p95 ? `${m.p95.toFixed(2)} s` : '\u2013', waiting: m.waiting, rejected: m.rejected, load: on ? `${(100 * m.load).toFixed(0)}%` : '\u2013', cost: `$${m.cost}` };
      this.$$('[data-k]').forEach((n) => { n.querySelector('b').textContent = set[n.dataset.k]; });
      this.$('[data-k="within"]').className = `kpi ${on && m.arrived ? (m.within >= GOAL ? 'good' : 'bad') : ''}`;
      this._paint(m);
    }

    _paint(given) {
      const cv = this.$('canvas');
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      if (!w || !h) return;
      const m = given || this._sim.metrics();
      const d = Math.min(window.devicePixelRatio || 1, 3);
      if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
      const g = cv.getContext('2d');
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, w, h);
      const sim = this._sim;
      const t = sim.t;
      const text = (s, x, y, col, al = 'left', wt = 600) => { g.font = `${wt} 12px Inter,ui-sans-serif,system-ui,'Segoe UI',Arial,sans-serif`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
      const box = (x, y, bw, bh, rad) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, bw, bh, rad); else g.rect(x, y, bw, bh); };
      const wide = w >= 600;

      // Timeline of the traffic, one bar per simulated second
      const th = 62;
      const ty = h - 20;
      const tx = 6;
      const cw = (w - 12) / END;
      const max = 40;
      for (let s = 0; s < END; s += 1) {
        const e = (TRAFFIC[this._c.traffic][1](s + 0.5) / max) * th;
        g.fillStyle = '#262E4E'; g.fillRect(tx + s * cw, ty - e, cw - 1, e);
        const v = m.secs[s];
        if (v) {
          const a = (Math.min(v[0], max) / max) * th;
          const b = (Math.min(v[1], max - v[0]) / max) * th;
          g.fillStyle = '#34D399'; g.fillRect(tx + s * cw, ty - a, cw - 1, a);
          g.fillStyle = '#F87171'; g.fillRect(tx + s * cw, ty - a - b, cw - 1, b);
        }
      }
      if (t > 0) { g.fillStyle = '#FFFFFF'; g.fillRect(tx + Math.min(t, END) * cw - 1, ty - th, 2, th); }
      text('0 s', tx, h - 9, '#C3C8DC'); text('60 s', w - 6, h - 9, '#C3C8DC', 'right');
      text(wide ? 'Arrivals per second: green within target, red missed, grey expected' : 'Green: within target. Red: missed.', w / 2, h - 9, '#C3C8DC', 'center');

      // System: gateway on the left, replicas on the right
      const bottom = ty - th - 10;
      const gx = 6;
      const gw = wide ? 112 : 74;
      const gy = bottom / 2;
      box(gx, gy - 29, gw, 58, 10); g.fillStyle = '#1F2747'; g.fill(); g.strokeStyle = '#8B9BE8'; g.lineWidth = 1.5; g.stroke();
      text('Gateway', gx + gw / 2, gy - 12, '#FFFFFF', 'center');
      text(`${Math.floor(t)} s`, gx + gw / 2, gy + 6, '#C3C8DC', 'center');
      if (m.rejected) text(`${m.rejected} rejected`, gx + gw / 2, gy + 21, '#FCA5A5', 'center');
      const cols = 2;
      const rx = gx + gw + (wide ? 96 : 34);
      const rw = (w - 6 - rx - 8 * (cols - 1)) / cols;
      const rows = 4;
      const rh = (bottom - 6 - 6 * (rows - 1)) / rows;
      const at = {};
      sim.reps.forEach((r, i) => {
        const x = rx + (i % cols) * (rw + 8);
        const y = 4 + Math.floor(i / cols) * (rh + 6);
        at[r.id] = [x, y + rh / 2];
        const loading = r.up > t;
        const q = r.queue.length;
        box(x, y, rw, rh, 8);
        g.fillStyle = loading ? '#2A2333' : '#1A2240'; g.fill();
        g.strokeStyle = loading ? '#F59E0B' : q ? '#F87171' : '#4A5AA0'; g.lineWidth = 1.5; g.stroke();
        text(`R${r.id}`, x + 8, y + rh / 2 - (wide ? 0 : 9), '#FFFFFF');
        const lx = x + (wide ? 36 : 8);
        const ly = y + rh / 2 + (wide ? 0 : 9);
        if (loading) {
          const p = 1 - (r.up - t) / loadTime(this._c.model);
          text(wide ? `Loading ${(r.up - t).toFixed(1)} s` : `${(r.up - t).toFixed(1)} s`, x + rw - 8, y + rh / 2 - (wide ? 0 : 9), '#FCD34D', 'right');
          const bw = wide ? rw - 150 : rw - 16;
          g.fillStyle = '#4B3A1C'; g.fillRect(lx, ly - 4, bw, 8); g.fillStyle = '#F59E0B'; g.fillRect(lx, ly - 4, bw * Math.max(0, p), 8);
          return;
        }
        const sw = (wide ? rw - 128 : rw - 16) / SLOTS;
        for (let k = 0; k < SLOTS; k += 1) { const a = r.active[k]; g.fillStyle = !a ? '#303A66' : a.prefill > 0 ? '#FBBF24' : '#A78BFA'; g.fillRect(lx + k * sw, ly - (wide ? 7 : 5), Math.max(2, sw - 2), wide ? 14 : 10); }
        text(wide ? `${q} waiting` : `Q ${q}`, x + rw - 8, y + rh / 2 - (wide ? 0 : 9), q ? '#FCA5A5' : '#C3C8DC', 'right');
      });

      // Requests that move from the gateway to a replica
      sim.moves = sim.moves.filter((v) => t - v.t < 0.7);
      sim.moves.forEach((v) => {
        const e = at[v.to];
        if (!e) return;
        const p = (t - v.t) / 0.7;
        g.fillStyle = '#7DD3FC'; g.beginPath(); g.arc(gx + gw + (e[0] - gx - gw) * p, gy + (e[1] - gy) * p, 3.5, 0, Math.PI * 2); g.fill();
      });
      if (wide) { const mid = (gx + gw + rx) / 2; text('Load', mid, 10, '#C3C8DC', 'center'); text('balancer', mid, 25, '#C3C8DC', 'center'); }
      cv.setAttribute('aria-label', `Serving system after ${Math.floor(t)} of 60 simulated seconds: ${sim.reps.length} replicas, ${m.waiting} requests waiting, ${m.rejected} rejected.`);
    }
  }

  window.customElements.define(TAG, AgenticEdInfSlaSandbox);
})();
