import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { TOKENS, HEADS } from './data.js';

// One cell of the table is 1 unit wide. Keys run along x, queries along z, and the height of a bar is its weight.
export const N = TOKENS.length, TOP = 4.6, EDGE = 8.15;
export const px = (j) => j - (N - 1) / 2, pz = (i) => i - (N - 1) / 2;
export const keyColor = (j) => (j === 1 ? '#F59E0B' : j === 7 ? '#0EA5E9' : j === 9 ? '#7C3AED' : '#8B7CF0');
const PALE = new THREE.Color('#ECEAF8'), MASK = new THREE.Color('#D5DAE6'), MASKROW = new THREE.Color('#FDA4AF');
const lerp = THREE.MathUtils.lerp, FLAT = 0.1, MINI = 0.43;
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.03, envMapIntensity: 0.55, ...o });

// A bar with rounded vertical edges, from y = 0 to y = 1, so that scaling its height does not distort it.
function barGeometry(side, r) {
  const a = side / 2, s = new THREE.Shape();
  s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a); s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 4 }); g.rotateX(-Math.PI / 2); return g;
}
function tileTexture(text, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 172; const x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, 512, 172); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '700 104px Outfit, Inter, sans-serif'; x.fillText(text, 256, 92);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const tileColor = (j) => (j === 1 ? '#B45309' : j === 7 ? '#0369A1' : j === 9 ? '#6D28D9' : '#475569');

