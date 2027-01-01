import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TOKENS, HEADS } from './data.js';
import { AttentionScene, N, TOP, EDGE, px, pz, keyColor } from './scene.js';

const TAG = 'agenticed-llm-attention-3d';
const SCRIPT_SRC = (document.currentScript && document.currentScript.src) || '';
const TITLE = 'Explore attention in 3D';
const INTRO = 'Attention weights of GPT-2 Small for “The trophy didn’t fit in the suitcase because it was too big”. Each row is a token that attends, and each bar shows how much weight it gives to one token. Select a row, a bar or a head.';
const name = (i) => TOKENS[i].trim(), START = { h: 3, q: 9 };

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
.play[hidden]{display:none}
.headname{position:absolute;right:14px;top:14px;text-align:right;pointer-events:none;color:#0B1020;max-width:46%}
.headname b{display:block;font:600 16px/1.25 Outfit,Inter,sans-serif}.headname span{font-size:13px;color:#4B5168}
.wl{list-style:none;margin:7px 0 0;padding:7px 0 0;border-top:1px solid #EEF0F6;display:grid;gap:4px}
.wl li{display:grid;grid-template-columns:76px 1fr 38px;gap:8px;align-items:center;font-weight:600;color:#0B1020}
.wl i{display:block;height:9px;border-radius:5px;background:#EEF0F6;overflow:hidden}.wl i b{display:block;height:100%;border-radius:5px;min-width:2px}
.wl em{font-style:normal;text-align:right;font-variant-numeric:tabular-nums}.wl li.on span{text-decoration:underline;text-underline-offset:3px}
.wl .m{grid-template-columns:1fr 38px;color:#9F1239;font-weight:500}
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
  .info.below{position:relative;left:auto;right:auto;top:auto;bottom:auto;width:auto;max-height:none;margin:10px 12px 2px;box-shadow:none;font-size:13.5px}
  .io{gap:3px 12px;margin-top:8px;padding-top:8px}.ph{margin-bottom:5px}.go{margin-top:8px}
  .info h4{font-size:15px}
  .lbl{font-size:12px}
  .headname{right:10px;top:54px;left:12px;text-align:left;max-width:none}.headname b{font-size:14.5px;display:inline}.headname span{display:block}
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
  const og = (l, s) => `<optgroup label="${l}">${s}</optgroup>`;
  const legend = [['trophy', keyColor(1)], ['suitcase', keyColor(7)], ['it', keyColor(9)], ['Other tokens', keyColor(0)], ['Masked: weight 0', '#CBD2E0']].map(([n, c]) => `<li><i style="background:${c}"></i>${n}</li>`).join('');
  return `<div class="root"><div class="card">
  <h3 class="title">${TITLE}</h3><p class="intro">${INTRO}</p>
  <div class="stage" tabindex="0" role="group" aria-roledescription="interactive 3D model"
    aria-label="${TITLE}. Use the arrow keys to turn the model, plus and minus to zoom, and the Go to list to choose a head or a token.">
    <canvas aria-hidden="true"></canvas>
    <svg class="leads" aria-hidden="true"></svg><div class="labels" aria-hidden="true"></div>
    <div class="headname" aria-live="polite"><b></b><span></span></div>
    <div class="tabs" role="group" aria-label="View"><button type="button" data-view="one" aria-pressed="true">One head</button><button type="button" data-view="all" aria-pressed="false">Eight heads</button></div>
    <div class="toast" role="status"></div>
    <div class="info" hidden role="region" aria-live="polite" aria-label="Attention weights">
      <button type="button" class="x" aria-label="Close">${ICON.x}</button><div class="info-b"></div></div>
    <div class="tools">
      <button type="button" class="tb play" data-act="play" aria-label="Pause the flow">${ICON.pause}<span class="t">Pause flow</span></button>
      <button type="button" class="tb sq" data-act="out" aria-label="Zoom out">${ICON.minus}</button>
      <button type="button" class="tb sq" data-act="in" aria-label="Zoom in">${ICON.plus}</button>
    </div>
    <button type="button" class="reset" data-act="reset" aria-label="Reset view">${ICON.reset}<span class="t">Reset view</span></button>
  </div>
  <div class="foot"><ul class="legend" aria-label="Colours of the tokens attended to">${legend}</ul>
    <label><span class="sr">Go to a head or a token</span><select data-act="pick"><option value="">Go to</option>
      ${og('Heads', HEADS.map((h, k) => opt('h' + k, `Block ${h.block}, head ${h.head}`)).join(''))}${og('Tokens that attend', TOKENS.map((t, i) => opt('q' + i, `${i}: ${t.trim()}`)).join(''))}</select></label></div>
  <p class="help">Drag to turn the model. Zoom with the buttons, a pinch, or Ctrl and scroll. Every height is a weight computed by GPT-2 Small; the moving balls illustrate the direction of the information, and their volume is proportional to the weight.</p>
</div></div>`;
}
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);


class Viewer {
  constructor(shadow, reduce) {
    this.sh = shadow; this.reduce = reduce; this.stage = shadow.querySelector('.stage'); this.canvas = shadow.querySelector('canvas'); this.layer = shadow.querySelector('.labels');
    this.playing = !reduce; this.sel = null; this.view = 'one'; this.u = reduce ? 0.3 : 0; this.dirty = true; this.visible = false; this.atHome = true; this.anim = null; this.morphing = null;
  }

  async init() {
    try { this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true }); } catch (e) { return this.fallback(); }
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0xffffff, 0);
    r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    try { await Promise.race([Promise.all(['600 12.5px Inter', '700 104px Outfit'].map((f) => document.fonts.load(f))), new Promise((res) => setTimeout(res, 2500))]); } catch (e) { /* fallback fonts */ }
    this.S = new AttentionScene(r); this.scene = this.S.scene; this.S.buildGallery(this.stage.clientHeight > this.stage.clientWidth);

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
    const img = SCRIPT_SRC ? new URL('llm-attention-3d-preview.jpg', SCRIPT_SRC).href : '';
    const f = document.createElement('div'); f.className = 'fallback';
    f.innerHTML = (img ? `<div><img src="${img}" alt="The attention weights of one GPT-2 Small head as a 3D bar chart. From the token it, the highest weights are on The, suitcase and trophy.">` : '<div>')
      + 'This browser cannot show the interactive 3D model, so here is a picture of it.</div>';
    this.stage.appendChild(f); this.sh.querySelectorAll('.tools,.reset,.tabs,.headname').forEach((n) => (n.hidden = true));
  }

  // ---------- labels ----------
  buildLabels() {
    const svg = this.sh.querySelector('.leads'), NS = 'http://www.w3.org/2000/svg';
    const mk = (view, cls, at, dir, text = '', lead = true) => {
      const el = document.createElement('div'); el.className = 'lbl hide ' + cls; el.textContent = text; this.layer.appendChild(el);
      const line = document.createElementNS(NS, 'line'), dot = document.createElementNS(NS, 'circle'); dot.setAttribute('r', '3'); svg.append(line, dot);
      const l = { el, view, at, dir, line, dot, text, lead, on: !!text, shown: false }; this.labels.push(l); return l;
    };
    this.labels = [];
    this.pct = TOKENS.map((_, j) => mk('one', 'is-sel', (v) => v.set(px(j), this.S.cur[this.S.q * N + j] * TOP, pz(this.S.q)), 'up'));
    mk('one', '', (v) => v.set(EDGE + 0.4, 0.2, pz(0) - 0.5), 'up', 'Query: attends', false);
    mk('one', '', (v) => v.set(px(0) - 0.8, 0, EDGE + 2.4), 'down', 'Key: attended to', false);
    mk('one', 'is-shape', (v) => v.set(px(9), 0.1, pz(2)), 'up', 'Later tokens: masked', false);
    this.heads = HEADS.map((h, k) => mk('all', '', (v) => v.copy(this.S.minis[k].u.position).add(new THREE.Vector3(0, 0, 3.15)), 'down', `Block ${h.block}, head ${h.head}`, false));
    this.refresh();
  }
  refresh() {
    const S = this.S, h = HEADS[S.h], p = h.p[S.q], order = p.map((v, j) => [v, j]).sort((a, b) => b[0] - a[0]);
    this.pct.forEach((l, j) => { l.on = j <= S.q && p[j] >= 10; l.rank = order.findIndex((o) => o[1] === j); l.text = l.on ? `${name(j)} ${p[j]}%` : ''; l.el.textContent = l.text; });
    const hn = this.sh.querySelector('.headname'); hn.querySelector('b').textContent = this.view === 'one' ? `Block ${h.block}, head ${h.head}` : 'Eight of the 144 heads'; hn.querySelector('span').textContent = this.view === 'one' ? h.name : 'The marked row is “it”. Select a head.'; hn.hidden = this.view === 'one' && !this.sh.querySelector('.info').hidden && !this.narrow();
    this.measure(); this.poke();
  }
  measure() { for (const l of this.labels) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; } }
  project(v) { const q = (this.v3 || (this.v3 = new THREE.Vector3())).copy(v).project(this.cam); return { x: (q.x + 1) / 2 * this.W, y: (1 - q.y) / 2 * this.H, z: q.z }; }
  placeLabels() {
    const W = this.W, H = this.H, placed = [], st = this.stage.getBoundingClientRect(), tmp = new THREE.Vector3(), card = this.sh.querySelector('.info'), cr = card.hidden ? null : card.getBoundingClientRect();
    for (const s of ['.tools', '.reset', '.info', '.tabs', '.headname']) { const n = this.sh.querySelector(s); if (!n || n.hidden || !n.offsetWidth) continue; const r = n.getBoundingClientRect(); placed.push({ x0: r.left - st.left - 4, y0: r.top - st.top - 4, x1: r.right - st.left + 4, y1: r.bottom - st.top + 4 }); }
    const hit = (r) => placed.some((p) => r.x0 < p.x1 && p.x0 < r.x1 && r.y0 < p.y1 && p.y0 < r.y1);
    for (const l of [...this.labels].sort((a, b) => (a.rank ?? 50) - (b.rank ?? 50))) {
      let pos = null, q = null;
      if (l.on && l.view === this.view && !this.morphing) {
        q = this.project(l.at(tmp)); const w = l.w, h = l.h, c = [], under = cr && q.x > cr.left - st.left && q.x < cr.right - st.left && q.y > cr.top - st.top && q.y < cr.bottom - st.top;
        if (!under && q.x > 2 && q.x < W - 2 && q.y > 2 && q.y < H - 2) {
          for (const g of l.lead ? [12, 34, 56, 78, 100] : [5, 16, 30]) for (const s of l.lead ? [0, -0.35, 0.35, -0.6, 0.6] : [0, 0.25, -0.25, 0.5, -0.5]) c.push([q.x - w / 2 + s * w, l.dir === 'up' ? q.y - g - h : q.y + g]);
          for (const [x, y] of c) { const r = { x0: x - 2, y0: y - 2, x1: x + w + 2, y1: y + h + 2 }; if (r.x0 < 3 || r.x1 > W - 3 || r.y0 < 3 || r.y1 > H - 3 || hit(r)) continue; pos = [x, y]; placed.push(r); break; }
        }
      }
      if (l.shown !== !!pos) { l.el.classList.toggle('hide', !pos); l.shown = !!pos; }
      const lead = pos && l.lead; l.line.style.display = l.dot.style.display = lead ? '' : 'none';
      if (lead) {
        const ex = Math.max(pos[0] + 4, Math.min(q.x, pos[0] + l.w - 4)), ey = Math.max(pos[1], Math.min(q.y, pos[1] + l.h)), set = (n, o) => { for (const k in o) n.setAttribute(k, o[k].toFixed(1)); };
        set(l.line, { x1: q.x, y1: q.y, x2: ex, y2: ey }); set(l.dot, { cx: q.x, cy: q.y });
      }
      if (pos) l.el.style.transform = `translate(${Math.round(pos[0])}px,${Math.round(pos[1])}px)`;
    }
  }

  // ---------- camera ----------
  narrow() { return this.H > this.W; }
  homeView(view = this.view) {
    const nar = this.narrow(), D = THREE.MathUtils.degToRad, c = this.cam, pts = this.S.corners(view), one = view === 'one', info = this.sh.querySelector('.info'), card = !info.hidden;
    const v = { target: new THREE.Vector3(), theta: D(one ? (nar ? 24 : 24) : nar ? 5 : 5), phi: D(one ? (nar ? 44 : 51) : nar ? 48 : 44), dist: 40 };
    pts.forEach((p) => v.target.add(p)); v.target.divideScalar(pts.length);
    const top = nar ? (one ? 112 : 118) : one ? 34 : 66, bottom = nar ? 72 : one ? 40 : 82, L = nar ? 14 : 30, Rt = nar ? 14 : card ? info.offsetWidth + 26 : 30, wantX = (L + this.W - Rt) / 2;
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
  tweenTo(to, dur = 750) {
    const from = this.currentView(); let dt = to.theta - from.theta; dt = Math.atan2(Math.sin(dt), Math.cos(dt)); to = { ...to, theta: from.theta + dt };
    if (this.reduce) { this.applyView(to); this.poke(); return; }
    this.anim = { from, to, t0: performance.now(), dur }; this.ctl.enabled = false; this.poke();
  }
  stepAnim(now) {
    const m = this.morphing; if (m) { const k = Math.min(1, Math.max(0, now - m.t0) / 800); this.S.morph(ease(k)); if (k >= 1) { this.morphing = null; this.refresh(); } this.dirty = true; }
    const a = this.anim; if (!a) return !!m; const k = Math.min(1, Math.max(0, now - a.t0) / a.dur), e = ease(k), L = THREE.MathUtils.lerp;
    this.applyView({ target: a.from.target.clone().lerp(a.to.target, e), theta: L(a.from.theta, a.to.theta, e), phi: L(a.from.phi, a.to.phi, e), dist: L(a.from.dist, a.to.dist, e) });
    if (k >= 1) this.cancelAnim(); return true;
  }
  cancelAnim() { if (this.anim) { this.anim = null; this.ctl.enabled = true; } }
  zoomBy(f) { this.cancelAnim(); const v = this.currentView(); v.dist = THREE.MathUtils.clamp(v.dist / f, this.ctl.minDistance, this.ctl.maxDistance); this.atHome = false; this.tweenTo(v, 320); }
  turn(dT, dP) { this.cancelAnim(); const v = this.currentView(); v.theta += dT; v.phi = THREE.MathUtils.clamp(v.phi + dP, this.ctl.minPolarAngle, this.ctl.maxPolarAngle); this.atHome = false; this.tweenTo(v, 320); }
  // Fit the model into the space that the card leaves free, and keep the angle if the reader has turned it.
  reframe(dur = 650, keep = false) {
    const cur = this.currentView(), last = this.home; this.home = this.homeView(); this.ctl.minDistance = this.home.dist * 0.3; this.ctl.maxDistance = this.home.dist * 1.7;
    if (last) this.applyView(cur); const to = { ...this.home }; if (keep && !this.atHome) { to.theta = cur.theta; to.phi = cur.phi; } else this.atHome = true;
    if (!last || !dur) { this.cancelAnim(); this.applyView(to); } else { this.cancelAnim(); this.tweenTo(to, dur); }
  }
  setHead(k) { if (k === this.S.h && !this.morphing) return; if (this.reduce || this.view !== 'one') { this.S.setHead(k, 1); this.morphing = null; } else { this.S.setHead(k, 0); this.morphing = { t0: performance.now() }; } }
  setView(view) {
    this.view = view; this.S.setView(view); this.sh.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    this.sh.querySelector('.play').hidden = view === 'all'; this.sh.querySelector('.info').hidden = true; this.sh.querySelector('select').value = ''; this.sel = null; this.refresh(); this.home = null; this.reframe(0); if (!this.reduce) { const v = this.currentView(); this.applyView({ ...v, dist: v.dist * 1.25, theta: v.theta + 0.25 }); this.tweenTo(this.home, 800); }
  }
  resetView() { this.setHead(START.h); this.S.setRow(START.q); this.atHome = true; this.setView('one'); }

  resize(first) {
    const w = this.stage.clientWidth, h = this.stage.clientHeight; if (!w || !h || (!first && w === this.W && h === this.H)) return;
    const was = this.W ? this.narrow() : null; this.W = w; this.H = h; const info = this.sh.querySelector('.info'); info.classList.toggle('below', this.narrow()); if (this.narrow()) this.stage.after(info); else if (info.parentNode !== this.stage) this.stage.append(info); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    if (was !== this.narrow()) { this.S.buildGallery(this.narrow()); this.atHome = true; } if (first) this.home = null;
    this.reframe(0, true); this.refresh(); this.frame(performance.now(), true);
  }

  // ---------- selection ----------
  pickAt(cx, cy) {
    const r = this.canvas.getBoundingClientRect(), p = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), rc = this.rc || (this.rc = new THREE.Raycaster()); rc.setFromCamera(p, this.cam);
    const S = this.S, list = this.view === 'one' ? [S.mesh, ...S.qTiles, ...S.kTiles] : S.minis.flatMap((m) => [m.pl, m.b]);
    for (const h of rc.intersectObjects(list, true)) { const d = h.object.userData; if (d.kind === 'bar') return { kind: 'bar', i: Math.floor(h.instanceId / N), j: h.instanceId % N }; if (d.kind) return d; } return null;
  }
  setHover(d) {
    const key = d ? JSON.stringify(d) : ''; if (key === this.hk) return; this.hk = key; this.canvas.classList.toggle('is-pick', !!d);
    this.S.hoverCell = d && d.kind === 'bar' ? [d.i, d.j] : null; this.S.paint(); this.heads.forEach((l, k) => l.el.classList.toggle('is-hover', !!d && d.kind === 'head' && d.k === k)); this.poke();
  }
  choose(d) {
    if (!d) return this.close(); if (d.kind === 'head') return this.goTo('h' + d.k);
    if (d.kind === 'bar') return this.goTo('q' + d.i, d.j); this.goTo('q' + d.i);
  }
  close() { this.sel = null; this.sh.querySelector('.info').hidden = true; this.sh.querySelector('select').value = ''; this.refresh(); this.reframe(500, true); }
  goTo(id, j = null) {
    const n = +id.slice(1); if (this.view !== 'one') { if (id[0] === 'h') this.setHead(n); this.setView('one'); } else if (id[0] === 'h') this.setHead(n);
    if (id[0] === 'q') this.S.setRow(n); this.sel = id; this.sh.querySelector('select').value = id; this.card(id[0] === 'h', j); this.refresh(); this.reframe(650, true);
  }
  card(isHead, j) {
    const S = this.S, h = HEADS[S.h], q = S.q, p = h.p[q], later = N - 1 - q; let rows = p.map((v, k) => [v, k, h.w[q][k]]).sort((a, b) => b[2] - a[2]).slice(0, isHead ? 3 : 4); if (j != null && j <= q && !rows.some((r) => r[1] === j)) rows[3] = [p[j], j, h.w[q][j]];
    const what = isHead ? h.what : j != null && j > q ? `“${name(j)}” comes after “${name(q)}”, so the causal mask gives it a weight of exactly 0.` : j != null ? `“${name(q)}” gives ${p[j] < 1 ? 'less than 1' : p[j]}% of its attention to ${j === q ? 'itself' : `“${name(j)}”`}.` : q ? `In this head, “${name(q)}” distributes its attention over itself and the ${q === 1 ? 'token' : q + ' tokens'} before it.` : 'The first token can attend only to itself, because no token precedes it.';
    this.sh.querySelector('.info-b').innerHTML = `<span class="ph"><i style="background:#7C3AED"></i>${isHead ? 'Attention head' : `Block ${h.block}, head ${h.head}`}</span><h4>${isHead ? `Block ${h.block}, head ${h.head}` : `From “${esc(name(q))}”`}</h4><p>${esc(what)}</p>`
      + `<ul class="wl" aria-label="Highest weights from ${esc(name(q))}">${isHead ? `<li class="h" style="display:block;font-weight:500;color:#5B6175">From “${esc(name(q))}”:</li>` : ''}${rows.map(([v, k, w]) => `<li class="${k === j ? 'on' : ''}"><span>${esc(name(k))}</span><i><b style="width:${w / 10}%;background:${keyColor(k)}"></b></i><em>${v < 1 ? '&lt;1' : v}%</em></li>`).join('')}${later ? `<li class="m"><span>${later} later ${later === 1 ? 'token' : 'tokens'}, masked</span><em>0%</em></li>` : ''}</ul>`;
    const info = this.sh.querySelector('.info'); info.hidden = false; info.scrollTop = 0;
  }
  setPlaying(on) {
    this.playing = on; const b = this.sh.querySelector('[data-act=play]');
    b.innerHTML = (on ? ICON.pause : ICON.play) + `<span class="t">${on ? 'Pause flow' : 'Play flow'}</span>`; b.setAttribute('aria-label', on ? 'Pause the flow' : 'Play the flow'); this.poke();
  }
  toast(msg) { const t = this.sh.querySelector('.toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(this.toastT); this.toastT = setTimeout(() => t.classList.remove('on'), 1600); }

  bindUI() {
    const sh = this.sh, on = (s, e, f) => sh.querySelector(s).addEventListener(e, f);
    on('[data-act=play]', 'click', () => this.setPlaying(!this.playing)); on('[data-act=in]', 'click', () => this.zoomBy(1.3)); on('[data-act=out]', 'click', () => this.zoomBy(1 / 1.3)); on('[data-act=reset]', 'click', () => this.resetView());
    sh.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => this.setView(b.dataset.view)));
    on('.x', 'click', () => { this.close(); this.stage.focus({ preventScroll: true }); });
    on('select', 'change', (e) => (e.target.value ? this.goTo(e.target.value) : this.close()));
    let down = null; const cv = this.canvas;
    cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    cv.addEventListener('pointerup', (e) => { if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (moved <= 6) { const d = this.pickAt(e.clientX, e.clientY); if (d || this.sel) this.choose(d); } });
    cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) this.setHover(this.pickAt(e.clientX, e.clientY)); });
    cv.addEventListener('pointerleave', () => this.setHover(null));
    this.stage.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { if (this.sel) this.close(); return; } if (['BUTTON', 'SELECT'].includes(e.target.tagName)) return;
      const D = THREE.MathUtils.degToRad, map = { ArrowLeft: () => this.turn(D(-15), 0), ArrowRight: () => this.turn(D(15), 0), ArrowUp: () => this.turn(0, D(-8)), ArrowDown: () => this.turn(0, D(8)), '+': () => this.zoomBy(1.3), '=': () => this.zoomBy(1.3), '-': () => this.zoomBy(1 / 1.3) };
      if (map[e.key]) { e.preventDefault(); map[e.key](); }
    });
  }

  // ---------- loop ----------
  poke() { this.dirty = true; this.start(); }
  start() { if (this.ready && this.visible && !this.raf) this.raf = requestAnimationFrame((t) => this.loop(t)); }
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; this.last = 0; }
  loop(now) { this.raf = null; if (this.visible && this.frame(now)) this.start(); }
  frame(now, force) {
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60; this.last = now;
    let busy = this.stepAnim(now); if (this.ctl.update(dt)) busy = true;
    if (this.playing && this.view === 'one') { this.u = (this.u + dt / 7) % 1; busy = true; }
    if (busy || this.dirty || force) {
      this.S.arcs.visible = !this.morphing; this.S.flow(this.u); if (this.S.shadowDirty) { this.renderer.shadowMap.needsUpdate = true; this.S.shadowDirty = false; }
      this.renderer.render(this.scene, this.cam); this.placeLabels(); this.dirty = false;
    }
    return busy || !!this.anim || !!this.morphing;
  }
}

class Attention3D extends HTMLElement {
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

if (!customElements.get(TAG)) customElements.define(TAG, Attention3D);
