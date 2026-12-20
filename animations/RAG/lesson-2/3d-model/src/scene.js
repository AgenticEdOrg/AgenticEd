// Builds the Lesson 2 RAG architecture scene: 10 components on three stage platforms, connections and flows. No DOM, no camera.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const AZ = THREE.MathUtils.degToRad(45);
const TOWARD_CAM = new THREE.Vector3(Math.sin(AZ), 0, Math.cos(AZ));
const SCREEN_RIGHT = new THREE.Vector3(Math.cos(AZ), 0, -Math.sin(AZ));
const W2 = (u, v) => SCREEN_RIGHT.clone().multiplyScalar(u).addScaledVector(TOWARD_CAM, v);
const FLOAT = 0.32;
const FONT = 'Inter, "Helvetica Neue", Arial, sans-serif';
const INK = '#24262d';

const std = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x2a2c33 });
const basicTex = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.lineCap = 'round'; x.lineJoin = 'round';
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function rr(x, X, Y, W, H, R) { x.beginPath(); x.roundRect(X, Y, W, H, R); }
function tint(c, k) { return '#' + new THREE.Color(c).lerp(new THREE.Color(0xffffff), k).getHexString(); }

function tubeGeo(a, b, r = 0.03) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, 8, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
}
function ballGeo(p, r) { const g = new THREE.SphereGeometry(r, 8, 6); g.translate(p.x, p.y, p.z); return g; }
function boxOutline(w, h, d, rad, r = 0.032) {
  const i = rad * 0.29, xs = [-w / 2 + i, w / 2 - i], ys = [i, h - i], zs = [-d / 2 + i, d / 2 - i];
  const g = []; const V = (a, b, c) => new THREE.Vector3(a, b, c);
  for (const y of ys) for (const z of zs) g.push(tubeGeo(V(xs[0], y, z), V(xs[1], y, z), r));
  for (const y of ys) for (const x of xs) g.push(tubeGeo(V(x, y, zs[0]), V(x, y, zs[1]), r));
  for (const x of xs) for (const z of zs) g.push(tubeGeo(V(x, ys[0], z), V(x, ys[1], z), r));
  for (const x of xs) for (const y of ys) for (const z of zs) g.push(ballGeo(V(x, y, z), r));
  return new THREE.Mesh(mergeGeometries(g), OUTLINE);
}
function block(w, h, d, color, rad = 0.13) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 5, rad), std(color));
  body.position.y = h / 2;
  g.add(body, boxOutline(w, h, d, rad));
  return g;
}
function flatPlane(w, h, map, rotY = AZ) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basicTex(map));
  m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, rotY, 0); return m;
}

