// Builds the Lesson 3 scene: loading and preparing documents, 13 parts on three platforms, connections and flows. No DOM, no camera.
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
  tag(x) {
    x.beginPath(); x.moveTo(150, 170); x.lineTo(270, 130); x.lineTo(392, 252); x.lineTo(272, 372); x.lineTo(150, 250); x.closePath(); x.stroke();
    x.beginPath(); x.arc(214, 198, 24, 0, 7); x.stroke();
    x.save(); x.strokeStyle = '#9b7be8'; x.lineWidth = 18; x.beginPath(); x.moveTo(250, 270); x.lineTo(310, 270); x.moveTo(270, 306); x.lineTo(300, 306); x.stroke(); x.restore();
  },
  trash(x) {
    x.beginPath(); x.moveTo(150, 170); x.lineTo(362, 170); x.stroke();
    x.beginPath(); x.moveTo(220, 170); x.lineTo(228, 132); x.lineTo(284, 132); x.lineTo(292, 170); x.stroke();
    x.beginPath(); x.moveTo(172, 170); x.lineTo(190, 386); x.lineTo(322, 386); x.lineTo(340, 170); x.stroke();
    for (const a of [222, 256, 290]) { x.beginPath(); x.moveTo(a, 220); x.lineTo(a, 340); x.stroke(); }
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
  { id: 'pdf', label: 'PDF', color: 0xe5484d, pts: ['pdf', 'pdfLoader', 'inspect'], phase: 'pdf' },
  { id: 'web', label: 'Web page', color: 0x4f8ff0, pts: ['web', 'webLoader', 'inspect'], phase: 'web' },
  { id: 'md', label: 'Markdown', color: 0x9b6cf0, pts: ['md', 'mdLoader', 'inspect'], phase: 'md' },
  { id: 'main', label: 'Prepared text', color: 0x22b58f, pts: ['inspect', 'clean', 'meta', 'docs', 'splitter'], phase: 'both' },
  { id: 'junk', label: 'Leftovers removed', color: 0xf0954a, pts: ['clean', 'junk'], phase: 'both', dashed: true },
];

