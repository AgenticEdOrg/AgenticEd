import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { TOKENS, C, N_BLOCKS } from './data.js';

const LANE = 0.72, NT = TOKENS.length;
export const laneZ = (i) => (i - (NT - 1) / 2) * LANE;
const WIDTH = NT * LANE + 0.5, GAP = 9.6, STEP = 0.98, HB = 2.2;
const X = { tokens: -10.7, emb: -8.4, pos: -7.1, b0: -5.39, fnorm: 6.6, out: 7.8, scores: 10.5 };
const DX = { ln1: -3.75, att: -2.35, add1: -0.95, ln2: 0.5, ffn: 2.15, add2: 3.85 };
export const RES_Y = 2.75;
const lerp = THREE.MathUtils.lerp, clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.04, envMapIntensity: 0.55, ...o });
const rbox = (w, h, d, r = 0.12) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

// Seeded shades: the 768 numbers of a vector are shown as 8 cells whose shade is illustrative.
function shades(seed) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: NT * 8 }, () => 0.1 + 0.9 * r());
}

function tokenTexture(t) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 144;
  const x = c.getContext('2d'); x.fillStyle = t.c; x.fillRect(0, 0, 512, 144);
  x.fillStyle = 'rgba(11,16,32,.30)'; x.fillRect(0, 0, 512, 144);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '700 92px Outfit, Inter, sans-serif'; x.fillText(t.text, 256, 76);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx;
}

