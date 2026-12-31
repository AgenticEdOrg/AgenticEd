import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TOKENS, PARTS, BLOCK, C, N_BLOCKS } from './data.js';
import { TransformerScene } from './scene.js';

const TAG = 'agenticed-llm-transformer-3d';
const SCRIPT_SRC = (document.currentScript && document.currentScript.src) || '';
const TITLE = 'Explore a transformer in 3D';
const INTRO = 'GPT-2 Small, processing “Write a short birthday message for my grandma”. The eight tokens pass through the 12 blocks together. Select any part, or open a block to look inside.';

const CSS = `
:host{display:block;margin:28px 0;color:#0B1020;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.6;-webkit-font-smoothing:antialiased;text-align:left}
:host([hidden]){display:none}
*{box-sizing:border-box}
.root{container-type:inline-size}
.card{background:#fff;border:1px solid #E7E8F0;border-radius:22px;padding:24px;box-shadow:0 1px 2px rgba(11,16,32,.04),0 4px 14px -6px rgba(11,16,32,.08)}
.title{font-family:Outfit,Inter,sans-serif;font-size:20px;font-weight:600;line-height:1.25;letter-spacing:-.005em;margin:0 0 4px}
.intro{font-size:14.5px;color:#5B6175;margin:0 0 14px}
.stage{position:relative;aspect-ratio:16/9;border-radius:16px;overflow:hidden;outline:none;touch-action:pan-y;border:1px solid #EEF0F6;
  background:radial-gradient(60% 70% at 15% 0%,rgba(237,233,254,.9),transparent 70%),radial-gradient(55% 65% at 100% 10%,rgba(224,242,254,.9),transparent 70%),linear-gradient(180deg,#FCFCFF,#F4F5FB)}
.stage:focus-visible{outline:3px solid #8B5CF6;outline-offset:3px}
canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab}
canvas.is-pick{cursor:pointer}canvas.is-drag{cursor:grabbing}
.labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.lbl{position:absolute;left:0;top:0;font:600 12.5px/1.25 Inter,system-ui,sans-serif;color:#1E2336;white-space:nowrap;padding:2px 6px;border-radius:7px;
  background:rgba(255,255,255,.82);box-shadow:0 1px 2px rgba(11,16,32,.06);transition:opacity .2s,color .2s,background-color .2s;will-change:transform}
.lbl.is-hover,.lbl.is-sel{color:#fff;background:#0B1020}
.lbl.is-shape{color:#fff;background:#312E81;font:700 12px/1.25 Outfit,Inter,sans-serif;border-radius:999px;padding:3px 9px}
.lbl.is-res{color:#0F766E}
.leads{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden}
.leads line{stroke:#5B6175;stroke-width:1.25}.leads circle{fill:#0B1020;stroke:#fff;stroke-width:1.5}
.tabs{position:absolute;left:12px;top:12px;display:flex;gap:2px;background:rgba(255,255,255,.95);border:1px solid #E7E8F0;border-radius:999px;padding:3px;box-shadow:0 1px 3px rgba(11,16,32,.06)}
.tabs button{font:600 13px/1 Inter,system-ui,sans-serif;border:0;background:none;color:#5B6175;border-radius:999px;padding:9px 13px;cursor:pointer;white-space:nowrap}
.tabs button[aria-pressed=true]{background:#0B1020;color:#fff}
.tabs button:focus-visible,.go:focus-visible{outline:3px solid #8B5CF6;outline-offset:2px}
.io{display:grid;grid-template-columns:auto 1fr;gap:5px 12px;margin:10px 0 2px;padding:10px 0 0;border-top:1px solid #EEF0F6}
.io dt{color:#5B6175;font-weight:500}.io dd{margin:0;font-weight:600;color:#0B1020;font-variant-numeric:tabular-nums}
.info p{margin:0}
.go{font:600 13px/1 Inter,system-ui,sans-serif;margin:10px 0 4px;border:0;border-radius:999px;background:#6D28D9;color:#fff;padding:10px 14px;cursor:pointer}
.go:hover{background:#5B21B6}
.lbl.is-dim{opacity:.38}
.hide{opacity:0!important;visibility:hidden}
.tools{position:absolute;left:12px;bottom:12px;display:flex;gap:6px}
.tb,.reset{font:600 13px/1 Inter,system-ui,sans-serif;display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 12px;border-radius:999px;border:1px solid #E7E8F0;background:rgba(255,255,255,.94);color:#0B1020;cursor:pointer;box-shadow:0 1px 3px rgba(11,16,32,.06)}
.tb.sq{width:36px;padding:0;justify-content:center}
.tb svg,.reset svg{width:14px;height:14px;flex:none}
.reset{position:absolute;right:12px;bottom:12px;font-size:14px}
.tb:hover,.reset:hover{border-color:#CFCFE0}
.tb:focus-visible,.reset:focus-visible,.x:focus-visible,select:focus-visible{outline:3px solid #8B5CF6;outline-offset:2px}
.toast{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(11,16,32,.84);color:#fff;font:500 13.5px/1.4 Inter,system-ui,sans-serif;padding:9px 14px;border-radius:10px;opacity:0;transition:opacity .3s;pointer-events:none;text-align:center;max-width:80%}
.toast.on{opacity:1}
.info{position:absolute;top:12px;right:12px;width:276px;max-height:calc(100% - 70px);overflow:auto;background:#fff;border:1px solid #E7E8F0;border-radius:14px;padding:14px 14px 10px;box-shadow:0 8px 24px -10px rgba(11,16,32,.25);font-size:13.5px;line-height:1.5}
.info[hidden]{display:none}
.ph{display:inline-flex;align-items:center;gap:6px;font:600 12px/1 Inter,system-ui,sans-serif;color:#1E2336;background:#F4F5FB;border-radius:999px;padding:5px 9px;margin-bottom:8px}
.ph i{width:8px;height:8px;border-radius:50%;display:block}
.info h4{font:600 16px/1.35 Outfit,Inter,sans-serif;margin:0 0 8px;padding-right:28px}
.x{position:absolute;top:10px;right:10px;width:28px;height:28px;border-radius:8px;border:0;background:#F6F7FB;cursor:pointer;display:grid;place-items:center}
.x svg{width:12px;height:12px}
.foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;margin-top:12px}
.legend{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;color:#5B6175;list-style:none;margin:0;padding:0}
.legend li{display:flex;align-items:center;gap:6px}.legend i{width:9px;height:9px;border-radius:50%;display:block}
select{font:500 13.5px Inter,system-ui,sans-serif;color:#0B1020;border:1px solid #E7E8F0;border-radius:999px;padding:7px 30px 7px 12px;background:#fff;cursor:pointer;max-width:100%}
.help{font-size:13px;color:#5B6175;margin:8px 0 0}
.fallback{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:20px;background:#fff;font-size:14px;color:#5B6175}
.fallback img{max-width:100%;max-height:80%;display:block;margin:0 auto 10px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@container (max-width: 600px){
  .card{padding:16px;border-radius:18px}
  .title{font-size:18px}
  .intro{font-size:14px}
  .stage{aspect-ratio:5/7}
  .tools{left:8px;bottom:8px}.reset{right:8px;bottom:8px}
  .tb .t{display:none}.tb.play{width:36px;padding:0;justify-content:center}
  .info{top:auto;left:8px;right:8px;bottom:52px;width:auto;max-height:60%;padding:10px 12px 6px;font-size:13px;line-height:1.42}
  .io{gap:3px 12px;margin-top:8px;padding-top:8px}.ph{margin-bottom:5px}.go{margin-top:8px}
  .info h4{font-size:15px}
  .lbl{font-size:12px}
  .tabs{left:8px;top:8px}.tabs button{padding:9px 11px;font-size:12.5px}
}
@container (max-width: 360px){
  .card{padding:14px 0 12px;border-radius:0;border-left:0;border-right:0}
  .title,.intro,.foot,.help{margin-left:12px;margin-right:12px}
  .stage{border-radius:0;border-left:0;border-right:0}
  .reset .t{display:none}.reset{width:36px;padding:0;justify-content:center}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const ICON = {
  reset: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 8a5.5 5.5 0 1 0 1.7-4"/><path d="M2.3 2.2v3.2h3.2"/></svg>',
  play: '<svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M2.5 1.2v9.6a.6.6 0 0 0 .9.5l8-4.8a.6.6 0 0 0 0-1L3.4.7a.6.6 0 0 0-.9.5z"/></svg>',
  pause: '<svg viewBox="0 0 12 12" aria-hidden="true"><rect fill="currentColor" x="2" y="1" width="3" height="10" rx="1"/><rect fill="currentColor" x="7" y="1" width="3" height="10" rx="1"/></svg>',
  plus: '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 2v10M2 7h10"/></svg>',
  minus: '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2 7h10"/></svg>',
  x: '<svg viewBox="0 0 12 12" fill="none" stroke="#1E2336" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg>',
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function ensureFonts() {
  if (document.querySelector('link[data-agenticed-fonts]') || document.querySelector('link[href*="fonts.googleapis.com"][href*="Outfit"]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.setAttribute('data-agenticed-fonts', '');
  l.href = 'https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700&family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,500&display=swap';
  document.head.appendChild(l);
}


const opt = (v, t) => `<option value="${v}">${esc(t)}</option>`;
function markup() {
  const model = ['tokens', 'emb', 'pos'], after = ['fnorm', 'out', 'scores'], inside = ['ln1', 'att', 'add1', 'ln2', 'ffn', 'add2', 'res'];
  const og = (l, s) => `<optgroup label="${l}">${s}</optgroup>`, P = (a) => a.map((k) => opt(k, PARTS[k].name)).join('');
  const legend = [['Self-attention', C.att], ['Feed-forward network', C.ffn], ['Layer norm', C.norm], ['Residual connection', C.res]].map(([n, c]) => `<li><i style="background:${c}"></i>${n}</li>`).join('');
  return `<div class="root"><div class="card">
  <h3 class="title">${TITLE}</h3><p class="intro">${INTRO}</p>
  <div class="stage" tabindex="0" role="group" aria-roledescription="interactive 3D model"
    aria-label="${TITLE}. Use the arrow keys to turn the model, plus and minus to zoom, and the Go to a part list to read about each part.">
    <canvas aria-hidden="true"></canvas>
    <svg class="leads" aria-hidden="true"></svg><div class="labels" aria-hidden="true"></div>
    <div class="tabs" role="group" aria-label="View"><button type="button" data-view="model" aria-pressed="true">Whole model</button><button type="button" data-view="block" aria-pressed="false">Inside a block</button></div>
    <div class="toast" role="status"></div>
    <div class="info" hidden role="region" aria-live="polite" aria-label="About this part">
      <button type="button" class="x" aria-label="Close">${ICON.x}</button><div class="info-b"></div></div>
    <div class="tools">
      <button type="button" class="tb play" data-act="play" aria-label="Pause the flow">${ICON.pause}<span class="t">Pause flow</span></button>
      <button type="button" class="tb sq" data-act="out" aria-label="Zoom out">${ICON.minus}</button>
      <button type="button" class="tb sq" data-act="in" aria-label="Zoom in">${ICON.plus}</button>
    </div>
    <button type="button" class="reset" data-act="reset" aria-label="Reset view">${ICON.reset}<span class="t">Reset view</span></button>
  </div>
  <div class="foot"><ul class="legend" aria-label="Colours">${legend}</ul>
    <label><span class="sr">Go to a part</span><select data-act="pick"><option value="">Go to a part</option>
      ${og('Whole model', P(model) + Array.from({ length: N_BLOCKS }, (_, b) => opt('b' + b, 'Block ' + (b + 1))).join('') + P(after))}${og('Inside a block', P(inside))}${og('Tokens', TOKENS.map((t, i) => opt('t' + i, t.text)).join(''))}</select></label></div>
  <p class="help">Drag to turn the model. Zoom with the buttons, a pinch, or Ctrl and scroll. Shapes, token IDs and parameter counts are exact; the shades of the vectors and the heights of the scores are illustrative.</p>