// The three platforms, in design coordinates: [u0, u1, v0, v1], tint, label.
export const PADS = [
  { id: 'load', phase: 'both', box: [-14.2, -5.6, -6.4, 6.4], fill: '#eef5ff', edge: '#c7dcf6', title: 'Load and extract', sub: 'one loader per format' },
  { id: 'prep', phase: 'both', box: [-4.4, 7.2, -2.6, 7.0], fill: '#f4f1ff', edge: '#d6ccf7', title: 'Prepare', sub: 'inspect, clean, add metadata' },
  { id: 'out', phase: 'both', box: [7.6, 15.6, -2.6, 2.6], fill: '#effaf4', edge: '#bfe8d3', title: 'Ready for Lesson 4', sub: 'clean documents with metadata' },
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

function pageTex(draw) { return canvasTex(512, 640, draw); }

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
  // a flat "file" block with a printed top and a coloured tab
  function fileBlock(topDraw, tabText, tabColor) {
    const w = 1.6, h = 0.24, d = 2.0, g = block(w, h, d, COL.white, 0.08);
    const top = flatPlane(w * 0.92, d * 0.92, pageTex(topDraw), 0); top.position.y = h + 0.008; g.add(top);
    const tab = block(0.72, 0.1, 0.42, tabColor, 0.04); tab.position.set(w / 2 - 0.42, h, -d / 2 + 0.26); g.add(tab);
    const tt = canvasTex(256, 160, (x) => { x.fillStyle = '#fff'; x.font = `800 ${tabText.length > 3 ? 70 : 92}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(tabText, 128, 84); });
    const tp = flatPlane(0.66, 0.35, tt, 0); tp.position.set(w / 2 - 0.42, h + 0.11, -d / 2 + 0.26); g.add(tp);
    return g;
  }
  const lines = (x, y0, n, gap = 56) => { x.strokeStyle = '#b9bdc8'; x.lineWidth = 18; for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(80, y0 + i * gap); x.lineTo(i % 3 === 2 ? 300 : 432, y0 + i * gap); x.stroke(); } };

  // ---- load and extract: three sources, three loaders
  const LANES = [-4.2, 0, 4.2];
  place('pdf', [-12.2, LANES[0]], fileBlock((x) => { lines(x, 170, 7); x.fillStyle = INK; x.font = `700 54px ${FONT}`; x.fillText('Recipes', 80, 110); }, 'PDF', 0xe5484d), { foot: 2 });
  place('web', [-12.2, LANES[1]], fileBlock((x) => {
    x.fillStyle = '#dfe3ec'; x.fillRect(0, 0, 512, 70); x.fillStyle = '#f3b8bc'; rr(x, 40, 96, 432, 60, 12); x.fill();
    x.fillStyle = '#cbebdc'; rr(x, 40, 180, 432, 250, 16); x.fill(); x.fillStyle = '#f3b8bc'; rr(x, 40, 456, 432, 60, 12); x.fill(); rr(x, 40, 540, 432, 60, 12); x.fill();
    x.fillStyle = INK; x.font = `700 48px ${FONT}`; x.fillText('Pancakes', 70, 240);
  }, 'WEB', 0x3f7fe0), { foot: 2 });
  place('md', [-12.2, LANES[2]], fileBlock((x) => {
    x.fillStyle = '#6d28d9'; x.font = `800 60px ${FONT}`; x.fillText('#', 80, 120); x.fillText('##', 80, 250);
    x.fillStyle = INK; x.font = `700 50px ${FONT}`; x.fillText('FAQ', 140, 120); lines(x, 300, 5);
  }, 'MD', 0x7c5cd6), { foot: 2 });
  ['pdfLoader', 'webLoader', 'mdLoader'].forEach((id, i) => {
    const s = 1.3, g = block(s, s, s, COL.blue); addBadge(g, 'loader', COL.blue, 1.05, s); place(id, [-7.8, LANES[i]], g, { foot: 1.3 });
  });

  // ---- prepare
  { const s = 1.8, g = block(s, s, s, COL.lav); addBadge(g, 'search', COL.lav, 1.45, s); place('inspect', [-2.4, 0], g, { foot: 1.8 }); }
  { const s = 1.9, h = 0.7, g = block(s, h, s, COL.orange); addBadge(g, 'funnel', COL.orange, 1.45, h); place('clean', [1.4, 0], g, { foot: 1.9 }); }
  { const s = 1.7, g = block(s, s, s, COL.peach); addBadge(g, 'tag', COL.peach, 1.35, s); place('meta', [5.2, 0], g, { foot: 1.7 }); }
  { const s = 1.4, h = 1.0, g = block(s, h, s, 0xe6e8ee); addBadge(g, 'trash', 0xc9cdd8, 1.1, h); place('junk', [1.4, 4.6], g, { foot: 1.4 }); }

  // ---- output: three clean documents, then the text splitter (Lesson 4)
  { const g = new THREE.Group();
    ['PDF', 'WEB', 'MD'].forEach((t, i) => {
      const w = 1.5, h = 0.14, d = 1.9, tile = block(w, h, d, [0xd9f3e6, 0xd2eefe, 0xe7defd][i], 0.05);
      const tex = pageTex((x) => { lines(x, 200, 6); x.fillStyle = INK; x.font = `800 64px ${FONT}`; x.fillText(t, 80, 120); });
      const tp = flatPlane(w * 0.92, d * 0.92, tex, 0); tp.position.y = h + 0.006; tile.add(tp);
      tile.position.set(i * 0.12, i * 0.22, -i * 0.12); g.add(tile);
    });
    place('docs', [9.6, 0], g, { foot: 2 }); }
  { const s = 1.6, g = block(s, s, s, 0xf1f2f6); addBadge(g, 'scissors', 0xd6d9e2, 1.25, s); place('splitter', [13.4, 0], g, { foot: 1.6 }); }

  root.updateMatrixWorld(true);
  for (const c of Object.values(comps)) c.box = new THREE.Box3().setFromObject(c.model);
  const extra = pads.map((q) => new THREE.Box3().setFromObject(q.mesh));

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
    const lineMat = new THREE.MeshBasicMaterial({ color: f.dashed ? 0xf3c29d : 0xc3c8d3 });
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
  return { root, comps, flows, extra, pads, center: W2(0.6, 0.3) };
}
