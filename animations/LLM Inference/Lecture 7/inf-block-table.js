/*!
 * inf-block-table.js
 * AgenticEd Academy - LLM Inference, Lesson 7: KV Caching and PagedAttention
 *
 * <agenticed-inf-block-table>
 * Two memory pools of 24 blocks receive the same requests. The left pool needs neighbouring blocks
 * (contiguous allocation, first gap that fits). The right pool uses any free blocks and records them
 * in a block table (PagedAttention). Finishing requests leaves gaps that stop only the left pool.
 *
 * Model: one block = 16 tokens of the GPT-2 KV cache = 16 x 73,728 = 1,179,648 bytes (FP32).
 * Request sizes are illustrative. Both pools give a request the same number of blocks, so the lab
 * isolates external fragmentation. A real contiguous reservation would also reserve the maximum length.
 *
 * Stack: Vanilla JS inside Shadow DOM. No frameworks, no external libraries.
 *
 * Embed (two lines):
 *   <script src="/animations/inf-block-table.js" defer></script>
 *   <agenticed-inf-block-table></agenticed-inf-block-table>
 *
 * Optional CSS custom properties: --agx-font-heading, --agx-font-body.
 * Public API: add(blocks), finish(name), select(name), next(), reset(), state.
 * Events (bubble, composed): poolchange. detail: state.
 *
 * Accessibility: requests are native buttons; each pool has a text summary; one polite live region
 * reports every arrival and release. Blocks carry the request letter and the logical number.
 * Layout: pools side by side from 480px, stacked below. Smallest text 12px.
 */