</div></div>`;
}
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

class Viewer {
  constructor(shadow, reduce) {
    this.sh = shadow; this.reduce = reduce;
    this.stage = shadow.querySelector('.stage'); this.canvas = shadow.querySelector('canvas'); this.layer = shadow.querySelector('.labels');
    this.playing = !reduce; this.sel = null; this.hover = null; this.view = 'model'; this.k = 5; this.openV = 0; this.u = reduce ? 0.4 : 0;
    this.dirty = true; this.visible = false; this.atHome = true; this.anim = null;
  }

  async init() {
    try { this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true }); } catch (e) { return this.fallback(); }
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0xffffff, 0);
    r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    try { await Promise.race([Promise.all(['600 12.5px Inter', '700 92px Outfit'].map((f) => document.fonts.load(f))), new Promise((res) => setTimeout(res, 2500))]); } catch (e) { /* fallback fonts */ }
    this.S = new TransformerScene(r); this.S.kOpen = this.k; this.scene = this.S.scene;
    this.pickables = []; for (const id in this.S.parts) this.S.parts[id].group.traverse((n) => { if (n.isMesh && n.userData.part) this.pickables.push(n); });

    this.cam = new THREE.PerspectiveCamera(26, 1, 0.1, 300);
    this.canvas.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) { e.stopImmediatePropagation(); this.toast('Hold Ctrl and scroll to zoom, or use the zoom buttons'); } }, { capture: true });
    const ctl = this.ctl = new OrbitControls(this.cam, this.canvas);
    ctl.enableDamping = !this.reduce; ctl.dampingFactor = 0.08; ctl.rotateSpeed = 0.6; ctl.enablePan = false;
    ctl.minPolarAngle = THREE.MathUtils.degToRad(10); ctl.maxPolarAngle = THREE.MathUtils.degToRad(86);
    ctl.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    ctl.addEventListener('start', () => { this.cancelAnim(); this.atHome = false; this.canvas.classList.add('is-drag'); this.poke(); });
    ctl.addEventListener('end', () => this.canvas.classList.remove('is-drag'));
    ctl.addEventListener('change', () => this.poke());

    this.buildLabels(); this.bindUI(); this.resize(true);
    new ResizeObserver(() => this.resize(false)).observe(this.stage);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { this.measure(); this.poke(); });
    this.setPlaying(this.playing); this.ready = true; if (this.visible) this.start();
  }

  fallback() {
    const img = SCRIPT_SRC ? new URL('llm-transformer-3d-preview.jpg', SCRIPT_SRC).href : '';
    const f = document.createElement('div'); f.className = 'fallback';
    f.innerHTML = (img ? `<div><img src="${img}" alt="GPT-2 Small as a 3D model: token tiles, two embedding tables, 12 transformer blocks, a final layer norm, the output projection and the vocabulary scores.">` : '<div>')
      + 'This browser cannot show the interactive 3D model, so here is a picture of it.</div>';
    this.stage.appendChild(f); this.sh.querySelectorAll('.tools,.reset,.tabs').forEach((n) => (n.hidden = true));
  }

  // ---------- labels ----------
  buildLabels() {
    const svg = this.sh.querySelector('.leads'), NS = 'http://www.w3.org/2000/svg';
    const mk = (id, text, view, cls, at, dir) => {
      const el = document.createElement('div'); el.className = 'lbl hide ' + cls; el.textContent = text; this.layer.appendChild(el);
      const line = document.createElementNS(NS, 'line'), dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', '3'); svg.append(line, dot);
      return { id, el, view, at, text, dir, line, dot, shape: cls === 'is-shape', shown: false };
    };
    const S = this.S, nar = () => this.narrow(), w = 3.13, at = (id, side) => (v) => S.edge(id, nar() ? 'side' : side, v), dirOf = (d) => () => (nar() ? 'right' : d);
    this.labels = [];
    for (const id of ['tokens', 'emb', 'pos', 'fnorm', 'out', 'scores']) this.labels.push(mk(id, PARTS[id].name, 'model', '', id === 'tokens' ? (v) => (nar() ? v.set(S.px.tokens, 0.13, 2.82) : v.set(S.px.tokens - 0.75, 0.13, -2.82)) : id === 'scores' ? (v) => v.set(S.px.scores, 0.1, nar() ? 2.7 : -2.7) : at(id, 'back'), dirOf('up')));
    this.labels.push(mk('blocks', '12 transformer blocks', 'model', '', (v) => S.edge(nar() ? 'b5' : 'b6', nar() ? 'side' : 'back', v), dirOf('up')));
    for (const id of ['ln1', 'att', 'add1', 'ln2', 'ffn', 'add2', 'res']) this.labels.push(mk(id, PARTS[id].name.replace(/ \(\d\)/, ''), 'block', id === 'res' ? 'is-res' : '', id === 'res' ? (v) => S.edge('res', 'back', v) : at(id, 'front'), id === 'res' ? () => (nar() ? 'left' : 'up') : dirOf('down')));
    const chip = (text, view, x) => this.labels.push(mk('', text, view, 'is-shape', (v) => v.set(x(), 0, nar() ? -w : w), () => (nar() ? 'left' : 'down')));
    chip('8 × 768', 'model', () => (S.px.b2 + S.px.b3) / 2); chip('8 × 768', 'model', () => (S.px.b9 + S.px.b10) / 2); chip('8 × 50,257', 'model', () => S.px.scores + 0.3);
    chip('8 × 768 in', 'block', () => S.px['b' + S.k] - 4.75); chip('8 × 768 out', 'block', () => S.px['b' + S.k] + 4.75);
    this.tip = mk('', '', 'any', 'is-sel', (v) => S.edge(this.tip.id, nar() ? 'side' : 'back', v), dirOf('up')); this.labels.push(this.tip);
    this.measure();
  }
  measure() { for (const l of this.labels) { if (l.id === 'ffn') l.el.textContent = l.text = this.narrow() ? 'Feed-forward' : 'Feed-forward network'; l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; } }
  project(v) { const q = (this.v3 || (this.v3 = new THREE.Vector3())).copy(v).project(this.cam); return { x: (q.x + 1) / 2 * this.W, y: (1 - q.y) / 2 * this.H, z: q.z }; }
  nameOf(id) { return id[0] === 'b' && /^b\d+$/.test(id) ? `Block ${+id.slice(1) + 1}` : /^t\d$/.test(id) ? TOKENS[+id[1]].text : PARTS[id].name; }
  placeLabels() {
    const W = this.W, H = this.H, placed = [], st = this.stage.getBoundingClientRect(), tmp = new THREE.Vector3();
    for (const s of ['.tools', '.reset', '.info', '.tabs']) { const n = this.sh.querySelector(s); if (!n || n.hidden || !n.offsetWidth) continue; const r = n.getBoundingClientRect(); placed.push({ x0: r.left - st.left - 4, y0: r.top - st.top - 4, x1: r.right - st.left + 4, y1: r.bottom - st.top + 4 }); }
    const hit = (r) => placed.some((p) => r.x0 < p.x1 && p.x0 < r.x1 && r.y0 < p.y1 && p.y0 < r.y1);
    // the name of a selected or hovered block or token, which has no label of its own
    const active = this.hover || this.sel, own = active && !this.labels.some((l) => l.id === active);
    this.tip.id = own ? active : ''; const tt = own ? this.nameOf(active) : ''; if (this.tip.text !== tt) { this.tip.text = tt; this.tip.el.textContent = tt; this.tip.w = this.tip.el.offsetWidth; this.tip.h = this.tip.el.offsetHeight; }
    const settled = this.openV === 0 || this.openV === 1, order = this.labels.map((l) => ({ l, p: l === this.tip ? -3 : l.id && l.id === this.sel ? -2 : l.id && l.id === this.hover ? -1 : l.id ? 0 : l.view === 'block' ? -0.5 : 1 })).sort((a, b) => a.p - b.p);
    const card = this.sh.querySelector('.info'), cr = card.hidden ? null : card.getBoundingClientRect();
    for (const { l } of order) {
      let pos = null, q = null; const on = settled && (l === this.tip ? !!l.text : l.view === this.view);
      if (on) {
        q = this.project(l.at(tmp)); const w = l.w, h = l.h, d = l.dir(), c = [];
        const under = cr && q.x > cr.left - st.left && q.x < cr.right - st.left && q.y > cr.top - st.top && q.y < cr.bottom - st.top;
        if (!under && q.x > 2 && q.x < W - 2 && q.y > 2 && q.y < H - 2) {
          if (d === 'up' || d === 'down') for (const g of d === 'up' ? [12, 30, 48, 66, 86] : l.shape ? [12, 30, 48] : [14, 40, 66, 92]) for (const s of [0, -0.3, 0.3, -0.5, 0.5]) c.push([q.x - w / 2 + s * w, d === 'up' ? q.y - g - h : q.y + g]);
          else for (const g of [14, 30, 50]) for (const s of [0, 14, 28, -14, 42, -28, -42]) c.push([d === 'right' ? q.x + g : q.x - g - w, q.y - h / 2 + s]);
          for (const [x, y] of c) { const r = { x0: x - 2, y0: y - 2, x1: x + w + 2, y1: y + h + 2 }; if (r.x0 < 3 || r.x1 > W - 3 || r.y0 < 3 || r.y1 > H - 3 || hit(r)) continue; pos = [x, y]; placed.push(r); break; }
        }
      }
      if (l.shown !== !!pos) { l.el.classList.toggle('hide', !pos); l.shown = !!pos; }
      const lead = pos && !l.shape; l.line.style.display = l.dot.style.display = lead ? '' : 'none';
      if (lead) {
        const ex = Math.max(pos[0] + 4, Math.min(q.x, pos[0] + l.w - 4)), ey = Math.max(pos[1], Math.min(q.y, pos[1] + l.h)), set = (n, o) => { for (const k in o) n.setAttribute(k, o[k].toFixed(1)); };
        set(l.line, { x1: q.x, y1: q.y, x2: ex, y2: ey }); set(l.dot, { cx: q.x, cy: q.y });
      }
      if (pos) l.el.style.transform = `translate(${Math.round(pos[0])}px,${Math.round(pos[1])}px)`;
      if (l !== this.tip) { l.el.classList.toggle('is-sel', !!l.id && l.id === this.sel); l.el.classList.toggle('is-hover', !!l.id && l.id === this.hover); }
    }
  }

  // ---------- camera ----------
  narrow() { return this.H > this.W; }
  homeView(view = this.view) {
    const nar = this.narrow(), D = THREE.MathUtils.degToRad, c = this.cam, pts = this.S.corners(view);
    const v = { target: new THREE.Vector3(), theta: D(nar ? (view === 'model' ? -101 : -105) : view === 'model' ? -24 : -21), phi: D(nar ? (view === 'model' ? 34 : 36) : view === 'model' ? 57 : 63), dist: 40 };
    pts.forEach((p) => v.target.add(p)); v.target.divideScalar(pts.length);
    const top = nar ? 66 : view === 'model' ? 100 : 84, bottom = nar ? 66 : view === 'model' ? 74 : 116, L = nar ? 62 : 26, Rt = nar ? (view === 'model' ? 136 : 112) : 26, wantX = (L + this.W - Rt) / 2;
    for (let it = 0; it < 6; it++) {
      const dir = new THREE.Vector3().setFromSphericalCoords(v.dist, v.phi, v.theta);
      c.position.copy(v.target).add(dir); c.lookAt(v.target); c.updateMatrixWorld(); c.updateProjectionMatrix();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) { const q = this.project(p); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const k = Math.max((x1 - x0) / (this.W - L - Rt), (y1 - y0) / (this.H - top - bottom)); v.dist *= k;
      const ppu = this.H / (2 * v.dist * Math.tan(D(c.fov) / 2)), up = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1), right = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0);
      const gotY = this.H / 2 + ((y0 + y1) / 2 - this.H / 2) / k, gotX = this.W / 2 + ((x0 + x1) / 2 - this.W / 2) / k, wantY = (top + this.H - bottom) / 2;
      v.target.addScaledVector(up, (wantY - gotY) / ppu).addScaledVector(right, (gotX - wantX) / ppu);
    }
    return v;
  }
  applyView(v) { this.ctl.target.copy(v.target); this.cam.position.setFromSphericalCoords(v.dist, v.phi, v.theta).add(v.target); this.cam.lookAt(v.target); this.ctl.update(); this.dirty = true; }
  currentView() { const s = new THREE.Spherical().setFromVector3(this.cam.position.clone().sub(this.ctl.target)); return { target: this.ctl.target.clone(), theta: s.theta, phi: s.phi, dist: s.radius }; }
  tweenTo(to, dur = 750, openTo = this.openV) {
    const from = this.currentView(); let dt = to.theta - from.theta; dt = Math.atan2(Math.sin(dt), Math.cos(dt)); to = { ...to, theta: from.theta + dt };
    if (this.reduce) { this.openV = openTo; this.S.layout(openTo, this.k); this.applyView(to); this.poke(); return; }
    this.anim = { from, to, o0: this.openV, o1: openTo, t0: performance.now(), dur }; this.ctl.enabled = false; this.poke();
  }
  stepAnim(now) {
    const a = this.anim; if (!a) return false; const k = Math.min(1, Math.max(0, now - a.t0) / a.dur), e = ease(k), L = THREE.MathUtils.lerp;
    if (a.o0 !== a.o1) { this.openV = k >= 1 ? a.o1 : L(a.o0, a.o1, k); this.S.layout(this.openV, this.k); }
    this.applyView({ target: a.from.target.clone().lerp(a.to.target, e), theta: L(a.from.theta, a.to.theta, e), phi: L(a.from.phi, a.to.phi, e), dist: L(a.from.dist, a.to.dist, e) });
    if (k >= 1) this.cancelAnim(); return true;
  }
  cancelAnim() { const a = this.anim; if (!a) return; this.anim = null; this.ctl.enabled = true; if (this.openV !== a.o1) { this.openV = a.o1; this.S.layout(a.o1, this.k); } }
  zoomBy(f) { const v = this.currentView(); v.dist = THREE.MathUtils.clamp(v.dist / f, this.ctl.minDistance, this.ctl.maxDistance); this.atHome = false; this.cancelAnim(); this.tweenTo(v, 320); }
  turn(dT, dP) { this.cancelAnim(); const v = this.currentView(); v.theta += dT; v.phi = THREE.MathUtils.clamp(v.phi + dP, this.ctl.minPolarAngle, this.ctl.maxPolarAngle); this.atHome = false; this.tweenTo(v, 320); }
  limits() { this.ctl.minDistance = this.home.dist * 0.3; this.ctl.maxDistance = this.home.dist * 1.6; }
  setView(view, k = this.k, keep = false) {
    this.cancelAnim(); const o = view === 'block' ? 1 : 0;
    if (o && this.openV === 1 && k !== this.k) { this.openV = 0; }
    this.view = view; this.k = k; this.S.kOpen = k; if (!keep) this.select(null, false); this.S.layout(this.openV, k);
    this.sh.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    this.u = o ? (this.reduce ? 0.335 : 0.02) : this.u; this.home = this.homeView(); this.atHome = true;
    this.restore(); this.limits(); this.tweenTo(this.home, 1100, o);
  }
  restore() { const v = this.lastView; if (v) this.applyView(v); }
  resetView() { this.setView('model'); }

  resize(first) {
    const w = this.stage.clientWidth, h = this.stage.clientHeight; if (!w || !h || (!first && w === this.W && h === this.H)) return;
    const was = this.W ? this.narrow() : null; this.W = w; this.H = h;
    this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    const cur = first ? null : this.currentView(); this.home = this.homeView(); this.limits();
    if (first || this.atHome || was !== this.narrow()) { this.cancelAnim(); this.applyView(this.home); this.atHome = true; } else this.applyView(cur);
    this.measure(); this.dirty = true; this.frame(performance.now(), true);
  }

  // ---------- selection ----------
  pickAt(cx, cy) {
    const r = this.canvas.getBoundingClientRect(), p = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), rc = this.rc || (this.rc = new THREE.Raycaster());
    rc.setFromCamera(p, this.cam); const hits = rc.intersectObjects([...this.pickables, ...(this.S.arcs.visible ? this.S.arcs.children : [])], false);
    for (const h of hits) { let n = h.object, ok = true; while (n) { if (!n.visible) ok = false; n = n.parent; } if (ok && h.object.userData.part) return h.object.userData.part; } return null;
  }
  setHover(id) { if (id === this.hover) return; this.hover = id; this.canvas.classList.toggle('is-pick', !!id); this.poke(); }
  select(id, fly = true) {
    const info = this.sh.querySelector('.info'), sel = this.sh.querySelector('select'), tok = id && /^t\d$/.test(id) ? +id[1] : null;
    this.sel = id; this.tok = tok; this.S.highlight(id, tok); sel.value = id || '';
    if (tok != null) this.S.setTarget(tok); else if (!id) this.S.setTarget(TOKENS.length - 1);
    if (!id) { info.hidden = true; this.poke(); return; }
    let d, extra = '';
    if (tok != null) {
      const t = TOKENS[tok];
      d = { name: `“${tok ? '\u00a0' : ''}${t.text}”`, tag: 'Token', color: t.c, what: tok ? `In self-attention, this token can use itself and the ${tok === 1 ? 'token' : tok + ' tokens'} before it. The feed-forward networks process it separately.` : 'In self-attention, the first token can use only itself, because no token precedes it.' };
      extra = `<dt>Token ID</dt><dd>${t.id}${tok ? ' (with the leading space)' : ''}</dd><dt>Position</dt><dd>${tok}</dd><dt>Vector</dt><dd>768 numbers</dd>`;
    } else {
      const b = /^b\d+$/.test(id) ? +id.slice(1) : null, q = b != null ? BLOCK : PARTS[id];
      d = { ...q, name: b != null ? `Block ${b + 1} of 12` : q.name.replace(/ \(\d\)/, ''), tag: b != null ? 'Transformer block' : q.view === 'block' ? `Inside block ${this.k + 1}` : 'GPT-2 Small', b };
      extra = `<dt>Receives</dt><dd>${q.inn}</dd><dt>Produces</dt><dd>${q.out}</dd><dt>Parameters</dt><dd>${q.par}</dd>`;
    }
    this.sh.querySelector('.info-b').innerHTML = `<span class="ph"><i style="background:${d.color}"></i>${d.tag}</span><h4>${esc(d.name)}</h4><p>${esc(d.what)}</p><dl class="io">${extra}</dl>` + (d.b != null ? '<button type="button" class="go">Look inside this block</button>' : '');
    const go = this.sh.querySelector('.go'); if (go) go.addEventListener('click', () => { this.setView('block', d.b); this.stage.focus({ preventScroll: true }); });
    info.hidden = false; info.scrollTop = 0; if (fly) this.flyTo(id); this.poke();
  }
  goTo(id) {
    const inside = PARTS[id] && PARTS[id].view === 'block', token = /^t\d$/.test(id);
    if (inside && this.view !== 'block') { this.setView('block', this.k); this.cancelAnim(); this.applyView(this.home); }
    else if (!inside && !token && this.view !== 'model') { this.setView('model'); this.cancelAnim(); this.applyView(this.home); }
    this.select(id, !(token && this.view === 'block'));
  }
  flyTo(id) {
    // Shift the picture so that the selected part lies in the space the card leaves free.
    this.cancelAnim(); const info = this.sh.querySelector('.info'), D = THREE.MathUtils.degToRad, c = this.cam, nar = this.narrow(), v = this.currentView();
    v.dist = Math.min(v.dist, this.home.dist * (nar ? 0.8 : this.view === 'model' ? 0.72 : 0.92));
    const a = this.S.anchor(id, new THREE.Vector3()); a.y *= 0.4; if (/^t\d$/.test(id)) a.x += 1.5; v.target = a;
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3().setFromSphericalCoords(1, v.phi, v.theta), new THREE.Vector3(), c.up), right = new THREE.Vector3().setFromMatrixColumn(m, 0), up = new THREE.Vector3().setFromMatrixColumn(m, 1);
    const ppu = this.H / (2 * v.dist * Math.tan(D(c.fov) / 2));
    if (nar) v.target.addScaledVector(up, -(this.H / 2 - (56 + this.H - 52 - info.offsetHeight) / 2) / ppu); else v.target.addScaledVector(right, (this.W / 2 - (this.W - info.offsetWidth - 24) / 2) / ppu);
    this.atHome = false; this.tweenTo(v, 650);
  }
  setPlaying(on) {
    this.playing = on; const b = this.sh.querySelector('[data-act=play]');
    b.innerHTML = (on ? ICON.pause : ICON.play) + `<span class="t">${on ? 'Pause flow' : 'Play flow'}</span>`; b.setAttribute('aria-label', on ? 'Pause the flow' : 'Play the flow'); this.poke();
  }
  toast(msg) { const t = this.sh.querySelector('.toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(this.toastT); this.toastT = setTimeout(() => t.classList.remove('on'), 1600); }

  bindUI() {
    const sh = this.sh, on = (s, e, f) => sh.querySelector(s).addEventListener(e, f);
    on('[data-act=play]', 'click', () => this.setPlaying(!this.playing)); on('[data-act=in]', 'click', () => this.zoomBy(1.3)); on('[data-act=out]', 'click', () => this.zoomBy(1 / 1.3)); on('[data-act=reset]', 'click', () => this.resetView());
    sh.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => { const s = this.sel && /^b\d+$/.test(this.sel) ? +this.sel.slice(1) : this.k; this.setView(b.dataset.view, s); }));
    on('.x', 'click', () => { this.select(null); this.stage.focus({ preventScroll: true }); });
    on('select', 'change', (e) => (e.target.value ? this.goTo(e.target.value) : this.select(null)));
    let down = null; const cv = this.canvas;
    cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    cv.addEventListener('pointerup', (e) => {
      if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (moved > 6) return;
      const id = this.pickAt(e.clientX, e.clientY); if (!id) { if (this.sel) this.select(null); return; }
      if (this.view === 'block' && !(PARTS[id] && PARTS[id].view === 'block') && !/^t\d$/.test(id)) this.goTo(id); else this.select(id, !(this.view === 'block' && /^t\d$/.test(id)));
    });
    cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) this.setHover(this.pickAt(e.clientX, e.clientY)); });
    cv.addEventListener('pointerleave', () => this.setHover(null));
    this.stage.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { this.select(null); return; } if (['BUTTON', 'SELECT'].includes(e.target.tagName)) return;
      const D = THREE.MathUtils.degToRad, map = { ArrowLeft: () => this.turn(D(-15), 0), ArrowRight: () => this.turn(D(15), 0), ArrowUp: () => this.turn(0, D(-8)), ArrowDown: () => this.turn(0, D(8)), '+': () => this.zoomBy(1.3), '=': () => this.zoomBy(1.3), '-': () => this.zoomBy(1 / 1.3) };
      if (map[e.key]) { e.preventDefault(); map[e.key](); }
    });
  }

  // ---------- loop ----------
  poke() { this.dirty = true; this.start(); }
  start() { if (this.ready && this.visible && !this.raf) this.raf = requestAnimationFrame((t) => this.loop(t)); }
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; this.last = 0; }
  loop(now) { this.raf = null; const busy = this.visible ? this.frame(now) : false; if (busy) this.start(); }
  frame(now, force) {
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60; this.last = now;
    let busy = this.stepAnim(now); if (this.ctl.update(dt)) busy = true;
    if (this.playing) { this.u = (this.u + dt / (this.view === 'block' ? 9 : 11)) % 1; busy = true; }
    if (busy || this.dirty || force) {
      this.S.flow(this.u, this.tok); if (this.S.shadowDirty) { this.renderer.shadowMap.needsUpdate = true; this.S.shadowDirty = false; }
      this.renderer.render(this.scene, this.cam); this.placeLabels(); this.lastView = this.currentView(); this.dirty = false;
    }
    return busy || this.anim != null;
  }
}

class Transformer3D extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) { if (this._v) { this._v.visible = true; this._v.start(); } return; }
    ensureFonts();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>${CSS}</style>${markup()}`;
    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const v = this._v = new Viewer(shadow, reduce);
    let started = false;
    const go = () => { if (!started) { started = true; v.init(); } };
    if ('IntersectionObserver' in window) {
      this._io = new IntersectionObserver((en) => en.forEach((x) => {
        v.visible = x.isIntersecting;
        if (x.isIntersecting) { go(); v.start(); } else v.stop();
      }), { rootMargin: '200px' });
      this._io.observe(this);
    } else { v.visible = true; go(); }
  }
  disconnectedCallback() { if (this._v) { this._v.visible = false; this._v.stop(); } }
}

if (!customElements.get(TAG)) customElements.define(TAG, Transformer3D);