const ICONS = {
  scan(x) {
    rr(x, 168, 128, 176, 236, 18); x.stroke();
    for (const y of [190, 230, 270]) { x.beginPath(); x.moveTo(205, y); x.lineTo(307, y); x.stroke(); }
    x.beginPath(); x.moveTo(205, 310); x.lineTo(265, 310); x.stroke();
    x.save(); x.strokeStyle = '#3f7fe0'; x.lineWidth = 20; x.beginPath(); x.moveTo(140, 255); x.lineTo(372, 255); x.stroke(); x.restore();
  },
  funnel(x) {
    x.beginPath(); x.moveTo(140, 160); x.lineTo(372, 160); x.lineTo(284, 268); x.lineTo(284, 352); x.lineTo(228, 384); x.lineTo(228, 268); x.closePath(); x.stroke();
    x.save(); x.fillStyle = INK; for (const [a, b] of [[190, 110], [256, 96], [320, 116]]) { x.beginPath(); x.arc(a, b, 11, 0, 7); x.fill(); } x.restore();
  },
  neural(x) {
    const L = [[[160, 200], [160, 312]], [[256, 160], [256, 256], [256, 352]], [[352, 256]]];
    for (let i = 0; i < 2; i++) for (const a of L[i]) for (const b of L[i + 1]) { x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }
    x.save(); x.lineWidth = 14; for (const l of L) for (const p of l) { x.beginPath(); x.arc(...p, 26, 0, 7); x.fillStyle = '#fff'; x.fill(); x.stroke(); } x.restore();
  },
  vectors(x) {
    x.beginPath(); x.moveTo(170, 150); x.lineTo(140, 150); x.lineTo(140, 362); x.lineTo(170, 362); x.stroke();
    x.beginPath(); x.moveTo(342, 150); x.lineTo(372, 150); x.lineTo(372, 362); x.lineTo(342, 362); x.stroke();
    const cols = ['#3f7fe0', '#2bb39a', '#9b7be8', '#f0954a'];
    [0.8, 0.45, 0.65, 0.25].forEach((v, i) => { x.save(); x.fillStyle = cols[i]; rr(x, 180, 180 + i * 46, 152 * v, 26, 10); x.fill(); x.restore(); });
  },
  search(x) {
    x.beginPath(); x.arc(228, 228, 84, 0, 7); x.stroke();
    x.save(); x.lineWidth = 34; x.beginPath(); x.moveTo(290, 290); x.lineTo(366, 366); x.stroke(); x.restore();
    x.save(); x.strokeStyle = '#3f7fe0'; x.lineWidth = 14; x.beginPath(); x.arc(228, 228, 46, Math.PI * 1.1, Math.PI * 1.6); x.stroke(); x.restore();
  },
  retrieve(x) {
    x.beginPath(); x.moveTo(140, 284); x.lineTo(140, 372); x.lineTo(372, 372); x.lineTo(372, 284); x.stroke();
    x.beginPath(); x.moveTo(256, 324); x.lineTo(256, 132); x.stroke();
    x.beginPath(); x.moveTo(196, 192); x.lineTo(256, 132); x.lineTo(316, 192); x.stroke();
  },
  merge(x) {
    x.beginPath(); x.moveTo(130, 160); x.quadraticCurveTo(200, 160, 236, 256); x.stroke();
    x.beginPath(); x.moveTo(130, 352); x.quadraticCurveTo(200, 352, 236, 256); x.stroke();
    x.beginPath(); x.moveTo(236, 256); x.lineTo(270, 256); x.stroke();
    x.save(); x.lineWidth = 30; x.beginPath(); x.moveTo(300, 256); x.lineTo(392, 256); x.moveTo(346, 210); x.lineTo(346, 302); x.stroke(); x.restore();
  },
  sparkle(x) {
    const c = [236, 280], s = 120, k = 18;
    x.beginPath(); x.moveTo(c[0], c[1] - s);
    x.quadraticCurveTo(c[0] + k, c[1] - k, c[0] + s, c[1]); x.quadraticCurveTo(c[0] + k, c[1] + k, c[0], c[1] + s);
    x.quadraticCurveTo(c[0] - k, c[1] + k, c[0] - s, c[1]); x.quadraticCurveTo(c[0] - k, c[1] - k, c[0], c[1] - s);
    x.stroke();
    x.save(); x.lineWidth = 18; x.beginPath(); x.moveTo(356, 112); x.lineTo(356, 176); x.moveTo(324, 144); x.lineTo(388, 144); x.stroke(); x.restore();
  },
  scissors(x) {
    for (const [cx, cy] of [[176, 336], [176, 176]]) { x.beginPath(); x.arc(cx, cy, 46, 0, 7); x.stroke(); }
    x.beginPath(); x.moveTo(214, 312); x.lineTo(380, 196); x.moveTo(214, 200); x.lineTo(380, 316); x.stroke();
    x.save(); x.fillStyle = INK; x.beginPath(); x.arc(262, 256, 14, 0, 7); x.fill(); x.restore();
  },
  braces(x) {
    x.save(); x.lineWidth = 26;
    x.beginPath(); x.moveTo(200, 130); x.quadraticCurveTo(160, 130, 160, 170); x.lineTo(160, 226); x.quadraticCurveTo(160, 256, 126, 256);
    x.quadraticCurveTo(160, 256, 160, 286); x.lineTo(160, 342); x.quadraticCurveTo(160, 382, 200, 382); x.stroke();
    x.beginPath(); x.moveTo(312, 130); x.quadraticCurveTo(352, 130, 352, 170); x.lineTo(352, 226); x.quadraticCurveTo(352, 256, 386, 256);
    x.quadraticCurveTo(352, 256, 352, 286); x.lineTo(352, 342); x.quadraticCurveTo(352, 382, 312, 382); x.stroke(); x.restore();
    x.save(); x.fillStyle = '#f0954a'; rr(x, 206, 200, 100, 34, 12); x.fill(); x.fillStyle = '#3f7fe0'; rr(x, 206, 278, 100, 34, 12); x.fill(); x.restore();
  },
  loader(x) {
    x.beginPath(); x.moveTo(150, 120); x.lineTo(290, 120); x.lineTo(350, 180); x.lineTo(350, 392); x.lineTo(150, 392); x.closePath(); x.stroke();
    x.beginPath(); x.moveTo(290, 120); x.lineTo(290, 180); x.lineTo(350, 180); x.stroke();
    for (const y of [236, 284]) { x.beginPath(); x.moveTo(190, y); x.lineTo(310, y); x.stroke(); }
    x.save(); x.strokeStyle = '#3f7fe0'; x.lineWidth = 22; x.beginPath(); x.moveTo(250, 320); x.lineTo(250, 452); x.moveTo(208, 410); x.lineTo(250, 452); x.lineTo(292, 410); x.stroke(); x.restore();
  },
  chat(x) {
    rr(x, 120, 140, 272, 184, 40); x.stroke();
    x.beginPath(); x.moveTo(190, 324); x.lineTo(170, 386); x.lineTo(246, 324); x.stroke();
    for (const a of [196, 256, 316]) { x.save(); x.fillStyle = INK; x.beginPath(); x.arc(a, 232, 16, 0, 7); x.fill(); x.restore(); }
  },
};
function addBadge(g, icon, color, size, topY) {
  const t = canvasTex(512, 512, (x) => {
    x.fillStyle = tint(color, 0.72); x.beginPath(); x.arc(256, 256, 236, 0, 7); x.fill();
    x.strokeStyle = INK; x.lineWidth = 24; ICONS[icon](x);
  });
  const p = flatPlane(size, size, t); p.position.y = topY + 0.008; g.add(p);
}
function shadowPlane(w, d) {
  const t = canvasTex(256, 256, (x) => {
    const gr = x.createRadialGradient(128, 128, 10, 128, 128, 128);
    gr.addColorStop(0, 'rgba(40,44,60,0.26)'); gr.addColorStop(0.55, 'rgba(40,44,60,0.10)'); gr.addColorStop(1, 'rgba(40,44,60,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  });
  const p = flatPlane(w, d, t, 0); p.position.y = 0.006; return p;
}
function person(shirt, hair) {
  const g = new THREE.Group();
  const pants = std(0x2f3655), skin = std(0xf1c9a0), top = std(shirt);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.62, 0.24, 3, 0.07), pants); leg.position.set(s * 0.13, 0.31, 0); g.add(leg);
    const arm = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.56, 0.2, 3, 0.07), top); arm.position.set(s * 0.4, 0.92, 0); g.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), skin); hand.position.set(s * 0.4, 0.6, 0); g.add(hand);
  }
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.64, 0.7, 0.36, 4, 0.12), top); body.position.y = 0.95; g.add(body);
  const bo = boxOutline(0.64, 0.7, 0.36, 0.12, 0.022); bo.position.y = 0.6; g.add(bo);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 28, 20), skin); head.position.y = 1.58; g.add(head);
  const hairM = new THREE.Mesh(new THREE.SphereGeometry(0.285, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), std(hair));
  hairM.position.y = 1.6; hairM.rotation.x = -0.35; g.add(hairM);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), OUTLINE); e.position.set(s * 0.09, 1.58, 0.25); g.add(e); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.018, 8, 40), OUTLINE); ring.position.y = 1.58; g.add(ring);
  g.rotation.y = AZ; g.scale.setScalar(1.25);
  return g;
}
function dashedRing(R, color = 0x5b8def, n = 40) {
  const geos = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, len = (2 * Math.PI * R / n) * 0.55;
    const b = new THREE.BoxGeometry(len, 0.02, 0.07);
    b.applyMatrix4(new THREE.Matrix4().makeRotationY(-a - Math.PI / 2));
    b.translate(Math.cos(a) * R, 0.012, Math.sin(a) * R); geos.push(b);
  }
  return new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial({ color }));
}