export class TransformerScene {
  constructor(renderer) {
    const S = this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(renderer); S.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    S.add(new THREE.HemisphereLight(0xffffff, 0xd9dcf0, 0.9));
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(-7, 15, 9); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 10, bottom: -10, near: 1, far: 45 }); S.add(sun);
    const fill = new THREE.DirectionalLight(0xc4b5fd, 0.5); fill.position.set(9, 5, -8); S.add(fill);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 50), new THREE.ShadowMaterial({ color: 0x2a2560, opacity: 0.17 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -HB / 2 - 0.12; floor.receiveShadow = true; S.add(floor);

    this.parts = {};       // id -> { group, meshes, top (local anchor height), mats }
    this.open = 0; this.k = 0; this.target = NT - 1; this.t = 0;
    this.buildEnds(); this.buildBlocks(); this.buildDetail(); this.buildLanes(); this.buildSheet();
    this.setTarget(NT - 1); this.layout(0, 0);
  }

  part(id, meshes, top, extra = {}) {
    const group = new THREE.Group(); meshes.forEach((m) => { group.add(m); m.traverse((n) => { if (n.isMesh) n.userData.part = id; }); });
    this.scene.add(group);
    return (this.parts[id] = { id, group, top, glow: [], ...extra });
  }
  mesh(geo, mat, x = 0, y = 0, z = 0, cast = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = cast; return m; }

  buildEnds() {
    // tokens: one tile per lane, each its own part so that a token can be selected
    this.tiles = TOKENS.map((t, i) => {
      const side = std(new THREE.Color(t.c).multiplyScalar(0.72)), top = std('#ffffff', { map: tokenTexture(t), roughness: 0.5 });
      const m = this.mesh(new THREE.BoxGeometry(2.05, 0.26, LANE * 0.84), [side, side, top, side, side, side], 0, 0, laneZ(i));
      const p = this.part('t' + i, [m], 0.2, { mats: [side, top] }); p.z = laneZ(i); return p;
    });
    // embedding tables: a slab scored into rows
    const table = (id, col, h) => {
      const mat = std(col); const ms = [this.mesh(rbox(0.5, h, WIDTH, 0.13), mat)];
      const line = std('#ffffff', { transparent: true, opacity: 0.5 });
      for (let k = 1; k < 9; k++) ms.push(this.mesh(new THREE.BoxGeometry(0.515, 0.022, WIDTH - 0.3), line, 0, -h / 2 + (h * k) / 9, 0, false));
      this.part(id, ms, h / 2, { mats: [mat] });
    };
    table('emb', C.emb, HB + 0.5); table('pos', C.pos, HB - 0.35);
    const nm = std(C.norm); this.part('fnorm', [this.mesh(rbox(0.26, HB - 0.5, WIDTH, 0.1), nm)], (HB - 0.5) / 2, { mats: [nm] });
    // output projection: a wedge that widens, 768 to 50,257
    const om = std(C.out), sh = new THREE.Shape(); const a = 0.5, b = 1.1, L = 0.6;
    sh.moveTo(-L, -a); sh.lineTo(L, -b); sh.lineTo(L, b); sh.lineTo(-L, a); sh.closePath();
    const wg = new THREE.ExtrudeGeometry(sh, { depth: WIDTH - 0.16, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.08, bevelSegments: 3 }); wg.translate(0, 0, -(WIDTH - 0.16) / 2);
    this.part('out', [this.mesh(wg, om)], b, { mats: [om] });
    // scores: 16 bars per lane, heights illustrative
    const ms = [], nb = 16; this.bars = []; const sm = [];
    for (let i = 0; i < NT; i++) {
      const last = i === NT - 1, mat = std(last ? C.out : '#F4A3B4'); sm.push(mat); const s = shades(91 + i * 7);
      for (let j = 0; j < nb; j++) {
        const h = j === 5 ? 1.9 : 0.12 + 0.75 * s[j] * s[j + 9];
        const m = this.mesh(new THREE.BoxGeometry(0.13, 1, LANE * 0.42), mat, -1.35 + j * 0.18, 0, laneZ(i)); m.userData.h = h; this.bars.push(m); ms.push(m);
      }
    }
    this.part('scores', ms, 0.35, { mats: sm });
  }

  buildBlocks() {
    this.blocks = [];
    for (let b = 0; b < N_BLOCKS; b++) {
      const am = std(C.att), fm = std(C.ffn);
      const p = this.part('b' + b, [this.mesh(rbox(0.26, HB, WIDTH, 0.1), am, -0.135), this.mesh(rbox(0.26, HB, WIDTH, 0.1), fm, 0.135)], HB / 2, { mats: [am, fm] });
      this.blocks.push(p);
    }
  }

  buildDetail() {
    const D = this.detail = new THREE.Group(); this.scene.add(D);
    const add = (id, ms, top, o) => { const p = this.part(id, ms, top, o); D.add(p.group); return p; };
    const m1 = std(C.norm), m2 = std(C.norm);
    add('ln1', [this.mesh(rbox(0.26, HB - 0.5, WIDTH, 0.1), m1)], (HB - 0.5) / 2, { mats: [m1] });
    add('ln2', [this.mesh(rbox(0.26, HB - 0.5, WIDTH, 0.1), m2)], (HB - 0.5) / 2, { mats: [m2] });
    const am = std(C.att); this.attBox = this.mesh(rbox(1, HB, WIDTH, 0.14), am);
    add('att', [this.attBox], HB / 2, { mats: [am] });
    // feed-forward: one expanding and contracting unit per lane, inside a clear case
    const fm = std(C.ffn), band = std('#B45309'), ms = []; this.cones = [];
    // The side view is drawn to scale: the ends and the middle have heights 1 : 4, as 768 : 3,072.
    const ex = (pts) => { const h = new THREE.Shape(); pts.forEach(([a, b], n) => (n ? h.lineTo(a, b) : h.moveTo(a, b))); h.closePath(); const g = new THREE.ExtrudeGeometry(h, { depth: LANE * 0.36, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 2 }); g.translate(0, 0, -LANE * 0.18); return g; };
    const e0 = 0.24, e1 = 0.96, c1 = ex([[-0.95, -e0], [-0.1, -e1], [-0.1, e1], [-0.95, e0]]), c2 = ex([[0.1, -e1], [0.95, -e0], [0.95, e0], [0.1, e1]]), c3 = ex([[-0.07, -e1], [0.07, -e1], [0.07, e1], [-0.07, e1]]);
    for (let i = 0; i < NT; i++) { const z = laneZ(i); const g = [this.mesh(c1, fm, 0, 0, z), this.mesh(c2, fm, 0, 0, z), this.mesh(c3, band, 0, 0, z)]; ms.push(...g); this.cones.push(...g); }
    this.ffSolid = this.mesh(rbox(0.26, HB, WIDTH, 0.1), std(C.ffn, { transparent: true }));
    this.ffCase = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.15, 2.1, WIDTH)), new THREE.LineBasicMaterial({ color: '#B45309', transparent: true, opacity: 0.55 }));
    this.ffGlass = this.mesh(new THREE.BoxGeometry(2.15, 2.1, WIDTH), new THREE.MeshStandardMaterial({ color: '#FDE68A', transparent: true, opacity: 0.1, depthWrite: false, roughness: 0.3 }), 0, 0, 0, false);
    add('ffn', [...ms, this.ffSolid, this.ffGlass, this.ffCase], 1.05, { mats: [fm, band] });
    // additions: a ring with a plus on every lane
    for (const id of ['add1', 'add2']) {
      const mat = std('#0F766E'), g = []; const tor = new THREE.TorusGeometry(0.24, 0.05, 12, 32); tor.rotateY(Math.PI / 2);
      for (let i = 0; i < NT; i++) { const z = laneZ(i); g.push(this.mesh(tor, mat, 0, 0, z), this.mesh(new THREE.BoxGeometry(0.07, 0.4, 0.07), mat, 0, 0, z), this.mesh(new THREE.BoxGeometry(0.07, 0.07, 0.4), mat, 0, 0, z)); }
      add(id, g, 0.3, { mats: [mat] });
    }
    // residual connections: one tube per lane over each component
    this.resMats = TOKENS.map(() => std(C.res, { transparent: true })); const rm = [], r = 0.55; this.resCurves = [];
    for (const [a, b] of [[DX.ln1 - 0.75, DX.add1], [DX.ln2 - 0.75, DX.add2]]) for (let i = 0; i < NT; i++) {
      const z = laneZ(i), P = (x, y) => new THREE.Vector3(x, y, z), cv = new THREE.CurvePath();
      cv.add(new THREE.LineCurve3(P(a, 0.02), P(a, RES_Y - r))); cv.add(new THREE.QuadraticBezierCurve3(P(a, RES_Y - r), P(a, RES_Y), P(a + r, RES_Y)));
      cv.add(new THREE.LineCurve3(P(a + r, RES_Y), P(b - r, RES_Y))); cv.add(new THREE.QuadraticBezierCurve3(P(b - r, RES_Y), P(b, RES_Y), P(b, RES_Y - r)));
      cv.add(new THREE.LineCurve3(P(b, RES_Y - r), P(b, 0.27)));
      rm.push(this.mesh(new THREE.TubeGeometry(cv, 72, 0.045, 8), this.resMats[i])); this.resCurves.push(cv);
    }
    const rp = add('res', rm, RES_Y, { mats: this.resMats }); rp.dx = (DX.ln1 - 0.75 + DX.add1) / 2;
    this.drops = this.resCurves.map(() => { const m = this.mesh(new THREE.SphereGeometry(0.1, 16, 12), std('#5EEAD4', { emissive: '#0D9488', emissiveIntensity: 0.5 }), 0, 0, 0, false); D.add(m); return m; });
    this.arcs = new THREE.Group(); D.add(this.arcs);
    // outline of the opened block
    this.frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineDashedMaterial({ color: C.att, transparent: true, opacity: 0.5, dashSize: 0.02, gapSize: 0.012 })); D.add(this.frame); this.frame.computeLineDistances();
  }

  buildLanes() {
    const g = new THREE.CylinderGeometry(0.03, 0.03, 1, 10); g.rotateZ(Math.PI / 2);
    this.lanes = TOKENS.map((t, i) => { const m = this.mesh(g, std(t.c, { transparent: true }), 0, 0, laneZ(i), false); this.scene.add(m); return m; });
  }

  buildSheet() {
    // the data itself: 8 vectors side by side, moving through the model together
    this.shade = Array.from({ length: N_BLOCKS + 3 }, (_, k) => shades(17 + k * 131));
    this.sheet = new THREE.InstancedMesh(rbox(0.15, 0.22, LANE * 0.7, 0.05), std('#ffffff', { roughness: 0.45 }), NT * 8);
    this.sheet.frustumCulled = false; this.sheet.castShadow = false; this.scene.add(this.sheet);
    this.cols = TOKENS.map((t) => new THREE.Color(t.c)); this.tmp = new THREE.Object3D(); this.col = new THREE.Color();
  }

  fadeRes() { this.resMats.forEach((m, i) => { const on = i === this.target || this.hi === 'res'; m.opacity = (this.resF || 0) * (on ? 1 : 0.26); m.depthWrite = on; }); }

  setTarget(i) {
    this.target = i; this.fadeRes();
    for (const m of [...this.arcs.children]) { this.arcs.remove(m); m.geometry.dispose(); }
    const y = HB / 2 + 0.03, zi = laneZ(i);
    for (let j = 0; j <= i; j++) {
      const zj = laneZ(j), mat = std(TOKENS[j].c, { transparent: true, emissive: TOKENS[j].c, emissiveIntensity: 0.25 });
      if (j === i) { const m = this.mesh(new THREE.SphereGeometry(0.15, 20, 14), mat, 0, y + 0.06, zi, false); m.userData.part = 'att'; this.arcs.add(m); continue; }
      const h = 0.28 + 0.12 * (i - j), cv = new THREE.CubicBezierCurve3(new THREE.Vector3(0, y, zj), new THREE.Vector3(0, y + h * 1.33, zj), new THREE.Vector3(0, y + h * 1.33, zi), new THREE.Vector3(0, y + 0.08, zi));
      const m = this.mesh(new THREE.TubeGeometry(cv, 40, 0.042, 8), mat, 0, 0, 0, false); m.userData.part = 'att'; this.arcs.add(m);
      const d = this.mesh(new THREE.SphereGeometry(0.085, 14, 10), mat, 0, y, zj, false); this.arcs.add(d);
    }
  }

  // Positions everything for "block k is open by the fraction o" (0 = whole model, 1 = block fully open).
  layout(o, k) {
    this.open = o; this.k = k; const e = smooth(o), half = (GAP * e) / 2;
    const px = this.px = {};
    for (const id of ['emb', 'pos']) px[id] = X[id] - half; px.tokens = X.tokens - half;
    for (const id of ['fnorm', 'out', 'scores']) px[id] = X[id] + half;
    for (let b = 0; b < N_BLOCKS; b++) px['b' + b] = X.b0 + b * STEP + (b < k ? -half : b > k ? half : 0);
    for (const id of ['emb', 'pos', 'fnorm', 'out', 'scores']) this.parts[id].group.position.x = px[id];
    this.tiles.forEach((p) => { p.group.position.x = px.tokens; });
    this.blocks.forEach((p, b) => { p.group.position.x = px['b' + b]; p.group.visible = !(b === k && e > 0.001); });
    const D = this.detail, cx = px['b' + k]; D.visible = e > 0.001; D.position.x = cx;
    for (const id of ['ln1', 'ln2', 'add1', 'add2']) { const g = this.parts[id].group; g.position.x = lerp(0, DX[id], e); g.scale.setScalar(Math.max(0.001, smooth(e * 1.6 - 0.5))); px[id] = cx + g.position.x; }
    this.parts.att.group.position.x = lerp(-0.135, DX.att, e); this.attBox.scale.x = lerp(0.26, 1, e); this.arcs.position.x = this.parts.att.group.position.x;
    this.parts.ffn.group.position.x = lerp(0.135, DX.ffn, e); px.att = cx + this.parts.att.group.position.x; px.ffn = cx + this.parts.ffn.group.position.x;
    const q = smooth(e * 1.7 - 0.6); this.ffSolid.material.opacity = 1 - q; this.ffSolid.visible = q < 0.99; this.ffSolid.scale.x = lerp(1, 5, q);
    this.cones.forEach((c) => c.scale.setScalar(Math.max(0.001, q))); this.ffCase.scale.setScalar(Math.max(0.001, q)); this.ffGlass.scale.setScalar(Math.max(0.001, q));
    const f = smooth(e * 2 - 1); this.resF = f; this.fadeRes(); this.parts.res.group.visible = f > 0.01; px.res = cx + this.parts.res.dx;
    this.arcs.visible = f > 0.01; this.arcs.children.forEach((m) => { m.material.opacity = f; });
    this.frame.scale.set(lerp(0.7, GAP + 0.1, e), lerp(HB, RES_Y + HB / 2 + 0.45, e), WIDTH + 0.35); this.frame.position.y = lerp(0, (RES_Y - HB / 2) / 2 + 0.05, e); this.frame.material.opacity = 0.45 * e;
    const a = px.tokens + 1.0, b = px.scores - 1.5; this.lanes.forEach((m) => { m.scale.x = b - a; m.position.x = (a + b) / 2; });
    // while a block is open, everything outside it fades back
    const fade = 0.8 * e, outer = [...this.blocks, ...this.tiles, ...['emb', 'pos', 'fnorm', 'out', 'scores'].map((id) => this.parts[id])];
    outer.forEach((p) => p.mats.forEach((m) => { m.userData.c = m.userData.c || m.color.clone(); m.color.copy(m.userData.c).lerp(PALE, fade); }));
    this.shadowDirty = true;
  }

  anchor(id, v) {
    if (id === 'tokens') return v.set(this.px.tokens, 0.15, 0);
    const p = this.parts[id]; if (!p) return null;
    const top = id === 'att' ? HB / 2 + (this.open > 0.5 ? 0.3 + 0.13 * this.target : 0) : p.top;
    if (id[0] === 't' && id.length === 2) return v.set(this.px.tokens, 0.15, p.z);
    return v.set(this.px[id], top, id === 'res' ? laneZ(0) : 0);
  }
  // The point of a part to which its label is tied: 'back' = far top edge, 'front' = near bottom edge, 'side' = near top edge (used on phones).
  edge(id, side, v) {
    this.anchor(id, v); const w = WIDTH / 2; if (id === 'res') return v.set(this.px.res, RES_Y, side === 'back' ? -w + 0.3 : w - 0.3);
    if (/^t\d$/.test(id)) return v;
    if (side === 'side') { v.y = this.parts[id].top; v.z = w - 0.05; return v; }
    if (side === 'back') { v.y = this.parts[id].top; v.z = -w + 0.05; } else { v.y = id.startsWith('add') ? -0.3 : -this.parts[id].top; v.z = w - 0.05; }
    return v;
  }
  corners(view) {
    const out = [], w = WIDTH / 2, add = (x0, x1, y0, y1) => { for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [-w, w]) out.push(new THREE.Vector3(x, y, z)); };
    if (view === 'model') { add(X.tokens - 1.05, X.tokens + 1, -0.2, 0.2); add(X.emb - 0.3, X.out + 0.6, -HB / 2, HB / 2 + 0.25); add(X.scores - 1.4, X.scores + 1.5, 0, 1.6); }
    else { const cx = X.b0 + this.kOpen * STEP; add(cx - GAP / 2 - 0.1, cx + GAP / 2 + 0.1, -HB / 2, RES_Y + 0.1); }
    return out;
  }

  // Moves the data. u runs from 0 to 1 over one pass.
  flow(u, selected) {
    const o = this.open, inBlock = o > 0.5, cx = this.px['b' + this.k];
    let x, stage, vis = 1;
    if (inBlock) {
      x = lerp(cx - GAP / 2 - 0.6, cx + GAP / 2 + 0.6, u); vis = smooth(Math.min(u, 1 - u) * 14);
      stage = 1 + this.k + (x > this.px.add1 ? 0.5 : 0) + (x > this.px.add2 ? 0.5 : 0);
      const dx = x - cx; this.drops.forEach((d, n) => {
        const second = n >= NT, a = (second ? DX.ln2 : DX.ln1) - 0.75, b = second ? DX.add2 : DX.add1, t = (dx - a) / (b - a);
        d.visible = t > 0 && t < 1 && o > 0.98; if (d.visible) d.position.copy(this.resCurves[n].getPointAt(clamp01(t)));
      });
    } else {
      this.drops.forEach((d) => { d.visible = false; });
      x = lerp(this.px.emb, this.px.out, clamp01(u * 1.18)); vis = u * 1.18 > 1 ? smooth(1 - (u * 1.18 - 1) * 9) : smooth(u * 22); stage = x > this.px.pos ? 1 : 0;
      for (let b = 0; b < N_BLOCKS; b++) if (x > this.px['b' + b]) stage = b + 2;
    }
    const s0 = this.shade[Math.floor(stage)], s1 = this.shade[Math.min(this.shade.length - 1, Math.ceil(stage))], fr = stage % 1 ? 1 : 0, T = this.tmp;
    for (let i = 0; i < NT; i++) for (let j = 0; j < 8; j++) {
      const n = i * 8 + j; T.position.set(x, lerp(-0.95 + j * 0.35, -0.84 + j * 0.24, o), laneZ(i)); { const q = Math.max(0.001, vis); T.scale.set(q, q * lerp(1.4, 1, o), q); } T.updateMatrix(); this.sheet.setMatrixAt(n, T.matrix);
      const v = fr ? s1[(n * 5 + 3) % s1.length] : s0[n]; this.col.copy(this.cols[i]).lerp(WHITE, 0.82 * (1 - v)); if (selected != null && selected !== i) this.col.lerp(WHITE, 0.7); this.sheet.setColorAt(n, this.col);
    }
    if (!inBlock) this.blocks.forEach((p, b) => { const w = Math.exp(-(((x - this.px['b' + b]) / 0.62) ** 2)) * vis; if (this.hi !== 'b' + b) p.mats.forEach((m) => { m.emissive.copy(m.color); m.emissiveIntensity = 0.6 * w; }); });
    this.sheet.instanceMatrix.needsUpdate = true; this.sheet.instanceColor.needsUpdate = true;
    const g = inBlock ? 1 : 0.3 + 0.7 * smooth((u - 0.84) * 9) + (u < 0.12 ? 0.7 * smooth((0.12 - u) * 12) : 0);
    this.bars.forEach((m) => { const h = Math.max(0.02, m.userData.h * Math.min(1, g)); m.scale.y = h; m.position.y = h / 2 - 0.02; });
  }

  highlight(id, tok) {
    this.hi = id; this.fadeRes();
    for (const k in this.parts) { const p = this.parts[k]; const on = k === id || (id === 'tokens' && /^t\d$/.test(k)); (p.mats || []).forEach((m, n) => { m.emissive.set(on ? (k[0] === 't' ? TOKENS[+k[1]].c : m.color) : 0x000000); m.emissiveIntensity = on ? 0.32 : 0; }); }
    this.lanes.forEach((m, i) => { m.material.opacity = tok == null || tok === i ? 1 : 0.18; m.scale.y = m.scale.z = tok === i ? 1.9 : 1; });
  }
}
const WHITE = new THREE.Color('#ffffff'), PALE = new THREE.Color('#E6E4F3');