export class AttentionScene {
  constructor(renderer) {
    const S = this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(renderer); S.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    S.add(new THREE.HemisphereLight(0xffffff, 0xd9dcf0, 0.95));
    const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(-9, 20, 9); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 60 }); S.add(sun);
    const fill = new THREE.DirectionalLight(0xc4b5fd, 0.5); fill.position.set(12, 6, -6); S.add(fill);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ color: 0x2a2560, opacity: 0.15 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.42; floor.receiveShadow = true; S.add(floor);
    this.geo = barGeometry(0.84, 0.13); this.q = 9; this.h = 3; this.hoverCell = null;
    this.buildMain(); this.buildGallery(false); this.setView('one'); this.setHead(3, 1); this.setRow(9);
  }

  plate(size) { const m = new THREE.Mesh(new RoundedBoxGeometry(size, 0.36, size, 4, 0.16), std('#FFFFFF', { roughness: 0.6 })); m.position.y = -0.2; m.receiveShadow = m.castShadow = true; return m; }
  bars() { const m = new THREE.InstancedMesh(this.geo, std('#ffffff'), N * N); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; for (let k = 0; k < N * N; k++) m.setColorAt(k, PALE); return m; }

  buildMain() {
    const g = this.main = new THREE.Group(); this.scene.add(g); g.add(this.plate(N + 0.7));
    this.mesh = this.bars(); this.mesh.userData.kind = 'bar'; g.add(this.mesh);
    this.cur = HEADS.map(() => 0) && new Float32Array(N * N); this.from = new Float32Array(N * N); this.to = new Float32Array(N * N);
    const geo = new RoundedBoxGeometry(2.5, 0.3, 0.84, 4, 0.1); this.qTiles = []; this.kTiles = [];
    TOKENS.forEach((t, i) => {
      const tx = tileTexture(t.trim(), tileColor(i)), mk = (list, kind) => {
        const side = std(tileColor(i)), face = std('#ffffff', { map: tx, roughness: 0.5 }), m = new THREE.Mesh(geo, side), p = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.77), face);
        p.rotation.x = -Math.PI / 2; p.position.y = 0.153; m.add(p); m.castShadow = true; m.userData = { kind, i }; p.userData = { kind, i }; m.mats = [side, face]; list.push(m); g.add(m); return m;
      };
      mk(this.qTiles, 'query').position.set(EDGE, 0, pz(i));
      const k = mk(this.kTiles, 'key'); k.rotation.y = Math.PI / 2; k.position.set(px(i), 0, EDGE);
    });
    this.row = new THREE.Mesh(new RoundedBoxGeometry(N + 0.5, 0.06, 1, 3, 0.03), new THREE.MeshBasicMaterial({ color: '#C4B5FD', transparent: true, opacity: 0.6 })); this.row.position.y = -0.005; g.add(this.row);
    this.arcs = new THREE.Group(); g.add(this.arcs); this.balls = [];
    for (let j = 0; j < N; j++) {
      const tube = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: keyColor(j), transparent: true, opacity: 0.4, depthWrite: false }));
      const ball = [0, 1].map(() => { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), std(keyColor(j), { emissive: keyColor(j), emissiveIntensity: 0.25 })); b.castShadow = false; this.arcs.add(b); return b; });
      this.arcs.add(tube); this.balls.push({ tube, ball, curve: null, w: 0 });
    }
  }

  buildGallery(narrow) {
    if (this.gal) { this.scene.remove(this.gal); this.gal.traverse((n) => { if (n.isInstancedMesh) n.dispose(); }); }
    const g = this.gal = new THREE.Group(), cols = narrow ? 2 : 4, rows = HEADS.length / cols, sx = (N + 0.7) * MINI + 1.3, sz = (N + 0.7) * MINI + (narrow ? 1.9 : 2.2), m4 = new THREE.Matrix4(), c = new THREE.Color();
    this.minis = HEADS.map((h, k) => {
      const u = new THREE.Group(); u.scale.setScalar(MINI); u.position.set((k % cols - (cols - 1) / 2) * sx, 0, (Math.floor(k / cols) - (rows - 1) / 2) * sz);
      const pl = this.plate(N + 0.7), b = this.bars(); pl.userData = b.userData = { kind: 'head', k };
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const on = j <= i, w = on ? h.w[i][j] / 1000 : 0; m4.makeScale(1, on ? Math.max(w * TOP, 0.05) : FLAT, 1).setPosition(px(j), 0, pz(i)); b.setMatrixAt(i * N + j, m4);
        b.setColorAt(i * N + j, on ? c.set(keyColor(j)).lerp(PALE, i === this.q ? 0 : 0.5) : MASK);
      }
      u.add(pl, b); g.add(u); return { u, pl, b };
    });
    g.visible = this.view === 'all'; this.narrowGal = narrow; this.scene.add(g);
  }
  setView(v) { this.view = v; this.main.visible = v === 'one'; this.gal.visible = v === 'all'; this.shadowDirty = true; }

  // Heights change gradually from one head to the next: e goes from 0 to 1.
  setHead(h, e = 0) { this.h = h; this.from.set(this.cur); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) this.to[i * N + j] = j <= i ? HEADS[h].w[i][j] / 1000 : 0; this.morph(e); }
  morph(e) {
    const m4 = this.m4 || (this.m4 = new THREE.Matrix4());
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = i * N + j, w = this.cur[k] = lerp(this.from[k], this.to[k], e); m4.makeScale(1, j <= i ? Math.max(w * TOP, 0.05) : FLAT, 1).setPosition(px(j), 0, pz(i)); this.mesh.setMatrixAt(k, m4); }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.boundingSphere = null; this.shadowDirty = true; if (e >= 1) this.buildArcs();
  }
  setRow(q) { this.q = q; this.row.position.z = pz(q); this.paint(); this.buildArcs(); }
  paint() {
    const c = new THREE.Color(), hv = this.hoverCell;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const sel = i === this.q; if (j > i) c.copy(sel ? MASKROW : MASK); else { c.set(keyColor(j)); if (!sel) c.lerp(PALE, 0.62); }
      if (hv && hv[0] === i && hv[1] === j) c.lerp(new THREE.Color('#0B1020'), 0.25); this.mesh.setColorAt(i * N + j, c);
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.qTiles.forEach((t, i) => t.mats.forEach((m) => { const on = i === this.q; m.color.set(m.map ? (on ? '#ffffff' : '#C9CCDC') : on ? tileColor(i) : '#9AA3B8'); }));
    this.kTiles.forEach((t, j) => t.mats.forEach((m) => { const on = j <= this.q; m.color.set(m.map ? (on ? '#ffffff' : '#A9AEC2') : on ? tileColor(j) : '#9AA3B8'); m.transparent = !on; m.opacity = on ? 1 : 0.45; }));
  }
  buildArcs() {
    const z = pz(this.q);
    this.balls.forEach((b, j) => {
      const w = j <= this.q ? this.cur[this.q * N + j] : 0; b.w = w; const on = w >= 0.02; b.tube.visible = on; b.ball.forEach((m) => (m.visible = on)); b.tube.geometry.dispose(); if (!on) return;
      const a = new THREE.Vector3(px(j), w * TOP + 0.05, z), e = new THREE.Vector3(EDGE - 0.2, 0.2, z), up = Math.max(a.y, 1) + 1.1 + (N - j) * 0.1;
      b.curve = new THREE.CubicBezierCurve3(a, new THREE.Vector3(lerp(a.x, e.x, 0.2), up, z), new THREE.Vector3(lerp(a.x, e.x, 0.85), up, z), e);
      b.tube.geometry = new THREE.TubeGeometry(b.curve, 40, 0.025 + 0.06 * Math.sqrt(w), 8);
    });
  }
  // The volume of a ball is proportional to the weight.
  flow(u) { this.balls.forEach((b, j) => { if (!b.curve || b.w < 0.02) return; b.ball.forEach((m, n) => { const t = (u * 2 + n * 0.5 + j * 0.037) % 1; b.curve.getPoint(t, m.position); m.scale.setScalar(0.46 * Math.cbrt(b.w) * Math.min(1, Math.min(t, 1 - t) * 9)); }); }); }

  corners(view) {
    const out = [], add = (x0, x1, y0, y1, z0, z1) => [x0, x1].forEach((x) => [y0, y1].forEach((y) => [z0, z1].forEach((z) => out.push(new THREE.Vector3(x, y, z)))));
    if (view === 'one') { add(px(0) - 0.6, 6.6, 0, 0, pz(0) - 0.6, 6.6); add(EDGE - 1, EDGE + 1.25, 0, 0.3, pz(0) - 0.5, 6.5); add(px(0) - 0.5, 6.5, 0, 0.3, EDGE - 1, EDGE + 1.25); add(px(0), px(0) + 1, TOP * 0.8, TOP, pz(0), 6); } else this.minis.forEach(({ u }) => { const r = 6.9 * MINI; add(u.position.x - r, u.position.x + r, 0, 1, u.position.z - r, u.position.z + r); });
    return out;
  }
}