const COL = { blue: 0xa9cdf7, orange: 0xffc898, lav: 0xcdbdf6, mint: 0xb5ecd3, peach: 0xffcfb8, green: 0xb7e58f, white: 0xf7f7f9 };

export const FLOWS = [
  { id: 'index', label: 'Indexing', color: 0x4f8ff0, pts: ['source', 'loader', 'splitter', 'embed', 'db'], phase: 'index' },
  { id: 'query', label: 'Question', color: 0x9b6cf0, pts: ['user', 'retriever', 'embed'], phase: 'query' },
  { id: 'search', label: 'Question', color: 0x9b6cf0, pts: ['retriever', 'db'], phase: 'query' },
  { id: 'question', label: 'Question', color: 0x9b6cf0, pts: ['user', 'template'], phase: 'query', dashed: true },
  { id: 'context', label: 'Retrieved chunks', color: 0x22b58f, pts: ['retriever', 'template'], phase: 'query' },
  { id: 'answer', label: 'Answer', color: 0xf08a3c, pts: ['template', 'llm', 'answer'], phase: 'query' },
];

// The three stage platforms, in design coordinates: [u0, u1, v0, v1], tint, ground title.
export const PADS = [
  { id: 'index', phase: 'index', box: [-12.4, -1.2, -8.5, -3.9], fill: '#eef5ff', edge: '#c7dcf6', title: 'Indexing stage', sub: 'before questions are asked' },
  { id: 'both', phase: 'both', box: [-0.9, 9.4, -3.1, 1.9], fill: '#f4f1ff', edge: '#d6ccf7', title: 'Shared', sub: 'used by both stages' },
  { id: 'query', phase: 'query', box: [-12.4, 16.6, 2.3, 8.7], fill: '#f8f6ff', edge: '#e2dafb', title: 'Query-answering stage', sub: 'for every question' },
];

