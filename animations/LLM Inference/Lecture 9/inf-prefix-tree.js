/*!
 * inf-prefix-tree.js
 * AgenticEd Academy - LLM Inference, Lesson 9: Inference Engines: vLLM and SGLang
 *
 * <agenticed-inf-prefix-tree>
 * An ordering puzzle. The learner sends six requests to an engine that stores its KV cache as a
 * prefix tree. Matching nodes are reused, new nodes are computed, and the least recently used leaf
 * is removed when the cache is full. The aim is to compute as few prefill tokens as possible.
 *
 * Model (illustrative token counts, exact arithmetic):
 *   request = system prompt 32 + document A or B 64 + question 16 = 112 tokens
 *   without prefix caching: 6 x 112 = 672 computed tokens
 *   capacity 144: grouped order 256, alternating order 512. Capacity 256: every order 256.
 *   Nodes of the current request are never removed.
 *
 * Stack: Vanilla JS inside Shadow DOM. No frameworks, no external libraries.
 *
 * Embed (two lines):
 *   <script src="/animations/inf-prefix-tree.js" defer></script>
 *   <agenticed-inf-prefix-tree></agenticed-inf-prefix-tree>
 *
 * Optional CSS custom properties: --agx-font-heading, --agx-font-body.
 * Public API: send('A1'), run('grouped' | 'alternating'), configure({ capacity: 144 | 256 }), reset(), state.
 * Events (bubble, composed): prefixrequest, prefixcomplete. detail: state.
 *
 * Accessibility: requests are native buttons; the tree is described in text; one polite live region
 * reports reused, computed and removed tokens. States use words and borders as well as colour.
 * Layout: tree above the requests at every width. Smallest text 12px.
 */