(() => {
  'use strict';

  const TAG = 'agenticed-inf-block-table';
  if (typeof window === 'undefined' || !window.customElements || window.customElements.get(TAG)) return;

  const N = 24;
  const TOKENS = 16;
  const START = [5, 4, 6, 4, 3];
  const SIZES = [3, 5, 8];
  const MAX_REQ = 9;
  const NAMES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const COLORS = ['#7CB5FA', '#F9A8D4', '#86E0B0', '#FCD34D', '#C4B5FD', '#FDBA74', '#67E8F9', '#BEF264', '#FDA4AF'];
  const GUIDE = [['Finish request B', (e) => e._finish('B')], ['Finish request D', (e) => e._finish('D')], ['Add a request with 8 blocks', (e) => e._add(8)]];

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
.pools{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin-top:10px}
.pool{padding:10px 11px 9px;transition:box-shadow .3s ease}
.pool h3{font-family:var(--agx-font-heading);font-weight:600;font-size:15px;line-height:1.3;color:#FFFFFF}
.pool.wait{box-shadow:inset 0 0 0 2px #F59E0B}
.cells{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px;margin-top:7px}
.cell{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:42px;border:1.5px dashed #4A5378;border-radius:7px;font-size:12px;line-height:1.15;color:#A9B0CC;font-variant-numeric:tabular-nums;transition:background-color .3s ease,border-color .3s ease}
.cell.on{border-style:solid;color:#0B1020;cursor:pointer;animation:agx-in .35s ease both}
.cell b{font-weight:700;font-size:13.5px}
.cell.sel{border-color:#FFFFFF;box-shadow:0 0 0 1.5px #FFFFFF}
@keyframes agx-in{from{opacity:0;transform:scale(.7)}to{opacity:1;transform:none}}
.stat{margin-top:7px;font-size:12.5px;line-height:1.45;color:#C3C8DC}
.stat b{color:#FFFFFF;font-weight:600}
.stat .w{color:#FCD34D;font-weight:600}
.reqs{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px;font-size:13px}
.reqs>b{font-weight:600}
.req{min-width:44px;min-height:40px;margin:0;padding:6px 9px;border:2px solid transparent;border-radius:9px;color:#0B1020;font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.req[aria-pressed="true"]{border-color:#0B1020}
.table{margin-top:9px;padding:9px 11px;border:1px solid #E6E9F0;border-radius:11px;font-size:13px;line-height:1.45;min-height:124px}
.table h3{font-family:var(--agx-font-heading);font-weight:600;font-size:14.5px;line-height:1.3}
.maps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin-top:6px}
.map{display:flex;flex-wrap:wrap;justify-content:center;gap:0 5px;padding:4px 3px;border-radius:7px;background:#F5F3FF;font-size:12.5px;line-height:1.4;font-variant-numeric:tabular-nums}
.map b{font-weight:600}
.table p{margin-top:6px;color:#3D4459}
.fb{margin-top:10px;min-height:5.8em}
.ctl{position:sticky;bottom:0;z-index:3;display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 88px;gap:7px;margin:10px -12px 0;padding:9px 12px;border-top:1px solid #E6E9F0;background:#FFFFFF}
.ctl .btn{padding-left:6px;padding-right:6px}
/* The last column of the second row stays empty on phones: the site places its Feedback button there. */
.ctl .btn--primary{grid-column:1/4}
.ctl [data-act="reset"]{grid-column:4;grid-row:1}
@container agx (min-width:480px){
  .pools{grid-template-columns:repeat(2,minmax(0,1fr))}
  .cells{grid-template-columns:repeat(6,minmax(0,1fr))}
  .maps{grid-template-columns:repeat(8,minmax(0,1fr))}
  .table{min-height:94px}
  .fb{min-height:4.4em}
  .ctl{margin:10px -18px 0;padding:9px 18px}
}
@container agx (min-width:720px){
  .cells{grid-template-columns:repeat(8,minmax(0,1fr))}
  .cell{min-height:38px}
  .ctl{grid-template-columns:minmax(0,2.1fr) repeat(3,minmax(0,1fr)) auto;margin:10px -20px 0;padding:9px 20px}
  .ctl .btn--primary,.ctl [data-act="reset"]{grid-column:auto;grid-row:auto}
}`;

  const pool = (k, title) => `<div class="pool dark" data-pool="${k}"><h3>${title}</h3><div class="cells" aria-hidden="true">${'<div class="cell"></div>'.repeat(N)}</div><p class="stat"></p></div>`;

  const TEMPLATE = `
<div class="wrap"><section class="player" aria-labelledby="agx-title">
  <p class="title" id="agx-title">Block-Table Packing Lab</p>
  <p class="sub">Send the same requests to two memory pools and compare where they fit.</p>
  <div class="pools">${pool('c', 'Contiguous allocation')}${pool('p', 'PagedAttention')}</div>
  <div class="reqs" role="group" aria-label="Active requests. Select one to see its block table."></div>
  <div class="table"></div>
  <div class="fb" aria-live="polite" aria-atomic="true"></div>
  <div class="ctl">
    <button type="button" class="btn btn--primary" data-act="next"></button>
    ${SIZES.map((s) => `<button type="button" class="btn" data-add="${s}" aria-label="Add a request with ${s} blocks">Add ${s}</button>`).join('')}
    <button type="button" class="btn" data-act="reset">Reset</button>
  </div>
  <p class="note">Each cell is one block of 16 tokens. In a cell, the letter is the request and the small number is its logical block. Request sizes are illustrative.</p>
</section></div>`;

  class AgenticEdInfBlockTable extends HTMLElement {
    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>${TEMPLATE}`;
      this.$ = (q) => root.querySelector(q);
      this.$$ = (q) => Array.from(root.querySelectorAll(q));
      root.addEventListener('click', (e) => {
        const cell = e.target.closest && e.target.closest('.cell.on');
        if (cell) { this.select(cell.dataset.name); return; }
        const b = e.target.closest && e.target.closest('button');
        if (!b) return;
        if (b.dataset.add) this.add(+b.dataset.add);
        else if (b.dataset.req) this.select(b.dataset.req);
        else if (b.dataset.act === 'finish') { this.finish(this._sel); this.$('.reqs button') && this.$('.reqs button').focus({ preventScroll: true }); }
        else if (b.dataset.act === 'next') this.next();
        else this.reset();
      });
      this._init();
    }

    connectedCallback() { this._render(); }

    /* ---- Public API ---- */
    get state() {
      const of = (k) => ({ pool: this._pool[k].map((x) => (x ? x.name : null)), free: this._free(k), largestGap: this._gap(k), waiting: this._req.filter((r) => !r[k]).map((r) => r.name) });
      return { contiguous: of('c'), paged: of('p'), selected: this._sel, blockTables: Object.fromEntries(this._req.filter((r) => r.p).map((r) => [r.name, r.p.slice()])) };
    }

    add(n) { if (this._req.length < MAX_REQ) { this._step = null; this._add(Math.min(N, Math.max(1, Math.round(n)))); this._done(); } }
    finish(name) { if (this._req.some((r) => r.name === name)) { this._step = null; this._finish(name); this._done(); } }
    select(name) { if (this._req.some((r) => r.name === name)) { this._sel = name; this._render(); } }

    next() {
      if (this._step === null || this._step >= GUIDE.length) { this.reset(); return; }
      GUIDE[this._step][1](this);
      this._step += 1;
      this._done();
    }

    reset() { this._init(); this._done(); }

    /* ---- Internals ---- */
    _init() {
      this._pool = { c: Array(N).fill(null), p: Array(N).fill(null) };
      this._req = [];
      this._id = 0;
      START.forEach((n) => this._add(n));
      this._sel = 'B';
      this._step = 0;
      this._msg = ['', 'Both pools hold the same five requests.', 'Two blocks are free. Finish some requests and watch where the free blocks appear.'];
    }

    _done() { this._render(); this.dispatchEvent(new CustomEvent('poolchange', { detail: this.state, bubbles: true, composed: true })); }
    _free(k) { return this._pool[k].filter((x) => !x).length; }

    _gap(k) {
      let best = 0;
      let run = 0;
      this._pool[k].forEach((x) => { run = x ? 0 : run + 1; best = Math.max(best, run); });
      return best;
    }

    /* Places a request in one pool. Returns the physical blocks, or null when it must wait. */
    _place(k, r) {
      const p = this._pool[k];
      let spots = null;
      if (k === 'p') {
        const f = p.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
        if (f.length >= r.size) spots = f.slice(0, r.size);
      } else {
        for (let s = 0; s + r.size <= N && !spots; s += 1) if (p.slice(s, s + r.size).every((x) => !x)) spots = Array.from({ length: r.size }, (_, i) => s + i);
      }
      if (spots) spots.forEach((at, i) => { p[at] = { name: r.name, logical: i }; });
      r[k] = spots;
      return spots;
    }

    _add(size) {
      while (this._req.some((r) => r.name === NAMES[this._id % NAMES.length])) this._id += 1;
      const used = this._req.map((r) => r.color);
      const r = { name: NAMES[this._id % NAMES.length], size, color: COLORS.find((c) => !used.includes(c)) };
      this._id += 1;
      const free = { c: this._free('c'), p: this._free('p') };
      const gap = this._gap('c');
      this._req.push(r);
      const c = this._place('c', r);
      const p = this._place('p', r);
      this._sel = r.name;
      if (c && p) this._msg = ['good', `Request ${r.name} fits in both pools.`, `It needs ${size} blocks.`];
      else if (p) this._msg = ['warn', `Request ${r.name} waits only under contiguous allocation.`, `It needs ${size} neighbouring blocks. ${free.c} blocks are free, but the largest gap has ${gap}. PagedAttention uses any ${size} free blocks.`];
      else if (c) this._msg = ['warn', `Request ${r.name} waits only under PagedAttention.`, 'The paged pool holds more requests at the moment, so it has fewer free blocks.'];
      else this._msg = ['bad', `Request ${r.name} waits in both pools.`, `It needs ${size} blocks, and only ${free.p} ${free.p === 1 ? 'is' : 'are'} free in the paged pool. This is a real shortage of memory, not fragmentation.`];
    }

    _finish(name) {
      const r = this._req.find((x) => x.name === name);
      const placed = {};
      this._req = this._req.filter((x) => x !== r);
      ['c', 'p'].forEach((k) => {
        this._pool[k] = this._pool[k].map((x) => (x && x.name === name ? null : x));
        placed[k] = this._req.filter((x) => !x[k] && this._place(k, x)).map((x) => x.name);
      });
      const started = [['c', 'contiguous pool'], ['p', 'paged pool']].filter(([k]) => placed[k].length).map(([k, n]) => `${placed[k].join(' and ')} can start in the ${n}`);
      this._msg = ['', `Request ${name} has finished and its blocks are free.`, started.length ? `${started.join('; ')}.` : `The largest gap in the contiguous pool is now ${this._gap('c')} of ${this._free('c')} free blocks.`];
      if (this._sel === name) this._sel = this._req.length ? this._req[0].name : null;
    }

    _render() {
      const by = Object.fromEntries(this._req.map((r) => [r.name, r]));
      ['c', 'p'].forEach((k) => {
        const box = this.$(`[data-pool="${k}"]`);
        box.querySelectorAll('.cell').forEach((n, i) => {
          const x = this._pool[k][i];
          const key = x ? `${x.name}${x.logical}` : '';
          if (n.dataset.key !== key) {
            n.dataset.key = key;
            n.dataset.name = x ? x.name : '';
            n.innerHTML = x ? `<b>${x.name}</b><span>${x.logical}</span>` : '';
            n.style.backgroundColor = x ? by[x.name].color : '';
          }
          n.className = `cell${x ? ' on' : ''}${x && x.name === this._sel ? ' sel' : ''}`;
        });
        const wait = this._req.filter((r) => !r[k]).map((r) => r.name);
        box.classList.toggle('wait', wait.length > 0);
        box.querySelector('.stat').innerHTML = `Free: <b>${this._free(k)}</b> \u00B7 ${k === 'c' ? `Largest gap: <b>${this._gap(k)}</b>` : `Usable for one request: <b>${this._free(k)}</b>`}<br>${wait.length ? `<span class="w">Waiting: ${wait.join(', ')}</span>` : 'Waiting: none'}`;
      });

      this.$('.reqs').innerHTML = this._req.length
        ? `<b>Requests</b>${this._req.map((r) => `<button type="button" class="req" data-req="${r.name}" aria-pressed="${r.name === this._sel}" style="background:${r.color}" aria-label="Request ${r.name}, ${r.size} blocks">${r.name} \u00B7 ${r.size}</button>`).join('')}`
        : '<b>Requests</b><span>None. Add a request.</span>';

      const r = by[this._sel];
      const t = this.$('.table');
      if (!r) t.innerHTML = '<h3>Block table</h3><p>Add a request to see its block table.</p>';
      else {
        t.innerHTML = `<h3>Block table of request ${r.name} (logical \u2192 physical)</h3>${r.p ? `<div class="maps">${r.p.map((v, i) => `<span class="map">${i} \u2192 <b>${v}</b></span>`).join('')}</div>` : '<p>No table yet: the request is waiting for free blocks.</p>'}
          <p>${r.c ? `Contiguous allocation needs only the first block, ${r.c[0]}, and the length, ${r.size}.` : 'Under contiguous allocation, this request is still waiting.'} Capacity: ${r.size * TOKENS} tokens.</p>`;
      }

      const fb = this.$('.fb');
      fb.className = `fb ${this._msg[0]}`;
      fb.innerHTML = `<b>${this._msg[1]}</b> ${this._msg[2]}`;

      const nx = this.$('[data-act="next"]');
      nx.textContent = this._step !== null && this._step < GUIDE.length ? `Next: ${GUIDE[this._step][0].toLowerCase().replace(/ b$/, ' B').replace(/ d$/, ' D')}` : 'Restart the example';
      this.$$('[data-add]').forEach((b) => { b.disabled = this._req.length >= MAX_REQ; });
      if (r) {
        const f = document.createElement('button');
        f.type = 'button'; f.className = 'btn'; f.dataset.act = 'finish'; f.textContent = `Finish ${r.name}`;
        this.$('.reqs').appendChild(f);
      }
    }
  }

  window.customElements.define(TAG, AgenticEdInfBlockTable);
})();