function pad(p) {
  const [u0, u1, v0, v1] = p.box, w = u1 - u0, d = v1 - v0, k = 64;
  const t = canvasTex(Math.round(w * k), Math.round(d * k), (x, W, H) => {
    x.fillStyle = p.fill; x.strokeStyle = p.edge; x.lineWidth = 6; rr(x, 3, 3, W - 6, H - 6, 46); x.fill(); x.stroke();
  });
  const m = flatPlane(w, d, t, AZ); m.position.copy(W2((u0 + u1) / 2, (v0 + v1) / 2)); m.position.y = 0.002;
  m.renderOrder = -1;
  const corners = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => W2(u, v));
  return { ...p, mesh: m, mat: m.material, corners };
}

export function buildScene(INFO) {
  const root = new THREE.Group();
  const comps = {};
  const pads = PADS.map((p) => { const q = pad(p); root.add(q.mesh); return q; });
  function place(id, pos, obj, opts = {}) {
    const g = new THREE.Group(); g.position.copy(W2(pos[0], pos[1]));
    const lift = new THREE.Group(); lift.add(obj); obj.position.y += FLOAT; g.add(lift);
    const foot = opts.foot || 2;
    g.add(shadowPlane(foot * 1.25, foot * 1.25));
    if (opts.ring) g.add(dashedRing(opts.ring));
    root.add(g);
    // give every component its own materials, so it can be dimmed or highlighted on its own
    const cache = new Map(), mats = [];
    g.traverse((m) => {
      if (!m.material) return;
      if (!cache.has(m.material)) { const c = m.material.clone(); cache.set(m.material, c); mats.push(c); }
      m.material = cache.get(m.material);
    });
    const pick = []; obj.traverse((m) => { if (m.isMesh) { m.userData.comp = id; pick.push(m); } });
    comps[id] = { id, group: g, lift, model: obj, mats, pick, pos: g.position.clone(), ...INFO[id] };
    return g;
  }

  // ---- indexing stage (back row)
  const Z_BACK = -6.2;
  { const w = 1.6, h = 0.24, d = 2.0, g = block(w, h, d, COL.white, 0.08);
    const t = canvasTex(512, 640, (x) => {
      x.strokeStyle = '#b9bdc8'; x.lineWidth = 18;
      for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(80, 170 + i * 56); x.lineTo(i % 3 === 2 ? 300 : 432, 170 + i * 56); x.stroke(); }
      x.fillStyle = INK; x.font = `700 54px ${FONT}`; x.fillText('Recipes', 80, 110);
    });
    const top = flatPlane(w * 0.92, d * 0.92, t, 0); top.position.y = h + 0.008; g.add(top);
    const tab = block(0.62, 0.1, 0.42, 0xe5484d, 0.04); tab.position.set(w / 2 - 0.36, h, -d / 2 + 0.26); g.add(tab);
    const tt = canvasTex(256, 160, (x) => { x.fillStyle = '#fff'; x.font = `800 92px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('PDF', 128, 84); });
    const tp = flatPlane(0.56, 0.35, tt, 0); tp.position.set(w / 2 - 0.36, h + 0.11, -d / 2 + 0.26); g.add(tp);
    place('source', [-10.2, Z_BACK], g, { foot: 2 }); }
  { const s = 1.8, g = block(s, s, s, COL.blue); addBadge(g, 'loader', COL.blue, 1.45, s); place('loader', [-6.6, Z_BACK], g, { foot: 1.8 }); }
  { const g = new THREE.Group();
    const s = 1.8, b = block(s, s, s, COL.orange); addBadge(b, 'scissors', COL.orange, 1.45, s); g.add(b);
    place('splitter', [-3.0, Z_BACK], g, { foot: 1.8 }); }

  // ---- shared (middle)
  { const s = 1.8, g = block(s, s, s, COL.lav); addBadge(g, 'neural', COL.lav, 1.45, s); place('embed', [1.4, -0.6], g, { foot: 1.8, ring: 1.75 }); }
  { const g = new THREE.Group();
    const R = 1.35, H = 0.62, gap = 0.06, cols = [0x6fcfba, 0x82d9c6, 0x97e3d2];
    for (let i = 0; i < 3; i++) {
      const y = i * (H + gap);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 64), std(cols[i])); c.position.y = y + H / 2; g.add(c);
      for (const yy of [y, y + H]) { const t = new THREE.Mesh(new THREE.TorusGeometry(R, 0.032, 8, 80), OUTLINE); t.rotation.x = Math.PI / 2; t.position.y = yy; g.add(t); }
      const seam = new THREE.Mesh(tubeGeo(new THREE.Vector3(0, y, R), new THREE.Vector3(0, y + H, R), 0.022), OUTLINE); seam.rotation.y = AZ; g.add(seam);
    }
    addBadge(g, 'vectors', 0x86dcc9, 1.75, 3 * H + 2 * gap);
    place('db', [6.6, -0.6], g, { foot: 2.7, ring: 2.2 }); }

  // ---- query-answering stage (front row)
  place('user', [-10.2, 6.4], person(0xe8c48c, 0x24180f), { foot: 1.4 });
  { const s = 1.9, h = 0.7, g = block(s, h, s, COL.mint); addBadge(g, 'search', COL.mint, 1.45, h); place('retriever', [1.4, 4.2], g, { foot: 1.9 }); }
  { const s = 1.7, g = block(s, s, s, COL.peach); addBadge(g, 'braces', COL.peach, 1.35, s); place('template', [7.4, 6.4], g, { foot: 1.7 }); }
  { const s = 2.5, g = block(s, s, s, COL.green, 0.16); addBadge(g, 'sparkle', COL.green, 2.0, s); place('llm', [11.0, 6.4], g, { foot: 2.5 }); }
  { const s = 1.8, h = 1.1, g = block(s, h, s, 0xd5f5e6); addBadge(g, 'chat', 0x8fd9bc, 1.45, h); place('answer', [14.6, 6.4], g, { foot: 1.8 }); }

  // world-space boxes of each model, measured at rest
  root.updateMatrixWorld(true);
  for (const c of Object.values(comps)) c.box = new THREE.Box3().setFromObject(c.model);
  const extra = pads.map((q) => new THREE.Box3().setFromObject(q.mesh));

  // connections and flows
  const flows = [];
  for (const f of FLOWS) {
    const pts = f.pts.map((id) => comps[id].pos.clone().setY(0));
    const geos = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = a.distanceTo(b), dir = b.clone().sub(a).normalize();
      const segs = f.dashed ? [] : [[0, len]];
      if (f.dashed) for (let s = 0; s < len; s += 0.45) segs.push([s, Math.min(s + 0.25, len)]);
      for (const [s0, s1] of segs) {
        const g = new THREE.BoxGeometry(s1 - s0, 0.012, 0.055);
        g.applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.atan2(dir.z, dir.x)));
        const mid = a.clone().addScaledVector(dir, (s0 + s1) / 2); g.translate(mid.x, 0.012, mid.z); geos.push(g);
      }
    }
    const lineMat = new THREE.MeshBasicMaterial({ color: f.dashed ? 0xb49cf2 : 0xc3c8d3 });
    const line = new THREE.Mesh(mergeGeometries(geos), lineMat); root.add(line);
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const L = cum[cum.length - 1];
    const dotMat = new THREE.MeshStandardMaterial({ color: f.color, emissive: f.color, emissiveIntensity: 0.9, roughness: 0.4 });
    const n = Math.max(2, Math.round(L / 3.2));
    const dots = [];
    for (let i = 0; i < n; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 12), dotMat); root.add(d); dots.push(d); }
    const at = (u, out) => {
      const d = u * L; let i = 1; while (i < cum.length - 1 && cum[i] < d) i++;
      const k = (d - cum[i - 1]) / (cum[i] - cum[i - 1]); return out.copy(pts[i - 1]).lerp(pts[i], k).setY(0.16);
    };
    flows.push({ ...f, line, lineMat, dotMat, dots, L, at });
  }
  return { root, comps, flows, extra, pads, center: W2(2.1, 0) };
}
