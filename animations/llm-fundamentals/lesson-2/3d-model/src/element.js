import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TOPICS, SENTENCES } from './data.js';

const TAG = 'agenticed-llm-meaning-space';
const SCRIPT_SRC = (document.currentScript && document.currentScript.src) || '';
const TITLE = 'Explore the meaning space in 3D';
const INTRO = 'Sixteen real sentence embeddings from all-MiniLM-L6-v2, arranged so that similar sentences lie close together. Select a sentence to see how similar it is to each of the others.';
const N = SENTENCES.length;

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
.lbl i{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:5px;vertical-align:1px}
.lbl.is-hover,.lbl.is-sel{color:#fff;background:#0B1020}
.lbl.is-b{color:#fff;background:#0369A1}
.lbl.is-dim{opacity:.38}
.score{position:absolute;left:0;top:0;font:700 12.5px/1 Outfit,Inter,sans-serif;color:#fff;background:#6D28D9;border-radius:999px;padding:5px 8px;box-shadow:0 2px 6px -2px rgba(76,29,149,.5);will-change:transform;white-space:nowrap}
.score.b{background:#0369A1;box-shadow:0 2px 6px -2px rgba(3,105,161,.5)}
.hide{opacity:0!important;visibility:hidden}
.tools{position:absolute;left:12px;bottom:12px;display:flex;gap:6px}
.tb,.reset{font:600 13px/1 Inter,system-ui,sans-serif;display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 12px;border-radius:999px;border:1px solid #E7E8F0;background:rgba(255,255,255,.94);color:#0B1020;cursor:pointer;box-shadow:0 1px 3px rgba(11,16,32,.06)}
.tb.sq{width:36px;padding:0;justify-content:center}
.tb svg,.reset svg{width:14px;height:14px;flex:none}
.reset{position:absolute;right:12px;bottom:12px;font-size:14px}
.tb:hover,.reset:hover{border-color:#CFCFE0}
.tb:focus-visible,.reset:focus-visible,.x:focus-visible,select:focus-visible,.row:focus-visible{outline:3px solid #8B5CF6;outline-offset:2px}
.hint{position:absolute;left:12px;top:12px;font:500 12.5px/1.3 Inter,system-ui,sans-serif;color:#5B6175;background:rgba(255,255,255,.88);border:1px solid #E7E8F0;border-radius:999px;padding:7px 12px;pointer-events:none;transition:opacity .3s}
.toast{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(11,16,32,.84);color:#fff;font:500 13.5px/1.4 Inter,system-ui,sans-serif;padding:9px 14px;border-radius:10px;opacity:0;transition:opacity .3s;pointer-events:none;text-align:center;max-width:80%}
.toast.on{opacity:1}
.info{position:absolute;top:12px;right:12px;width:300px;max-height:calc(100% - 70px);overflow:auto;background:#fff;border:1px solid #E7E8F0;border-radius:14px;padding:14px 14px 10px;box-shadow:0 8px 24px -10px rgba(11,16,32,.25);font-size:13.5px;line-height:1.5}
.info[hidden]{display:none}
.ph{display:inline-flex;align-items:center;gap:6px;font:600 12px/1 Inter,system-ui,sans-serif;color:#1E2336;background:#F4F5FB;border-radius:999px;padding:5px 9px;margin-bottom:8px}
.ph i{width:8px;height:8px;border-radius:50%;display:block}
.info h4{font:600 16px/1.35 Outfit,Inter,sans-serif;margin:0 0 8px;padding-right:28px}
.info .sub{font:600 12px/1.3 Inter,system-ui,sans-serif;color:#5B6175;margin:2px 0 6px;display:flex;justify-content:space-between}
.list{display:flex;flex-direction:column;gap:2px;margin:0;padding:0;list-style:none}
.row{display:grid;grid-template-columns:1fr 76px 44px;align-items:center;gap:8px;width:100%;border:0;background:none;padding:4px 6px;border-radius:8px;cursor:pointer;text-align:left;font:500 12.5px/1.3 Inter,system-ui,sans-serif;color:#1E2336}
.row:hover{background:#F6F7FB}
.row[aria-pressed=true]{background:#E0F2FE}
.row .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:flex;align-items:center;gap:6px}
.row .n i{width:7px;height:7px;border-radius:50%;flex:none}
.row .bar{height:8px;border-radius:4px;background:#EEF0F6;position:relative;overflow:hidden}
.row .bar b{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:#8B5CF6}
.row[aria-pressed=true] .bar b{background:#0284C7}
.row .v{font:700 12.5px/1 Outfit,Inter,sans-serif;text-align:right;font-variant-numeric:tabular-nums}
.pair{margin:8px 0 2px;padding:8px 10px;border-radius:10px;background:#F0F9FF;border:1px solid #BAE6FD;font-size:13px;color:#0C4A6E}
.pair[hidden]{display:none}
.pair b{font:700 15px Outfit,Inter,sans-serif}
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
  .stage{aspect-ratio:3/4}
  .tools{left:8px;bottom:8px}.reset{right:8px;bottom:8px}
  .tb .t{display:none}.tb.play{width:36px;padding:0;justify-content:center}
  .hint{left:8px;top:8px;right:8px;text-align:center}
  .info{top:auto;left:8px;right:8px;bottom:52px;width:auto;max-height:56%;padding:12px 12px 8px;font-size:13px}
  .info h4{font-size:15px}
  .lbl{font-size:12px}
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
const fmt = (v) => (v < 0 ? '−' + (-v).toFixed(3) : v.toFixed(3));

function ensureFonts() {
  if (document.querySelector('link[data-agenticed-fonts]') || document.querySelector('link[href*="fonts.googleapis.com"][href*="Outfit"]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.setAttribute('data-agenticed-fonts', '');
  l.href = 'https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700&family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,500&display=swap';
  document.head.appendChild(l);
}

function markup() {
  const legend = Object.values(TOPICS).map((t) => `<li><i style="background:${t.color}"></i>${esc(t.name)}</li>`).join('');
  const opts = SENTENCES.map((s, i) => `<option value="${i}">${esc(s.short)}</option>`).join('');
  return `<div class="root"><div class="card">
  <h3 class="title">${TITLE}</h3><p class="intro">${INTRO}</p>
  <div class="stage" tabindex="0" role="group" aria-roledescription="interactive 3D model"
    aria-label="${TITLE}. Use the arrow keys to turn the model, plus and minus to zoom, and the Go to a sentence list to read each sentence and its similarity scores.">
    <canvas aria-hidden="true"></canvas>
    <div class="labels" aria-hidden="true"></div>
    <div class="hint" aria-hidden="true">Drag to turn. Select a sentence.</div>
    <div class="toast" role="status"></div>
    <div class="info" hidden role="region" aria-live="polite" aria-label="About this sentence">
      <button type="button" class="x" aria-label="Close">${ICON.x}</button><div class="info-b"></div></div>
    <div class="tools">
      <button type="button" class="tb play" data-act="play" aria-label="Pause the rotation">${ICON.pause}<span class="t">Pause rotation</span></button>
      <button type="button" class="tb sq" data-act="out" aria-label="Zoom out">${ICON.minus}</button>
      <button type="button" class="tb sq" data-act="in" aria-label="Zoom in">${ICON.plus}</button>
    </div>
    <button type="button" class="reset" data-act="reset" aria-label="Reset view">${ICON.reset}<span class="t">Reset view</span></button>
  </div>
  <div class="foot"><ul class="legend" aria-label="Topics">${legend}</ul>
    <label><span class="sr">Go to a sentence</span><select data-act="pick"><option value="">Go to a sentence</option>${opts}</select></label></div>
  <p class="help">Positions come from multidimensional scaling of 1 − cosine similarity, so distances in the model are approximate. The scores in the card are exact cosine similarities between the full 384-number embeddings.</p>
</div></div>`;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function discTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(109,40,217,.10)'); g.addColorStop(0.6, 'rgba(14,165,233,.05)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function tube(a, b, r, mat) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, 10, 1, true);
  const m = new THREE.Mesh(g, mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

class Viewer {
  constructor(shadow, reduce) {
    this.sh = shadow; this.reduce = reduce;
    this.stage = shadow.querySelector('.stage');
    this.canvas = shadow.querySelector('canvas');
    this.layer = shadow.querySelector('.labels');
    this.playing = !reduce; this.A = null; this.B = null; this.hover = null;
    this.dirty = true; this.visible = false; this.atHome = true; this.anim = null;
  }

  async init() {
    try { this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true }); }
    catch (e) { return this.fallback(); }
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0xffffff, 0);
    try { await Promise.race([Promise.all(['600 12.5px Inter', '700 12.5px Outfit'].map((f) => document.fonts.load(f))), new Promise((res) => setTimeout(res, 2500))]); } catch (e) { /* fallback fonts */ }

    const scene = this.scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0xdcdff0, 1.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(-5, 12, 8); scene.add(sun);
    const rim = new THREE.DirectionalLight(0xc4b5fd, 0.6); rim.position.set(6, 3, -8); scene.add(rim);

    // points
    const P = SENTENCES.map((s) => new THREE.Vector3(...s.pos));
    const ys = P.map((p) => p.y);
    this.floorY = Math.min(...ys) - 0.7;
    this.center = new THREE.Vector3(0, (Math.min(...ys) + Math.max(...ys)) / 2 - 0.3, 0);
    this.radius = Math.max(...P.map((p) => p.distanceTo(this.center))) + 0.6;
    const glow = glowTexture();
    const sphere = new THREE.SphereGeometry(0.27, 32, 20), pickGeo = new THREE.SphereGeometry(0.55, 10, 8);
    const pickMat = new THREE.MeshBasicMaterial({ visible: false });
    this.pts = SENTENCES.map((s, i) => {
      const col = new THREE.Color(TOPICS[s.topic].color);
      const g = new THREE.Group(); g.position.copy(P[i]);
      const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.32, metalness: 0.05, emissive: col.clone().multiplyScalar(0.18), transparent: true });
      const ball = new THREE.Mesh(sphere, mat);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col, transparent: true, opacity: 0.42, depthWrite: false }));
      halo.scale.setScalar(1.25);
      const pick = new THREE.Mesh(pickGeo, pickMat); pick.userData.i = i;
      g.add(halo, ball, pick); scene.add(g);
      const drop = new THREE.Line(new THREE.BufferGeometry().setFromPoints([P[i], new THREE.Vector3(P[i].x, this.floorY, P[i].z)]),
        new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.35 }));
      const shadowDot = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false }));
      shadowDot.rotation.x = -Math.PI / 2; shadowDot.position.set(P[i].x, this.floorY + 0.005, P[i].z);
      scene.add(drop, shadowDot);
      return { i, s, pos: P[i], g, ball, mat, halo, pick, drop, shadowDot, op: 1, opT: 1, sc: 1, scT: 1 };
    });
    this.pickables = this.pts.map((p) => p.pick);

    // floor: soft disc and polar grid
    const R = 6.6;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(R + 0.8, 64), new THREE.MeshBasicMaterial({ map: discTexture(), transparent: true, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = this.floorY - 0.01; scene.add(disc);
    const grid = new THREE.PolarGridHelper(R, 12, 6, 96, 0xc9cce0, 0xdfe2ee);
    grid.position.y = this.floorY; grid.material.transparent = true; grid.material.opacity = 0.75; scene.add(grid);

    // topic pairs: same topic and each other's nearest neighbour
    this.links = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = SENTENCES[i], b = SENTENCES[j];
      const nn = (k) => { let best = -1, bi = -1; SENTENCES[k].cos.forEach((v, q) => { if (q !== k && v > best) { best = v; bi = q; } }); return bi; };
      if (a.topic === b.topic && nn(i) === j && nn(j) === i) {
        const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(TOPICS[a.topic].color), transparent: true, opacity: 0.45, depthWrite: false });
        const t = tube(P[i], P[j], 0.028, m); scene.add(t); this.links.push({ i, j, t, m });
      }
    }
    this.selGroup = new THREE.Group(); scene.add(this.selGroup);

    this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    this.canvas.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) { e.stopImmediatePropagation(); this.toast('Hold Ctrl and scroll to zoom, or use the zoom buttons'); }
    }, { capture: true });
    const ctl = this.ctl = new OrbitControls(this.cam, this.canvas);
    ctl.enableDamping = !this.reduce; ctl.dampingFactor = 0.08; ctl.rotateSpeed = 0.7; ctl.enablePan = false;
    ctl.minPolarAngle = THREE.MathUtils.degToRad(12); ctl.maxPolarAngle = THREE.MathUtils.degToRad(96);
    ctl.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    ctl.autoRotateSpeed = 0.8;
    ctl.addEventListener('start', () => { this.cancelAnim(); this.atHome = false; this.canvas.classList.add('is-drag'); this.hideHint(); this.poke(); });
    ctl.addEventListener('end', () => this.canvas.classList.remove('is-drag'));
    ctl.addEventListener('change', () => this.poke());

    this.buildLabels(); this.bindUI();
    this.resize(true);
    new ResizeObserver(() => this.resize(false)).observe(this.stage);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { this.measure(); this.dirty = true; });
    this.setPlaying(this.playing);
    this.ready = true;
    if (this.visible) this.start();
  }

  fallback() {
    const img = SCRIPT_SRC ? new URL('meaning-space-preview.jpg', SCRIPT_SRC).href : '';
    const f = document.createElement('div'); f.className = 'fallback';
    f.innerHTML = (img ? `<div><img src="${img}" alt="Sixteen sentence embeddings shown as coloured points in 3D; sentences on the same topic lie in pairs.">` : '<div>')
      + 'This browser cannot show the interactive 3D model, so here is a picture of it.</div>';
    this.stage.appendChild(f);
    this.sh.querySelectorAll('.tools,.reset,.hint').forEach((n) => (n.hidden = true));
  }

  // ---------- labels ----------
  buildLabels() {
    for (const p of this.pts) {
      const el = document.createElement('div'); el.className = 'lbl';
      this.layer.appendChild(el); p.label = el;
    }
    this.scores = [0, 1, 2, 3].map((k) => { const el = document.createElement('div'); el.className = 'score' + (k === 3 ? ' b' : ''); el.classList.add('hide'); this.layer.appendChild(el); return { el }; });
    this.setLabelText();
  }
  setLabelText() {
    const small = this.narrow();
    for (const p of this.pts) p.label.innerHTML = `<i style="background:${TOPICS[p.s.topic].color}"></i>` + esc(small ? p.s.tiny : p.s.short);
    this.measure();
  }
  measure() { for (const p of this.pts) { p.w = p.label.offsetWidth; p.h = p.label.offsetHeight; } for (const s of this.scores) { s.w = s.el.offsetWidth; s.h = s.el.offsetHeight; } }

  project(v) {
    const q = (this.v3 || (this.v3 = new THREE.Vector3())).copy(v).project(this.cam);
    return { x: (q.x + 1) / 2 * this.W, y: (1 - q.y) / 2 * this.H, z: q.z };
  }
  placeLabels() {
    const W = this.W, H = this.H, placed = [];
    const st = this.stage.getBoundingClientRect();
    for (const sel of ['.tools', '.reset', '.info', '.hint']) {
      const n = this.sh.querySelector(sel); if (!n || n.hidden || !n.offsetWidth || getComputedStyle(n).opacity === '0') continue;
      const r = n.getBoundingClientRect(); placed.push({ x0: r.left - st.left - 4, y0: r.top - st.top - 4, x1: r.right - st.left + 4, y1: r.bottom - st.top + 4 });
    }
    const hit = (r) => placed.some((p) => r.x0 < p.x1 && p.x0 < r.x1 && r.y0 < p.y1 && p.y0 < r.y1);
    const scr = this.pts.map((p) => ({ p, ...this.project(p.pos) }));
    const dots = scr.map((o) => ({ i: o.p.i, x0: o.x - 8, y0: o.y - 8, x1: o.x + 8, y1: o.y + 8 }));
    const onDot = (r, own) => dots.some((d) => d.i !== own && r.x0 < d.x1 && d.x0 < r.x1 && r.y0 < d.y1 && d.y0 < r.y1);
    const placeLabel = (o, far) => {
      const p = o.p, w = p.w, h = p.h, rad = 11;
      const cands = [[o.x + rad, o.y - h / 2], [o.x - rad - w, o.y - h / 2], [o.x - w / 2, o.y - rad - h], [o.x - w / 2, o.y + rad],
        [o.x + rad - 2, o.y - h - 4], [o.x - w - rad + 2, o.y - h - 4], [o.x + rad - 2, o.y + 4], [o.x - w - rad + 2, o.y + 4]];
      if (far) for (const d of [20, 30]) cands.push([o.x + d, o.y - h / 2], [o.x - d - w, o.y - h / 2], [o.x - w / 2, o.y - d - h], [o.x - w / 2, o.y + d]);
      let pos = null;
      for (const [x, y] of cands) {
        const r = { x0: x - 1, y0: y - 1, x1: x + w + 1, y1: y + h + 1 };
        if (r.x0 < 2 || r.x1 > W - 2 || r.y0 < 2 || r.y1 > H - 2 || hit(r) || onDot(r, p.i)) continue;
        pos = [x, y]; placed.push(r); break;
      }
      const show = !!pos;
      if (p.shown !== show) { p.label.classList.toggle('hide', !show); p.shown = show; }
      if (show) {
        const tx = Math.round(pos[0]), ty = Math.round(pos[1]);
        if (tx !== p.tx || ty !== p.ty) { p.label.style.transform = `translate(${tx}px,${ty}px)`; p.tx = tx; p.ty = ty; }
      }
    };
    // 1. the selected and compared sentences
    const first = scr.filter((o) => o.p.i === this.A || o.p.i === this.B).sort((a) => (a.p.i === this.A ? -1 : 1));
    for (const o of first) placeLabel(o, true);
    // 2. the score chips on the selection lines
    const lines = this.selLines || [];
    this.scores.forEach((s, k) => {
      const L = lines.find((l) => l.slot === k);
      if (!L) { if (!s.hidden) { s.el.classList.add('hide'); s.hidden = true; } return; }
      if (s.text !== L.text) { s.el.textContent = L.text; s.text = L.text; s.w = s.el.offsetWidth; s.h = s.el.offsetHeight; }
      let pos = null;
      const tmp = this.v3b || (this.v3b = new THREE.Vector3());
      search: for (const t of [0.5, 0.38, 0.62, 0.28, 0.72]) {
        const m = this.project(tmp.copy(L.a).lerp(L.b, t));
        for (const [dx, dy] of [[0, 0], [0, -15], [0, 15], [-22, 0], [22, 0]]) {
          const x = m.x - s.w / 2 + dx, y = m.y - s.h / 2 + dy;
          const r = { x0: x - 2, y0: y - 2, x1: x + s.w + 2, y1: y + s.h + 2 };
          if (x < 4 || x + s.w > W - 4 || y < 2 || y + s.h > H - 2 || hit(r)) continue;
          pos = [x, y]; placed.push(r); break search;
        }
      }
      if (!pos) { s.el.classList.add('hide'); s.hidden = true; return; }
      if (s.hidden !== false) { s.el.classList.remove('hide'); s.hidden = false; }
      s.el.style.transform = `translate(${Math.round(pos[0])}px,${Math.round(pos[1])}px)`;
    });
    // 3. everything else: hovered, then the nearest neighbours, then nearest to the camera
    const rank = (o) => (o.p.i === this.hover ? -1 : (this.nearSet && this.nearSet.has(o.p.i) ? -0.5 : 0));
    const rest = scr.filter((o) => o.p.i !== this.A && o.p.i !== this.B).sort((a, b) => rank(a) - rank(b) || a.z - b.z);
    for (const o of rest) placeLabel(o, o.p.i === this.hover);
  }

  // ---------- camera ----------
  narrow() { return this.H > this.W; }
  homeView() {
    // Fit the projected points (with room for their labels) into the space between the hint and the buttons.
    const nar = this.narrow(), D = THREE.MathUtils.degToRad, c = this.cam;
    const v = { target: this.center.clone(), theta: D(28), phi: D(64), dist: 20 };
    const top = nar ? 50 : 52, bottom = nar ? 56 : 60, side = nar ? 46 : 96;
    for (let it = 0; it < 4; it++) {
      const dir = new THREE.Vector3().setFromSphericalCoords(v.dist, v.phi, v.theta);
      c.position.copy(v.target).add(dir); c.lookAt(v.target); c.updateMatrixWorld(); c.updateProjectionMatrix();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of this.pts) { const q = this.project(p.pos); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const k = Math.max((x1 - x0) / (this.W - 2 * side), (y1 - y0) / (this.H - top - bottom - 24));
      v.dist *= k;
      const ppu = this.H / (2 * v.dist * Math.tan(D(c.fov) / 2));
      const up = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1), right = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0);
      const wantY = (top + this.H - bottom) / 2, gotY = this.H / 2 + ((y0 + y1) / 2 - this.H / 2) / k;
      const gotX = this.W / 2 + ((x0 + x1) / 2 - this.W / 2) / k;
      v.target.addScaledVector(up, (wantY - gotY) / ppu).addScaledVector(right, (gotX - this.W / 2) / ppu);
    }
    return v;
  }
  applyView(v) {
    const dir = new THREE.Vector3().setFromSphericalCoords(v.dist, v.phi, v.theta);
    this.ctl.target.copy(v.target); this.cam.position.copy(v.target).add(dir); this.cam.lookAt(v.target);
    this.ctl.update(); this.dirty = true;
  }
  currentView() {
    const off = this.cam.position.clone().sub(this.ctl.target), s = new THREE.Spherical().setFromVector3(off);
    return { target: this.ctl.target.clone(), theta: s.theta, phi: s.phi, dist: s.radius };
  }
  tweenTo(to, dur = 700) {
    const from = this.currentView();
    let dt = to.theta - from.theta; dt = Math.atan2(Math.sin(dt), Math.cos(dt));
    to = { ...to, theta: from.theta + dt, dist: THREE.MathUtils.clamp(to.dist, this.ctl.minDistance, this.ctl.maxDistance) };
    if (this.reduce) { this.applyView(to); return; }
    this.anim = { from, to, t0: performance.now(), dur }; this.ctl.enabled = false; this.poke();
  }
  stepAnim(now) {
    const a = this.anim; if (!a) return false;
    const k = Math.min(1, (now - a.t0) / a.dur), e = ease(k), L = THREE.MathUtils.lerp;
    this.applyView({ target: a.from.target.clone().lerp(a.to.target, e), theta: L(a.from.theta, a.to.theta, e), phi: L(a.from.phi, a.to.phi, e), dist: L(a.from.dist, a.to.dist, e) });
    if (k >= 1) this.cancelAnim();
    return true;
  }
  cancelAnim() { if (this.anim) { this.anim = null; this.ctl.enabled = true; } }
  zoomBy(f) { const v = this.currentView(); v.dist /= f; this.atHome = false; this.tweenTo(v, 320); }
  turn(dT, dP) {
    const v = this.currentView(); v.theta += dT;
    v.phi = THREE.MathUtils.clamp(v.phi + dP, this.ctl.minPolarAngle, this.ctl.maxPolarAngle);
    this.atHome = false; this.tweenTo(v, 320);
  }
  resetView() { this.atHome = true; this.select(null); this.tweenTo(this.home, 750); }

  resize(first) {
    const w = this.stage.clientWidth, h = this.stage.clientHeight;
    if (!w || !h || (!first && w === this.W && h === this.H)) return;
    const wasNarrow = this.W ? this.narrow() : null;
    this.W = w; this.H = h;
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.home = this.homeView();
    this.ctl.minDistance = this.home.dist * 0.45; this.ctl.maxDistance = this.home.dist * 1.6;
    if (wasNarrow !== this.narrow()) this.setLabelText();
    if (first || this.atHome || wasNarrow !== this.narrow()) { this.cancelAnim(); this.applyView(this.home); this.atHome = true; }
    this.measure(); this.dirty = true; this.frame(performance.now(), true);
  }

  // ---------- selection ----------
  pickAt(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    const p = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    const rc = this.rc || (this.rc = new THREE.Raycaster());
    rc.setFromCamera(p, this.cam);
    const hit = rc.intersectObjects(this.pickables, false)[0];
    return hit ? hit.object.userData.i : null;
  }
  setHover(i) {
    if (i === this.hover) return;
    if (this.hover != null) this.pts[this.hover].label.classList.remove('is-hover');
    this.hover = i;
    if (i != null) this.pts[i].label.classList.add('is-hover');
    this.canvas.classList.toggle('is-pick', i != null);
    this.refreshTargets(); this.poke();
  }
  ranked(i) { return SENTENCES[i].cos.map((v, j) => ({ j, v })).filter((o) => o.j !== i).sort((a, b) => b.v - a.v); }
  select(i, fly = true) {
    if (this.A != null) this.pts[this.A].label.classList.remove('is-sel');
    this.A = i; this.B = null;
    const info = this.sh.querySelector('.info'), sel = this.sh.querySelector('select');
    if (i == null) { info.hidden = true; sel.value = ''; this.nearSet = null; this.buildSelLines(); this.refreshTargets(); this.poke(); return; }
    if (this.playing) this.setPlaying(false);
    this.hideHint();
    const s = SENTENCES[i], t = TOPICS[s.topic];
    this.pts[i].label.classList.add('is-sel'); sel.value = String(i);
    const rows = this.ranked(i).map(({ j, v }) => {
      const o = SENTENCES[j];
      return `<li><button type="button" class="row" data-j="${j}" aria-pressed="false"><span class="n"><i style="background:${TOPICS[o.topic].color}"></i>${esc(o.short)}</span>`
        + `<span class="bar"><b style="width:${(Math.max(0, v) * 100).toFixed(1)}%"></b></span><span class="v">${fmt(v)}</span></button></li>`;
    }).join('');
    this.sh.querySelector('.info-b').innerHTML = `<span class="ph"><i style="background:${t.color}"></i>${esc(t.name)}</span><h4>${esc(s.text)}</h4>`
      + `<div class="pair" hidden></div><p class="sub"><span>Cosine similarity to each sentence</span><span>−1 to 1</span></p><ul class="list">${rows}</ul>`;
    this.sh.querySelectorAll('.row').forEach((b) => b.addEventListener('click', () => this.compare(+b.dataset.j)));
    info.hidden = false; info.scrollTop = 0;
    this.nearSet = new Set(this.ranked(i).slice(0, 3).map((o) => o.j));
    this.buildSelLines(); this.refreshTargets();
    if (fly) this.flyTo(i);
    this.poke();
  }
  flyTo(i, j = null) {
    // Put the selected point (or the midpoint of a compared pair) in the middle of the space the card leaves free,
    // far enough away that both compared points fit in that space.
    const info = this.sh.querySelector('.info'), D = THREE.MathUtils.degToRad;
    const v = this.currentView(), c = this.cam, nar = this.narrow();
    const a = this.pts[i].pos, b = j == null ? null : this.pts[j].pos;
    v.target = b ? a.clone().lerp(b, 0.5) : a.clone();
    v.dist = Math.min(v.dist, this.home.dist * (nar ? 0.95 : 0.85));
    const tv = Math.tan(D(c.fov) / 2), th = tv * c.aspect;
    if (b) {
      const L = a.distanceTo(b) * 1.5;
      const freeW = nar ? this.W - 24 : this.W - info.offsetWidth - 48, freeH = nar ? this.H - info.offsetHeight - 80 : this.H - 80;
      v.dist = Math.max(v.dist, (L * this.W) / (2 * th * freeW), (L * this.H) / (2 * tv * freeH));
    }
    v.dist = THREE.MathUtils.clamp(v.dist, this.ctl.minDistance, this.ctl.maxDistance);
    const dir = new THREE.Vector3().setFromSphericalCoords(v.dist, v.phi, v.theta);
    const m = new THREE.Matrix4().lookAt(v.target.clone().add(dir), v.target, c.up);
    const right = new THREE.Vector3().setFromMatrixColumn(m, 0), up = new THREE.Vector3().setFromMatrixColumn(m, 1);
    const ppu = this.H / (2 * v.dist * tv);
    if (nar) { const yc = (12 + (this.H - 52 - info.offsetHeight)) / 2; v.target.addScaledVector(up, -(this.H / 2 - yc) / ppu); }
    else { const xc = (this.W - info.offsetWidth - 24) / 2; v.target.addScaledVector(right, (this.W / 2 - xc) / ppu); }
    this.atHome = false; this.tweenTo(v, 650);
  }
  compare(j) {
    if (this.A == null) return;
    if (this.B != null) this.pts[this.B].label.classList.remove('is-b');
    this.B = this.B === j ? null : j;
    this.sh.querySelectorAll('.row').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.j === this.B)));
    const pair = this.sh.querySelector('.pair');
    if (this.B != null) {
      this.pts[this.B].label.classList.add('is-b');
      const v = SENTENCES[this.A].cos[this.B];
      pair.innerHTML = `Compared with “${esc(SENTENCES[this.B].text)}”: <b>${fmt(v)}</b>`; pair.hidden = false;
    } else pair.hidden = true;
    this.buildSelLines(); this.refreshTargets();
    this.flyTo(this.A, this.B);
    this.poke();
  }
  buildSelLines() {
    for (const c of [...this.selGroup.children]) { this.selGroup.remove(c); c.geometry.dispose(); }
    this.selLines = [];
    if (this.A == null) return;
    const a = this.pts[this.A].pos;
    const near = this.ranked(this.A).slice(0, 3);
    near.forEach(({ j, v }, k) => {
      if (j === this.B) return;
      const m = this.lineMat || (this.lineMat = new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.7, depthWrite: false }));
      const t = tube(a, this.pts[j].pos, 0.02 + 0.05 * Math.max(0, v), m); this.selGroup.add(t);
      this.selLines.push({ slot: k, a: a.clone(), b: this.pts[j].pos.clone(), text: fmt(v) });
    });
    if (this.B != null) {
      const m = this.lineMatB || (this.lineMatB = new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.85, depthWrite: false }));
      const v = SENTENCES[this.A].cos[this.B];
      this.selGroup.add(tube(a, this.pts[this.B].pos, 0.04, m));
      this.selLines.push({ slot: 3, a: a.clone(), b: this.pts[this.B].pos.clone(), text: fmt(v) });
    }
  }
  refreshTargets() {
    const A = this.A;
    for (const p of this.pts) {
      let op = 1;
      if (A != null && p.i !== A && p.i !== this.B && !this.nearSet.has(p.i)) op = 0.28;
      p.opT = op;
      p.scT = p.i === A || p.i === this.B ? 1.35 : p.i === this.hover ? 1.25 : 1;
      p.label.classList.toggle('is-dim', op < 1);
    }
    for (const l of this.links) l.m.opacity = A == null ? 0.45 : 0.12;
    this.dirty = true;
  }
  setPlaying(on) {
    this.playing = on;
    const b = this.sh.querySelector('[data-act=play]');
    b.innerHTML = (on ? ICON.pause : ICON.play) + `<span class="t">${on ? 'Pause rotation' : 'Play rotation'}</span>`;
    b.setAttribute('aria-label', on ? 'Pause the rotation' : 'Play the rotation');
    if (this.ctl) this.ctl.autoRotate = on;
    this.poke();
  }
  hideHint() { const h = this.sh.querySelector('.hint'); if (h && h.style.opacity !== '0') { h.style.opacity = '0'; this.dirty = true; } }
  toast(msg) {
    const t = this.sh.querySelector('.toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(this.toastT); this.toastT = setTimeout(() => t.classList.remove('on'), 1600);
  }

  bindUI() {
    const sh = this.sh;
    sh.querySelector('[data-act=play]').addEventListener('click', () => this.setPlaying(!this.playing));
    sh.querySelector('[data-act=in]').addEventListener('click', () => this.zoomBy(1.3));
    sh.querySelector('[data-act=out]').addEventListener('click', () => this.zoomBy(1 / 1.3));
    sh.querySelector('[data-act=reset]').addEventListener('click', () => this.resetView());
    sh.querySelector('.x').addEventListener('click', () => { this.select(null); this.stage.focus({ preventScroll: true }); });
    sh.querySelector('select').addEventListener('change', (e) => this.select(e.target.value === '' ? null : +e.target.value));
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
      if (moved < 6) {
        const i = this.pickAt(e.clientX, e.clientY);
        if (i != null && this.A != null && i !== this.A) this.compare(i);
        else if (i != null) this.select(i);
        else if (this.A != null) this.select(null);
      }
    });
    this.canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) this.setHover(this.pickAt(e.clientX, e.clientY)); });
    this.canvas.addEventListener('pointerleave', () => this.setHover(null));
    this.stage.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT') { if (e.key === 'Escape') this.select(null); return; }
      const k = e.key, D = THREE.MathUtils.degToRad;
      const map = { ArrowLeft: () => this.turn(D(-15), 0), ArrowRight: () => this.turn(D(15), 0), ArrowUp: () => this.turn(0, D(-8)), ArrowDown: () => this.turn(0, D(8)),
        '+': () => this.zoomBy(1.3), '=': () => this.zoomBy(1.3), '-': () => this.zoomBy(1 / 1.3), Escape: () => this.select(null) };
      if (map[k]) { e.preventDefault(); map[k](); }
    });
  }

  // ---------- loop ----------
  poke() { this.dirty = true; this.start(); }
  start() { if (this.ready && this.visible && !this.raf) this.raf = requestAnimationFrame((t) => this.loop(t)); }
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; this.last = 0; }
  loop(now) { const busy = this.visible ? this.frame(now) : false; this.raf = null; if (busy) this.start(); }
  frame(now, force) {
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60; this.last = now;
    let busy = this.stepAnim(now);
    if (this.ctl.update(dt)) busy = true;
    if (this.playing && !this.anim) busy = true;
    const kf = this.reduce ? 1 : Math.min(1, dt * 10);
    for (const p of this.pts) {
      if (Math.abs(p.op - p.opT) > 0.004) { p.op += (p.opT - p.op) * kf; busy = true; } else p.op = p.opT;
      if (Math.abs(p.sc - p.scT) > 0.004) { p.sc += (p.scT - p.sc) * kf; busy = true; } else p.sc = p.scT;
      p.mat.opacity = p.op; p.halo.material.opacity = 0.42 * p.op; p.drop.material.opacity = 0.35 * p.op; p.shadowDot.material.opacity = 0.35 * p.op;
      p.ball.scale.setScalar(p.sc); p.halo.scale.setScalar(1.25 * p.sc);
    }
    if (busy || this.dirty || force) {
      this.renderer.render(this.scene, this.cam);
      this.placeLabels();
      this.dirty = false;
    }
    return busy || this.anim != null;
  }
}

class MeaningSpace3D extends HTMLElement {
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

if (!customElements.get(TAG)) customElements.define(TAG, MeaningSpace3D);