(() => {
  'use strict';

  const TAG = 'agenticed-inf-prefix-tree';
  if (typeof window === 'undefined' || !window.customElements || window.customElements.get(TAG)) return;

  const REQ = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'];
  const ORDERS = { grouped: ['A1', 'A2', 'A3', 'B1', 'B2', 'B3'], alternating: ['A1', 'B1', 'A2', 'B2', 'A3', 'B3'] };
  const SIZE = { S: 32, A: 64, B: 64 };
  const size = (n) => SIZE[n] || 16;
  const path = (r) => ['S', r[0], r];
  const kids = (n) => (n === 'S' ? ['A', 'B'] : n.length === 1 ? REQ.filter((r) => r[0] === n) : []);
  const label = (n) => (n === 'S' ? 'System prompt' : n.length === 1 ? `Document ${n}` : `Q ${n}`);
  const CAPS = [144, 256];
  const TOTAL = 112;
  const BEST = 256;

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
.stage{margin-top:10px;padding:10px 10px 11px}
.tree{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:18px 5px}
.node{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:50px;padding:4px 2px;border:1.5px dashed #5A6282;border-radius:9px;font-size:12px;line-height:1.3;text-align:center;color:#B7BDD4;transition:background-color .35s ease,border-color .35s ease,color .35s ease}
.node b{font-weight:600;font-size:13px}
.n-S{grid-column:1/-1}
.n-A,.n-B{grid-column:span 3}
.node:not(.n-S)::before{content:"";position:absolute;left:50%;top:-18.5px;height:17px;border-left:2px solid #5A6282}
.node.cached{border-style:solid;border-color:#8E97BD;background:#2A3154;color:#FFFFFF}
.node.reused{border-style:solid;border-color:#6EE7B7;background:#065F46;color:#FFFFFF}
.node.computed{border-style:solid;border-color:#DDD6FE;background:#6D28D9;color:#FFFFFF}
.node.removed{border-color:#FCA5A5;color:#FECACA}
.node.reused::before{border-color:#6EE7B7}
.node.computed::before{border-color:#C4B5FD}
.node.computed,.node.reused{animation:agx-pop .4s ease both}
@keyframes agx-pop{from{transform:scale(.94)}to{transform:none}}
.meter{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;margin-top:11px;font-size:12.5px;color:#C3C8DC}
.bar{height:12px;border-radius:6px;background:#2A3154;overflow:hidden}
.bar i{display:block;height:100%;width:0;background:#8B9BE8;transition:width .4s ease}
.meter b{color:#FFFFFF;font-weight:600;font-variant-numeric:tabular-nums}
.row{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px;margin-top:11px}
.lbl{font-size:13.5px;font-weight:600;grid-column:1/-1}
.send{min-height:46px;margin:0;padding:5px 4px;border:1.5px solid #C3C8D6;border-radius:10px;background:#FFFFFF;color:#0B1020;font:inherit;font-size:14px;font-weight:600;line-height:1.3;cursor:pointer}
.send small{display:block;font-size:12px;font-weight:400;color:#3D4459;min-height:1.3em}
.send:hover:not(:disabled){border-color:#8B5CF6}
.send:disabled{background:#F1F3F8;color:#3D4459;cursor:default}
.score{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:10px}
.score div{padding:6px 10px;border:1px solid #E6E9F0;border-radius:10px;font-size:12.5px;line-height:1.4;color:#3D4459}
.score b{display:block;font-family:var(--agx-font-heading);font-weight:600;font-size:18px;color:#0B1020;font-variant-numeric:tabular-nums}
.fb{margin-top:10px;min-height:7.2em}
.ctl{position:sticky;bottom:0;z-index:3;display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) 92px;gap:7px;margin:10px -12px 0;padding:9px 12px;border-top:1px solid #E6E9F0;background:#FFFFFF}
.ctl .btn{padding-left:6px;padding-right:6px}
.ctl .seg{grid-column:1/3;align-items:center}
.ctl [data-act="reset"]{grid-column:3;grid-row:1}
.node .w{display:none}
@container agx (min-width:480px){.node .w{display:inline}.node .s{display:none}.fb{min-height:4.4em}.ctl{margin:10px -18px 0;padding:9px 18px}}
@container agx (min-width:720px){
  .ctl{grid-template-columns:minmax(0,1fr) minmax(0,1.1fr) minmax(0,1.6fr) auto;margin:10px -20px 0;padding:9px 20px}
  .ctl .seg,.ctl [data-act="reset"]{grid-column:auto;grid-row:auto}
}`;

  const node = (n) => `<div class="node n-${n}" data-node="${n}" data-box><b>${label(n)}</b><span></span></div>`;
  const TEMPLATE = `
<div class="wrap"><section class="player" aria-labelledby="agx-title">
  <p class="title" id="agx-title">Prefix-Tree Puzzle</p>
  <p class="sub">Send all six requests while computing as few tokens as possible.</p>
  <div class="stage dark">
    <div class="tree" role="img">${['S', 'A', 'B', ...REQ].map(node).join('')}</div>
    <div class="meter"><span>Cache</span><span class="bar"><i></i></span><b class="use"></b></div>
  </div>
  <div class="row" role="group" aria-label="Choose the next request"><span class="lbl">Choose the next request</span>${REQ.map((r) => `<button type="button" class="send" data-send="${r}">${r}<small></small></button>`).join('')}</div>
  <div class="fb" aria-live="polite" aria-atomic="true"></div>
  <div class="score"><div data-box>Computed<b data-s="c"></b></div><div data-box>Reused<b data-s="r"></b></div><div data-box>Hit rate<b data-s="h"></b></div></div>
  <div class="ctl">
    <button type="button" class="btn" data-run="grouped">Run grouped</button><button type="button" class="btn" data-run="alternating">Run alternating</button>
    <div class="seg" role="group" aria-label="Cache capacity">${CAPS.map((c) => `<button type="button" data-cap="${c}">${c} tokens</button>`).join('')}</div>
    <button type="button" class="btn" data-act="reset">Reset</button>
  </div>
  <p class="note">Token counts are illustrative. Without prefix caching, the six requests need 672 computed tokens. When the cache is full, the least recently used leaf is removed first.</p>
</section></div>`;

  class AgenticEdInfPrefixTree extends HTMLElement {
    constructor() {
      super();
      this._cap = 144;
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>${TEMPLATE}`;
      this.$ = (q) => root.querySelector(q);
      this.$$ = (q) => Array.from(root.querySelectorAll(q));
      root.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('button');
        if (!b) return;
        this._stop();
        if (b.dataset.send) {
          this.send(b.dataset.send);
          const next = this.$('.send:not(:disabled)');
          if (next) next.focus({ preventScroll: true });
        } else if (b.dataset.run) this.run(b.dataset.run);
        else if (b.dataset.cap) this.configure({ capacity: +b.dataset.cap });
        else this.reset();
      });
      this._init();
    }

    connectedCallback() { this._render(); }
    disconnectedCallback() { this._stop(); }

    /* ---- Public API ---- */
    get state() { return { capacity: this._cap, order: this._order.slice(), computed: this._c, reused: this._r, hitRate: this._c + this._r ? this._r / (this._c + this._r) : 0, used: this._used(), cached: Object.keys(this._t), removed: this._removed.slice(), complete: this._order.length === REQ.length }; }

    configure(o) { if (CAPS.includes(o.capacity)) { this._cap = o.capacity; this.reset(); } }
    reset() { this._stop(); this._init(); this._render(); }

    /* Sends the six requests in a fixed order, one every 0.9 seconds. */
    run(name) {
      if (!ORDERS[name]) return;
      this.reset();
      let i = 0;
      const go = () => { this.send(ORDERS[name][i]); i += 1; if (i >= REQ.length) this._stop(); };
      this._timer = setInterval(go, 900);
      go();
    }

    send(r) {
      if (!REQ.includes(r) || this._order.includes(r)) return;
      this._time += 1;
      const p = path(r);
      const hit = p.filter((n) => this._t[n]);
      const fresh = p.filter((n) => !this._t[n]);
      p.forEach((n) => { this._t[n] = this._time; });
      const removed = [];
      while (this._used() > this._cap) {
        const leaves = Object.keys(this._t).filter((n) => !p.includes(n) && !kids(n).some((k) => this._t[k]));
        if (!leaves.length) break;
        const old = leaves.reduce((a, b) => (this._t[b] < this._t[a] ? b : a));
        delete this._t[old];
        removed.push(old);
      }
      const sum = (a) => a.reduce((s, n) => s + size(n), 0);
      this._mark = { hit, fresh };
      this._removed = removed;
      this._order.push(r);
      this._cost[r] = sum(fresh);
      this._c += sum(fresh);
      this._r += sum(hit);
      const names = (a) => a.map((n) => label(n).replace('System', 'system').replace('Document', 'document').replace('Q ', 'question ')).join(', ');
      const lost = removed.filter((n) => n.length === 1);
      if (this._order.length === REQ.length) {
        const best = this._c === BEST;
        this._msg = [best ? 'good' : 'warn', `All requests sent: ${this._c} tokens computed.`,
          this._cap >= 256 ? 'The complete tree fits in the cache, so every order gives this result.' : best ? 'This is the lowest possible value for this capacity. Requests that share a document were sent together.' : `The lowest possible value is ${BEST}. ${this._c - BEST} tokens were computed again after their document had been removed.`];
      } else {
        this._msg = ['', `${r}: ${sum(hit)} tokens reused, ${sum(fresh)} computed.`, removed.length ? `Removed to make space: ${names(removed)}.${lost.length ? ` The next request about document ${lost[0]} must compute it again.` : ''}` : hit.length ? `Reused: ${names(hit)}.` : 'The cache was empty, so nothing could be reused.'];
      }
      this._render();
      const ev = (n) => this.dispatchEvent(new CustomEvent(n, { detail: this.state, bubbles: true, composed: true }));
      ev('prefixrequest');
      if (this._order.length === REQ.length) ev('prefixcomplete');
    }

    /* ---- Internals ---- */
    _init() {
      this._t = {}; this._time = 0; this._order = []; this._cost = {}; this._c = 0; this._r = 0; this._removed = []; this._mark = { hit: [], fresh: [] };
      this._msg = ['', 'The cache is empty.', `Each request has ${TOTAL} tokens: a system prompt, a document and a question. Choose the first request.`];
    }

    _stop() { clearInterval(this._timer); this._timer = null; }
    _used() { return Object.keys(this._t).reduce((s, n) => s + size(n), 0); }

    _render() {
      const words = [];
      this.$$('[data-node]').forEach((el) => {
        const n = el.dataset.node;
        const st = this._mark.hit.includes(n) ? 'reused' : this._mark.fresh.includes(n) ? 'computed' : this._t[n] ? 'cached' : this._removed.includes(n) ? 'removed' : 'absent';
        el.className = `node n-${n} ${st}`;
        // Six leaves share one row, so phones show a shorter word for the same state.
        const short = { computed: 'new', cached: 'kept', removed: 'gone', reused: 'hit', absent: '16' }[st];
        el.querySelector('span').innerHTML = n.length === 2 ? `<span class="w">${st === 'absent' ? '16 tokens' : st}</span><span class="s">${short}</span>` : `${size(n)} tokens \u00B7 ${st === 'absent' ? 'not cached' : st}`;
        words.push(`${label(n)}: ${st === 'absent' ? 'not cached' : st}`);
      });
      this.$('.tree').setAttribute('aria-label', `Prefix tree. ${words.join('. ')}.`);
      const used = this._used();
      this.$('.bar i').style.width = `${(100 * used) / this._cap}%`;
      this.$('.use').textContent = `${used} / ${this._cap} tokens`;
      this.$$('[data-send]').forEach((b) => {
        const r = b.dataset.send;
        const at = this._order.indexOf(r);
        b.disabled = at >= 0;
        b.querySelector('small').textContent = at >= 0 ? `+${this._cost[r]}` : 'send';
        b.setAttribute('aria-label', at >= 0 ? `${r}, sent as request ${at + 1}, ${this._cost[r]} tokens computed` : `Send ${r}: document ${r[0]}, question ${r[1]}`);
      });
      this.$$('[data-cap]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.cap === this._cap)));
      const all = this._c + this._r;
      const set = { c: this._c, r: this._r, h: all ? `${((100 * this._r) / all).toFixed(1)}%` : '\u2013' };
      this.$$('[data-s]').forEach((n) => { n.textContent = set[n.dataset.s]; });
      const fb = this.$('.fb');
      fb.className = `fb ${this._msg[0]}`;
      fb.innerHTML = `<b>${this._msg[1]}</b> ${this._msg[2]}`;
    }
  }

  window.customElements.define(TAG, AgenticEdInfPrefixTree);
})();
