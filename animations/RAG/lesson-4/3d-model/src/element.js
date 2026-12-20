import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildScene, FLOWS } from './scene.js';

const TAG = 'agenticed-rag-chunking-3d';
const SCRIPT_SRC = (document.currentScript && document.currentScript.src) || '';
const TITLE = 'Explore chunking strategies in 3D';
const INTRO = 'The Lesson 4 example: the clean recipe guide is split in four ways. The chunks are drawn to scale, and the best match for the cake question is raised.';

// Order = the order of the "Go to a part" list. prio: lower number = label kept first when space is tight.
const INFO = {
  doc:           { short: 'Clean guide', name: 'Clean recipe guide', sub: 'from Lesson 3', phase: 'both', prio: 2,
    does: 'The recipe guide as Lesson 3 left it: loaded, inspected and cleaned. Four recipes, one colour each on top.',
    gets: 'Lesson 3’s preparation', gives: '954 characters (249 tokens). Embedded whole, it scores only 0.526 for the cake question' },
  fixedSplitter: { short: 'Fixed-size', tiny: 'Fixed (5)', name: 'Fixed-size splitter', sub: 'a cut every 220 characters', phase: 'fixed', prio: 1,
    does: 'Cuts the text every 220 characters, wherever that falls. It needs no knowledge of the document, but it can cut words and sentences.',
    gets: 'The clean guide', gives: '5 chunks: 220, 220, 220, 220 and 74 characters' },
  overlap:       { short: 'Overlap 50', tiny: 'Overlap', name: 'Overlap setting', sub: '50 characters', phase: 'fixed', prio: 5,
    does: 'Makes each fixed-size chunk repeat the last 50 characters of the one before, so text near a cut appears whole in one chunk.',
    gets: 'A setting of the fixed-size splitter', gives: 'With it: 6 chunks instead of 5, and the best match (0.576) holds the whole answer' },
  sentSplitter:  { short: 'Sentence', tiny: 'Sentence (6)', name: 'Sentence-based splitter', sub: 'whole sentences, up to 200', phase: 'sent', prio: 1,
    does: 'Splits the text into sentences, then groups whole sentences until the next would pass 200 characters. No sentence is cut.',
    gets: 'The clean guide', gives: '6 chunks, of 119 to 183 characters' },
  paraSplitter:  { short: 'Paragraph', tiny: 'Paragraph (2)', name: 'Paragraph-based splitter', sub: 'a cut at each blank line', phase: 'para', prio: 1,
    does: 'Cuts wherever the document has a blank line. This guide has only one, where its two pages met.',
    gets: 'The clean guide', gives: '2 chunks of 428 and 524 characters, two recipes each' },
  headSplitter:  { short: 'Heading', tiny: 'Heading (4)', name: 'Heading-based splitter', sub: 'a cut at each heading', phase: 'head', prio: 1,
    does: 'Cuts at each heading, so every chunk is one section. In the guide, a heading is a short line that does not end like a sentence.',
    gets: 'The clean guide', gives: '4 chunks, one per recipe, as in Lessons 1 and 2' },
  fixedChunks:   { short: '5 chunks', name: 'Fixed-size chunks', sub: 'best match 0.467, answer cut', side: 'end', phase: 'fixed', prio: 1.5, wideOnly: true,
    does: 'The raised red tile is the best match for “How long should I bake a chocolate cake?”. It ends “Bake at 180°C f”: the baking time went to the next chunk.',
    gets: 'Fixed-size cuts every 220 characters', gives: 'Best match 0.467, without the answer. With 50 overlap: 0.576, with it' },
  sentChunks:    { short: '6 chunks', name: 'Sentence-based chunks', sub: 'best match 0.520', side: 'end', phase: 'sent', prio: 1.5, wideOnly: true,
    does: 'The raised tile, the last chunk, starts “Pour the batter into the tin. Bake at 180°C for 30–35 minutes…”. The answer is whole, but the chunk never says which recipe it is.',
    gets: 'Whole sentences, up to 200 characters', gives: 'Best match 0.520, with the answer but not the recipe’s name' },
  paraChunks:    { short: '2 chunks', name: 'Paragraph-based chunks', sub: 'best match 0.541', side: 'end', phase: 'para', prio: 1.5, wideOnly: true,
    does: 'The raised tile holds page 2: the pasta recipe and the chocolate cake recipe. The answer is there, along with a recipe the question did not ask about.',
    gets: 'One cut, at the page break', gives: 'Best match 0.541, with the answer and the pasta recipe' },
  headChunks:    { short: '4 chunks', name: 'Heading-based chunks', sub: 'best match 0.767', side: 'end', phase: 'head', prio: 1.5, wideOnly: true,
    does: 'One tile per recipe. The raised tile is the whole chocolate cake recipe: heading, ingredients and method, and nothing else.',
    gets: 'Cuts at the four headings', gives: 'Best match 0.767, the best of all four strategies' },
  embed:         { short: 'Embedding model', name: 'Embedding model', sub: 'reads at most 256 tokens', phase: 'both', prio: 2,
    does: 'Turns each chunk into 384 numbers (all-MiniLM-L6-v2). Every chunk must fit its 256-token limit; the longest here, a paragraph chunk, is 134 tokens.',
    gets: 'The chunks from whichever splitter is used', gives: 'One vector per chunk (Lesson 5)' },
  db:            { short: 'Vector database', name: 'Vector database', sub: 'Lesson 5', phase: 'both', prio: 2,
    does: 'Stores each chunk’s vector with its text and metadata. Changing the splitter means re-indexing every document.',
    gets: 'Vectors, chunk text and metadata', gives: 'Searchable records (Lesson 5)' },
};
const PHASE_NAME = { fixed: 'Fixed-size chunking', sent: 'Sentence-based chunking', para: 'Paragraph-based chunking', head: 'Heading-based chunking', both: 'Used by every strategy' };
const PHASES = [['all', 'All four', 'All'], ['fixed', 'Fixed-size', 'Fixed'], ['sent', 'Sentence', 'Sent.'], ['para', 'Paragraph', 'Para.'], ['head', 'Heading', 'Head.']];
const CALLOUTS = [
  { id: 'headChunks', cls: 'co co-a', line: '#5FC49F', html: 'Best: the whole cake recipe<small>heading-based, 0.767</small>', prio: 3.5, angles: [90, 60, 120, 30, 150, 0, 180] },
  { id: 'doc', cls: 'co co-q', line: '#7FB3E8', html: 'How long should I bake a chocolate cake?<small>the test question</small>', prio: 4.5 },
  { id: 'fixedChunks', cls: 'co co-p', line: '#E7A5A9', html: '<i aria-hidden="true"></i>Answer cut: “180°C f” | “or 30–35”', prio: 9, detail: true },
];

const CSS = `
:host{display:block;margin:28px 0;color:#0B1020;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.6;-webkit-font-smoothing:antialiased;text-align:left}
:host([hidden]){display:none}
*{box-sizing:border-box}
.root{container-type:inline-size}
.card{background:#fff;border:1px solid #E7E8F0;border-radius:22px;padding:24px;box-shadow:0 1px 2px rgba(11,16,32,.04),0 4px 14px -6px rgba(11,16,32,.08)}
.title{font-family:Outfit,Inter,sans-serif;font-size:20px;font-weight:600;line-height:1.25;letter-spacing:-.005em;margin:0 0 4px}
.intro{font-size:14.5px;color:#5B6175;margin:0 0 14px}
.stage{position:relative;aspect-ratio:16/9;border-radius:16px;overflow:hidden;background:#fff;border:1px solid #EEF0F6;outline:none;touch-action:pan-y}
.stage:focus-visible{outline:3px solid #8B5CF6;outline-offset:3px}
canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab}
canvas.is-pick{cursor:pointer}canvas.is-drag{cursor:grabbing}
.labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.leads{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.lbl{position:absolute;left:0;top:0;font:600 12.5px/1.25 Inter,system-ui,sans-serif;color:#1E2336;text-align:center;white-space:nowrap;
  text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 2px #fff,0 0 1px #fff;transition:opacity .25s,color .2s;will-change:transform}
.lbl small{display:block;font:500 12px/1.3 Inter,system-ui,sans-serif;color:#5B6175}
.lbl.is-hover,.lbl.is-sel{color:#6D28D9}
.stg{position:absolute;left:0;top:0;font:700 12px/1.2 Inter,system-ui,sans-serif;letter-spacing:.02em;white-space:nowrap;border-radius:8px;padding:4px 8px;transition:opacity .25s;will-change:transform}
.stg small{display:block;font:500 12px/1.3 Inter,system-ui,sans-serif;letter-spacing:0;opacity:.85}
.stg-index{color:#1F5FB0;background:rgba(238,245,255,.92);border:1px solid #C7DCF6}
.stg-both{color:#6D28D9;background:rgba(244,241,255,.92);border:1px solid #D6CCF7}
.stg-query{color:#6D28D9;background:rgba(248,246,255,.92);border:1px solid #E2DAFB}
.stg.is-dim{opacity:.3!important}
.lbl.is-dim,.co.is-dim{opacity:.3!important}
.co{position:absolute;left:0;top:0;font:600 12.5px/1.4 Inter,system-ui,sans-serif;border-radius:12px;padding:7px 11px;box-shadow:0 2px 8px -3px rgba(11,16,32,.16);transition:opacity .25s;will-change:transform;white-space:normal}
.co-q{background:#D6ECFF;border:1px solid #A5CDF3;color:#0B1020;width:max-content;max-width:158px}
.co-a{background:#F1FBF6;border:1px solid #8FD9BC;color:#064E3B;width:186px;font-weight:600}
.co-a small{display:block;margin-top:4px;font:600 12px/1.3 Inter,system-ui,sans-serif;color:#047857}
.co-q small{display:block;margin-top:3px;font:500 12px/1.3 Inter,system-ui,sans-serif;color:#5B6175}
.co-p{background:#E9FBF3;border:1px solid #8FD9BC;color:#047857;border-radius:999px;padding:4px 11px;font-size:12px;white-space:nowrap}
.co-p i{display:inline-block;width:6px;height:10px;border:solid #047857;border-width:0 2px 2px 0;transform:rotate(45deg);margin:0 8px 1px 2px}
.hide{opacity:0!important;visibility:hidden}
.seg{position:absolute;top:12px;left:12px;display:flex;gap:2px;padding:3px;background:rgba(255,255,255,.92);border:1px solid #E7E8F0;border-radius:999px;box-shadow:0 1px 3px rgba(11,16,32,.06)}
.seg button{font:600 13px/1 Inter,system-ui,sans-serif;border:0;background:none;color:#5B6175;padding:8px 12px;border-radius:999px;cursor:pointer;white-space:nowrap}
.seg button[aria-pressed=true]{background:#0B1020;color:#fff}
.seg .s{display:none}
.seg button:focus-visible,.tb:focus-visible,.reset:focus-visible,.x:focus-visible,select:focus-visible{outline:3px solid #8B5CF6;outline-offset:2px}
.tools{position:absolute;left:12px;bottom:12px;display:flex;gap:6px}
.tb,.reset{font:600 13px/1 Inter,system-ui,sans-serif;display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 12px;border-radius:999px;border:1px solid #E7E8F0;background:rgba(255,255,255,.94);color:#0B1020;cursor:pointer;box-shadow:0 1px 3px rgba(11,16,32,.06)}
.tb.sq{width:36px;padding:0;justify-content:center}
.tb svg,.reset svg{width:14px;height:14px;flex:none}
.reset{position:absolute;right:12px;bottom:12px;font-size:14px}
.tb:hover,.reset:hover{border-color:#CFCFE0}
.toast{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(11,16,32,.84);color:#fff;font:500 13.5px/1.4 Inter,system-ui,sans-serif;padding:9px 14px;border-radius:10px;opacity:0;transition:opacity .3s;pointer-events:none;text-align:center;max-width:80%}
.toast.on{opacity:1}
.info{position:absolute;top:58px;right:12px;width:272px;max-height:calc(100% - 118px);overflow:auto;background:#fff;border:1px solid #E7E8F0;border-radius:14px;padding:14px 16px 12px;box-shadow:0 8px 24px -10px rgba(11,16,32,.25);font-size:13.5px;line-height:1.5}
.info[hidden]{display:none}
.info .ph{display:inline-block;font:600 12px/1 Inter,system-ui,sans-serif;color:#6D28D9;background:#F1EDFF;border-radius:999px;padding:5px 9px;margin-bottom:8px}
.info h4{font:600 17px/1.25 Outfit,Inter,sans-serif;margin:0 0 6px;padding-right:26px}
.info p{margin:0 0 10px;color:#1E2336}
.info dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:4px 10px}
.info dt{font-weight:600;color:#5B6175}.info dd{margin:0;color:#1E2336}
.x{position:absolute;top:10px;right:10px;width:28px;height:28px;border-radius:8px;border:0;background:#F6F7FB;cursor:pointer;display:grid;place-items:center}
.x svg{width:12px;height:12px}
.foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;margin-top:12px}
.legend{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;color:#5B6175;list-style:none;margin:0;padding:0}
.legend li{display:flex;align-items:center;gap:6px}.legend i{width:9px;height:9px;border-radius:50%;display:block}
.legend .dash{width:16px;height:0;border-radius:0;border-top:2px dashed #E7A5A9}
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
  .seg{top:8px;left:8px;right:8px;justify-content:center}
  .seg button{padding:8px 10px;font-size:12.5px;flex:1}
  .seg .l{display:none}.seg .s{display:inline}
  .tools{left:8px;bottom:8px}.reset{right:8px;bottom:8px}
  .tb .t{display:none}.tb.play{width:36px;padding:0;justify-content:center}
  .info{top:auto;left:8px;right:8px;bottom:52px;width:auto;max-height:58%}
  .co{font-size:12px;padding:6px 9px}.co-q{max-width:136px}.co-a{width:150px}
  .lbl{font-size:12px}
  .info{font-size:13px;max-height:52%;padding:12px 14px 10px}.info h4{font-size:16px}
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
const hex = (c) => '#' + new THREE.Color(c).getHexString();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function ensureFonts() {
  if (document.querySelector('link[data-agenticed-fonts]') || document.querySelector('link[href*="fonts.googleapis.com"][href*="Outfit"]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.setAttribute('data-agenticed-fonts', '');
  l.href = 'https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700&family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,500&display=swap';
  document.head.appendChild(l);
}

function markup() {
  const legend = [['fixed', 'Fixed-size'], ['sent', 'Sentence'], ['para', 'Paragraph'], ['head', 'Heading'], ['store', 'Vectors']]
    .map(([id, t]) => `<li><i style="background:${hex(FLOWS.find((f) => f.id === id).color)}"></i>${t}</li>`).join('')
    + '<li><i class="dash"></i>Overlap setting</li>';
  const opts = Object.entries(INFO).map(([id, c]) => `<option value="${id}">${esc(c.name)}</option>`).join('');
  return `<div class="root"><div class="card">
  <h3 class="title">${TITLE}</h3><p class="intro">${INTRO}</p>
  <div class="stage" tabindex="0" role="group" aria-roledescription="interactive 3D model"
    aria-label="${TITLE}. Use the arrow keys to turn the model, plus and minus to zoom, and the Go to a part list to read about each component.">
    <canvas aria-hidden="true"></canvas>
    <div class="labels" aria-hidden="true"><svg class="leads"></svg></div>
    <div class="seg" role="group" aria-label="Show the strategy">
      ${PHASES.map(([p, l, s], i) => `<button type="button" data-phase="${p}" aria-pressed="${i === 0}"><span class="l">${l}</span><span class="s">${s}</span></button>`).join('')}
    </div>
    <div class="toast" role="status"></div>
    <div class="info" hidden role="region" aria-live="polite" aria-label="About this part">
      <button type="button" class="x" aria-label="Close">${ICON.x}</button><div class="info-b"></div></div>
    <div class="tools">
      <button type="button" class="tb play" data-act="play" aria-label="Pause the moving dots">${ICON.pause}<span class="t">Pause flow</span></button>
      <button type="button" class="tb sq" data-act="out" aria-label="Zoom out">${ICON.minus}</button>
      <button type="button" class="tb sq" data-act="in" aria-label="Zoom in">${ICON.plus}</button>
    </div>
    <button type="button" class="reset" data-act="reset" aria-label="Reset view">${ICON.reset}<span class="t">Reset view</span></button>
  </div>
  <div class="foot"><ul class="legend" aria-label="Legend">${legend}</ul>
    <label><span class="sr">Go to a part</span><select data-act="part"><option value="">Go to a part</option>${opts}</select></label></div>
  <p class="help">Drag to turn the model. Zoom with the buttons, a pinch, or Ctrl and scroll. Select any part to see what it receives and produces, or show one strategy at a time.</p>
</div></div>`;
}

const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

class Viewer {
  constructor(shadow, reduce) {
    this.sh = shadow; this.reduce = reduce;
    this.stage = shadow.querySelector('.stage');
    this.canvas = shadow.querySelector('canvas');
    this.labelLayer = shadow.querySelector('.labels');
    this.playing = !reduce; this.t = 0; this.phase = 'all';
    this.hover = null; this.sel = null; this.anim = null; this.dirty = true; this.visible = false; this.atHome = true;
  }

  async init() {
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false });
    } catch (e) { return this.fallback(); }
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0xffffff, 1);
    try { await Promise.race([Promise.all(['800 32px Inter', '600 23px Inter', '800 92px Inter', '700 54px Inter'].map((f) => document.fonts.load(f))), new Promise((res) => setTimeout(res, 2500))]); } catch (e) { /* draw with fallback fonts */ }

    const { root, comps, flows, extra, pads, center } = buildScene(INFO);
    this.comps = comps; this.flows = flows; this.center = center; this.extra = extra; this.pads = pads;
    for (const p of pads) { p.op = 1; p.opT = 1; p.mat.userData.base = p.mat.opacity; p.mat.userData.baseTr = p.mat.transparent; }
    this.pick = Object.values(comps).flatMap((c) => c.pick);
    for (const c of Object.values(comps)) { c.op = 1; c.opT = 1; c.liftY = 0; for (const m of c.mats) { m.userData.base = m.opacity; m.userData.baseTr = m.transparent; } }
    for (const f of flows) { f.op = 1; f.opT = 1; for (const m of [f.lineMat, f.dotMat]) { m.userData.base = m.opacity; m.userData.baseTr = m.transparent; } }

    const scene = this.scene = new THREE.Scene(); scene.add(root);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8dce6, 1.7));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-6, 14, 9); scene.add(sun);

    // scene bounds on the ground, for clamping the pan target
    const all = new THREE.Box3(); for (const c of Object.values(comps)) all.union(c.box); for (const b of extra) all.union(b);
    this.bounds = all;

    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    this.S = 10;

    // Plain mouse-wheel scrolling keeps scrolling the page; Ctrl/Cmd + wheel (and trackpad pinch) zooms.
    this.canvas.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) { e.stopImmediatePropagation(); this.toast('Hold Ctrl and scroll to zoom, or use the zoom buttons'); }
    }, { capture: true });

    const ctl = this.ctl = new OrbitControls(this.cam, this.canvas);
    ctl.enableDamping = !this.reduce; ctl.dampingFactor = 0.09; ctl.rotateSpeed = 0.7; ctl.panSpeed = 0.9;
    ctl.zoomToCursor = true; ctl.screenSpacePanning = false;
    ctl.minPolarAngle = THREE.MathUtils.degToRad(18); ctl.maxPolarAngle = THREE.MathUtils.degToRad(76);
    ctl.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.canvas.style.touchAction = 'pan-y';
    ctl.addEventListener('start', () => { this.cancelAnim(); this.atHome = false; this.canvas.classList.add('is-drag'); this.poke(); });
    ctl.addEventListener('end', () => this.canvas.classList.remove('is-drag'));
    // three r160 fires 'change' on every update for orthographic cameras, so wake the loop only on real movement
    ctl.addEventListener('change', () => { this.clampTarget(); if (this.camMoved(false)) this.poke(); });

    this.buildLabels(); this.bindUI();
    this.resize(true);
    new ResizeObserver(() => this.resize(false)).observe(this.stage);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { this.measureLabels(); this.dirty = true; });
    this.setPlaying(this.playing);
    this.ready = true;
    if (this.visible) this.start();
  }

  fallback() {
    const img = SCRIPT_SRC ? new URL('rag-lesson4-3d-model-preview.jpg', SCRIPT_SRC).href : '';
    const f = document.createElement('div'); f.className = 'fallback';
    f.innerHTML = (img ? `<div><img src="${img}" alt="Lesson 4: the clean recipe guide is split by four strategies, fixed-size, sentence, paragraph and heading, and each strategy's chunks are shown to scale.">` : '<div>')
      + 'This browser cannot show the interactive 3D model, so here is a picture of it.</div>';
    this.stage.appendChild(f);
    this.sh.querySelectorAll('.seg,.tools,.reset').forEach((n) => (n.hidden = true));
  }

  // ---------- labels and callouts (HTML, always facing the reader) ----------
  buildLabels() {
    this.items = [];
    for (const c of Object.values(this.comps)) {
      const el = document.createElement('div'); el.className = 'lbl';
      this.labelLayer.appendChild(el);
      this.items.push({ kind: 'label', comp: c, el, prio: c.prio });
      c.label = el;
    }
    for (const p of this.pads) {
      const el = document.createElement('div'); el.className = 'stg stg-' + p.id;
      this.labelLayer.appendChild(el);
      const pc = { id: 'pad-' + p.id, pad: p, get opT() { return p.opT; }, get op() { return p.op; } };
      this.items.push({ kind: 'stage', comp: pc, el, prio: 1.4, title: p.title, sub: p.sub });
    }
    for (const k of CALLOUTS) {
      const el = document.createElement('div'); el.className = k.cls; el.innerHTML = k.html;
      this.labelLayer.appendChild(el);
      this.items.push({ kind: 'callout', comp: this.comps[k.id], el, prio: k.prio, detailOnly: !!k.detail, line: k.line, html: k.html, compact: k.compact, angles: k.angles });
    }
    this.items.sort((a, b) => a.prio - b.prio);
    this.setDetail(false);
  }
  setDetail(on) {
    this.detail = on;
    const small = this.narrow() && !on;
    for (const it of this.items) {
      const c = it.comp;
      if (it.kind === 'stage') it.el.innerHTML = (this.W < 360 && !on ? esc(it.title.replace(/ stage$/, '')) : esc(it.title)) + (on ? `<small>${esc(it.sub)}</small>` : '');
      else if (it.kind === 'label') it.el.innerHTML = on ? esc(c.name) + (c.sub ? `<small>${esc(c.sub)}</small>` : '') : esc(small && c.tiny ? c.tiny : c.short);
      else if (it.compact) it.el.innerHTML = small && this.sel !== c.id ? it.compact : it.html;
    }
    this.measureLabels();
  }
  measureLabels() { for (const it of this.items) { it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; } }

  screenBox(c) {
    const b = c.box, v = this.v3 || (this.v3 = new THREE.Vector3());
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? b.max.x : b.min.x, (i & 2 ? b.max.y : b.min.y) + c.liftY, i & 4 ? b.max.z : b.min.z).project(this.cam);
      const x = (v.x + 1) / 2 * this.W, y = (1 - v.y) / 2 * this.H;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { x0, y0, x1, y1 };
  }

  placeLabels() {
    const W = this.W, H = this.H;
    const detail = this.home && this.cam.zoom >= this.home.zoom * 1.45;
    const key = detail + '|' + this.narrow() + '|' + (this.W < 360) + '|' + this.sel;
    if (key !== this.detailKey) { this.detailKey = key; this.setDetail(detail); }
    const comps = Object.values(this.comps);
    for (const c of comps) c.sb = this.screenBox(c);
    const v3 = new THREE.Vector3();
    for (const it of this.items) if (it.kind === 'stage') {
      const pts = it.comp.pad.corners.map((q) => { v3.copy(q).project(this.cam); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; });
      it.pts = pts;
      it.comp.sb = { x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])), y0: Math.min(...pts.map((q) => q[1])), y1: Math.max(...pts.map((q) => q[1])) };
    }
    const placed = [];
    const st = this.stage.getBoundingClientRect();
    let infoR = null;
    for (const sel of ['.seg', '.tools', '.reset', '.info']) {
      const n = this.sh.querySelector(sel); if (!n || n.hidden || !n.offsetWidth) continue;
      const r = n.getBoundingClientRect(), box = { x0: r.left - st.left - 4, y0: r.top - st.top - 4, x1: r.right - st.left + 4, y1: r.bottom - st.top + 4 };
      placed.push(box); if (sel === '.info') infoR = box;
    }
    // other parts are obstacles too (shrunk a little), so text does not cover them
    const obst = comps.filter((c) => c.op > 0.5).map((c) => {
      const b = c.sb, dx = (b.x1 - b.x0) * 0.12, dy = (b.y1 - b.y0) * 0.12;
      return { id: c.id, x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 - dx, y1: b.y1 - dy };
    });
    const hit = (r, list) => list.some((p) => r.x0 < p.x1 && p.x0 < r.x1 && r.y0 < p.y1 && p.y0 < r.y1);
    const sel = this.sel, leads = [];
    // on phones the stage names wait until the parts are labelled
    const pr = (it) => (it.kind === 'stage' ? 7 : it.prio);
    const order = [...this.items].sort((a, b) => (sel ? (b.comp.id === sel && b.kind === 'label') - (a.comp.id === sel && a.kind === 'label') : 0) || pr(a) - pr(b));
    for (const it of order) {
      const sb = it.comp.sb, cx = (sb.x0 + sb.x1) / 2, cy = (sb.y0 + sb.y1) / 2, w = it.w, h = it.h;
      let cands;
      if (it.kind === 'stage') {
        // inside the platform, near one of its corners: nearest-to-viewer corners first
        const pts = it.pts, mx = pts.reduce((a, q) => a + q[0], 0) / 4, my = pts.reduce((a, q) => a + q[1], 0) / 4;
        cands = [];
        for (const q of [...pts].sort((a, b) => (b[1] - a[1]) || (a[0] - b[0]))) for (const k of [0.1, 0.18, 0.28, 0.4]) {
          const px = q[0] + (mx - q[0]) * k, py = q[1] + (my - q[1]) * k; cands.push([px - w / 2, py - h / 2]);
        }
        const L = pts.reduce((a, q) => (q[0] < a[0] ? q : a)), B = pts.reduce((a, q) => (q[1] > a[1] ? q : a));
        const T = pts.reduce((a, q) => (q[1] < a[1] ? q : a)), Rr = pts.reduce((a, q) => (q[0] > a[0] ? q : a));
        cands.push([L[0] + 4, L[1] + 6], [L[0] + 4, L[1] - h - 6], [B[0] - w / 2, B[1] + 4], [B[0] - w - 6, B[1] - h / 2],
          [T[0] - w / 2, T[1] - h - 3], [T[0] + 6, T[1] - h - 3], [T[0] - w - 6, T[1] - h - 3], [Rr[0] + 6, Rr[1] - h / 2], [Rr[0] - w, Rr[1] + 4]);
        // then anywhere along the platform's edges, just outside or just inside
        for (const t of [0.5, 0.3, 0.7, 0.15, 0.85]) for (let i = 0; i < 4; i++) {
          const p0 = pts[i], p1 = pts[(i + 1) % 4], m = [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t];
          let nx = m[0] - mx, ny = m[1] - my; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
          for (const s of [1, -1]) cands.push([m[0] + s * nx * (w / 2 + 6) - w / 2, m[1] + s * ny * (h / 2 + 6) - h / 2]);
        }
      } else if (it.kind === 'label' && it.comp.side === 'end') {
        // a row of chunks: label at the end of the row first
        cands = this.narrow() ? [[cx - w / 2, sb.y1 + 3], [sb.x1 - w, sb.y1 + 3], [sb.x0, sb.y1 + 3], [cx - w / 2, sb.y0 - h - 3], [sb.x1 + 6, cy - h / 2]]
          : [[sb.x1 + 6, cy - h / 2], [sb.x0 - 6 - w, cy - h / 2], [cx - w / 2, sb.y1 + 3], [cx - w / 2, sb.y0 - h - 3]];
      } else if (it.kind === 'label') cands = [[cx - w / 2, sb.y1 + 3], [cx - w / 2, sb.y0 - h - 3], [sb.x1 + 5, cy - h / 2], [sb.x0 - 5 - w, cy - h / 2], [sb.x0 - w + 14, sb.y1 + 1], [sb.x1 - 14, sb.y1 + 1], [sb.x0 - w + 14, sb.y0 - h - 1], [sb.x1 - 14, sb.y0 - h - 1]];
      else {
        cands = [];
        const hw = (sb.x1 - sb.x0) / 2, hh = (sb.y1 - sb.y0) / 2;
        for (const d of [10, 34, 62, 92, 124, 160]) for (const a of (it.angles || [-90, -120, -60, -150, -30, 180, 0, 150, 30, 90])) {
          const r = a * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
          cands.push([cx + ux * (hw + d + w / 2) - w / 2, cy + uy * (hh + d + h / 2) - h / 2]);
        }
      }
      const others = obst.filter((o) => o.id !== it.comp.id);
      let pos = null;
      const phoneHidden = ((it.compact && this.narrow()) || (it.kind === 'callout' && W < 340) || (it.comp.wideOnly && it.kind === 'label' && this.narrow())) && !detail && this.sel !== it.comp.id;
      if (it.kind === 'label') { if (phoneHidden) it.el.dataset.optional = '1'; else delete it.el.dataset.optional; }
      // a callout needs its part in view, and not behind the info card
      const ir = infoR;
      const inView = cx > 0 && cx < W && cy > 0 && cy < H && !(ir && cx > ir.x0 && cx < ir.x1 && cy > ir.y0 && cy < ir.y1);
      const want = !(it.detailOnly && !detail) && !phoneHidden && (it.kind !== 'callout' || (it.comp.op > 0.5 && inView));
      // Pass 1: touch no other text, no control and no part. Pass 2 (callouts, and the selected part's label):
      // may overlap a part by at most a third of it, never its own part or the selected part.
      const own = obst.filter((o) => o.id === it.comp.id || o.id === sel);
      const covers = (r) => others.some((o) => {
        const a = Math.max(0, Math.min(r.x1, o.x1) - Math.max(r.x0, o.x0)) * Math.max(0, Math.min(r.y1, o.y1) - Math.max(r.y0, o.y0));
        return a > 0.34 * (o.x1 - o.x0) * (o.y1 - o.y0);
      });
      const passes = it.kind === 'callout' || it.kind === 'stage' || it.comp.id === sel ? [0, 1] : [0];
      if (want) for (const pass of passes) {
        for (const [x0, y0] of cands) {
          const x = Math.max(4, Math.min(W - w - 4, x0));
          if (Math.abs(x - x0) > w * 0.5) continue;
          const r = { x0: x - 2, y0, x1: x + w + 2, y1: y0 + h };   // the line height already leaves a gap above and below
          if (r.y0 < 0 || r.y1 > H) continue;
          if (hit(r, placed)) continue;
          if (pass === 0 ? hit(r, obst) : (hit(r, own) || covers(r))) continue;
          pos = [x, y0]; placed.push(r); break;
        }
        if (pos) break;
      }
      const show = !!pos;
      if (it.shown !== show) { it.el.classList.toggle('hide', !show); it.shown = show; }
      if (it.kind === 'callout') leads.push(show ? this.leader(it, pos, sb) : '');
      if (show) {
        const tx = Math.round(pos[0]), ty = Math.round(pos[1]);
        if (tx !== it.tx || ty !== it.ty) { it.el.style.transform = `translate(${tx}px,${ty}px)`; it.tx = tx; it.ty = ty; }
      }
      const dim = it.comp.opT < 1;
      if (it.dim !== dim) { it.el.classList.toggle('is-dim', dim); it.dim = dim; }
    }
    const svg = leads.join('');
    if (svg !== this.leadSvg) { this.sh.querySelector('.leads').innerHTML = svg; this.leadSvg = svg; }
  }
  // thin connector from a callout to the top of its part
  leader(it, [x, y], sb) {
    const ax = (sb.x0 + sb.x1) / 2, ay = sb.y0 + (sb.y1 - sb.y0) * (y > (sb.y0 + sb.y1) / 2 ? 0.75 : 0.25);   // the side facing the callout
    const bx = Math.max(x, Math.min(x + it.w, ax)), by = Math.max(y, Math.min(y + it.h, ay));
    if (Math.hypot(ax - bx, ay - by) < 6) return '';
    const o = it.comp.opT < 1 ? 0.3 : 1;
    return `<g opacity="${o}"><path d="M${bx.toFixed(1)},${by.toFixed(1)} L${ax.toFixed(1)},${ay.toFixed(1)}" stroke="${it.line}" stroke-width="1.5" fill="none"/><circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="3" fill="${it.line}"/></g>`;
  }

  // ---------- camera ----------
  frustum() {
    const a = this.W / this.H, S = this.S, c = this.cam;
    c.left = -S * a; c.right = S * a; c.top = S; c.bottom = -S; c.updateProjectionMatrix();
  }
  narrow() { return this.H > this.W; }   // the stage is portrait (3:4) below 600px of column width
  homeView() {
    // fit every component, leaving room for the controls, labels and the two callouts
    // wide: rows run left to right. Narrow (portrait): a quarter turn, so the flow runs top to bottom.
    const D = THREE.MathUtils.degToRad, nar = this.narrow();
    const sph = nar ? { theta: D(135), phi: D(90 - 50) } : { theta: D(45), phi: D(90 - 50) }, c = this.cam;
    const dir = new THREE.Vector3().setFromSphericalCoords(1, sph.phi, sph.theta);
    c.position.copy(this.center).addScaledVector(dir, 80); c.up.set(0, 1, 0); c.lookAt(this.center); c.zoom = 1; c.updateMatrixWorld(); c.updateProjectionMatrix();
    const inv = c.matrixWorldInverse, v = new THREE.Vector3();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const pts = [];
    for (const k of Object.values(this.comps)) { const b = k.box; for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); }
    for (const p of this.pads) pts.push(...p.corners);   // the platforms' real corners, not their (larger) axis-aligned boxes
    for (const q of pts) {
      v.copy(q).applyMatrix4(inv);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    const top = nar ? 58 : 60, bottom = nar ? 70 : 74, side = nar ? 14 : 30;
    const ppu = Math.min((this.W - 2 * side) / (x1 - x0), (this.H - top - bottom) / (y1 - y0));
    const zoom = ppu * 2 * this.S / this.H;
    const right = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1);
    const off = (top - bottom) / 2 / ppu;
    const target = this.center.clone().addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2 + off);
    return { target, theta: sph.theta, phi: sph.phi, zoom };
  }
  applyView(h) {
    const c = this.cam, dir = new THREE.Vector3().setFromSphericalCoords(80, h.phi, h.theta);
    this.ctl.target.copy(h.target); c.position.copy(h.target).add(dir); c.zoom = h.zoom; c.lookAt(h.target); c.updateProjectionMatrix();
    this.ctl.update(); this.dirty = true;
  }
  currentView() {
    const off = this.cam.position.clone().sub(this.ctl.target), s = new THREE.Spherical().setFromVector3(off);
    return { target: this.ctl.target.clone(), theta: s.theta, phi: s.phi, zoom: this.cam.zoom };
  }
  tweenTo(to, dur = 750) {
    const from = this.currentView();
    let dt = to.theta - from.theta; dt = Math.atan2(Math.sin(dt), Math.cos(dt));
    to = { ...to, theta: from.theta + dt, zoom: THREE.MathUtils.clamp(to.zoom, this.ctl.minZoom, this.ctl.maxZoom) };
    if (this.reduce) { this.applyView(to); return; }
    this.anim = { from, to, t0: performance.now(), dur };
    this.ctl.enabled = false; this.dirty = true; this.start();
  }
  stepAnim(now) {
    const a = this.anim; if (!a) return false;
    const k = Math.min(1, (now - a.t0) / a.dur), e = ease(k), L = THREE.MathUtils.lerp;
    this.applyView({ target: a.from.target.clone().lerp(a.to.target, e), theta: L(a.from.theta, a.to.theta, e), phi: L(a.from.phi, a.to.phi, e), zoom: L(a.from.zoom, a.to.zoom, e) });
    if (k >= 1) this.cancelAnim();
    return true;
  }
  cancelAnim() { if (this.anim) { this.anim = null; this.ctl.enabled = true; } }
  clampTarget() {
    const t = this.ctl.target, b = this.bounds;
    const x = THREE.MathUtils.clamp(t.x, b.min.x, b.max.x), z = THREE.MathUtils.clamp(t.z, b.min.z, b.max.z), y = THREE.MathUtils.clamp(t.y, -2, 4);
    if (x !== t.x || y !== t.y || z !== t.z) { const d = new THREE.Vector3(x - t.x, y - t.y, z - t.z); t.add(d); this.cam.position.add(d); }
  }
  zoomBy(f) { const v = this.currentView(); v.zoom *= f; this.atHome = false; this.tweenTo(v, 350); }
  turn(dTheta, dPhi) {
    const v = this.currentView(); v.theta += dTheta;
    v.phi = THREE.MathUtils.clamp(v.phi + dPhi, this.ctl.minPolarAngle, this.ctl.maxPolarAngle);
    this.atHome = false; this.tweenTo(v, 350);
  }
  resetView() { this.atHome = true; this.select(null); this.tweenTo(this.home, 800); }

  resize(first) {
    const w = this.stage.clientWidth, h = this.stage.clientHeight;
    if (!w || !h || (!first && w === this.W && h === this.H)) return;
    const wasNarrow = this.W ? this.narrow() : null;
    this.W = w; this.H = h;
    this.renderer.setSize(w, h, false);
    this.frustum();
    const prevFit = this.home && this.home.zoom;
    this.home = this.homeView();
    this.ctl.minZoom = this.home.zoom * 0.7; this.ctl.maxZoom = this.home.zoom * 6;
    if (first || this.atHome || wasNarrow !== this.narrow()) { this.cancelAnim(); this.applyView(this.home); this.atHome = true; }
    else if (prevFit) { this.cam.zoom *= this.home.zoom / prevFit; this.cam.updateProjectionMatrix(); }
    this.measureLabels(); this.dirty = true; this.frame(performance.now(), true);
  }

  // ---------- picking, selection, phases ----------
  pickAt(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    const p = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    const rc = this.rc || (this.rc = new THREE.Raycaster());
    rc.setFromCamera(p, this.cam);
    const hit = rc.intersectObjects(this.pick, false).find((h) => this.comps[h.object.userData.comp].opT === 1 || this.phase === 'all');
    return hit ? hit.object.userData.comp : null;
  }
  setHover(id) {
    if (id === this.hover) return;
    if (this.hover) this.comps[this.hover].label.classList.remove('is-hover');
    this.hover = id;
    if (id) this.comps[id].label.classList.add('is-hover');
    this.canvas.classList.toggle('is-pick', !!id); this.poke();
  }
  select(id, fly = true) {
    if (this.sel) this.comps[this.sel].label.classList.remove('is-sel');
    this.sel = id;
    const info = this.sh.querySelector('.info'), sel = this.sh.querySelector('select');
    if (!id) { info.hidden = true; sel.value = ''; this.poke(); return; }
    const c = this.comps[id];
    c.label.classList.add('is-sel'); sel.value = id;
    this.sh.querySelector('.info-b').innerHTML = `<span class="ph">${PHASE_NAME[c.phase]}</span><h4>${esc(c.name)}</h4><p>${esc(c.does)}</p>`
      + `<dl><dt>Receives</dt><dd>${esc(c.gets)}</dd><dt>Produces</dt><dd>${esc(c.gives)}</dd></dl>`;
    info.hidden = false;
    if (fly) {
      const v = this.currentView(), ctr = c.box.getCenter(new THREE.Vector3());
      v.zoom = THREE.MathUtils.clamp(Math.max(v.zoom, this.home.zoom * (this.narrow() ? 2.4 : 2.0)), this.ctl.minZoom, this.ctl.maxZoom);
      const ppu = this.H / (2 * this.S) * v.zoom;
      const m = new THREE.Matrix4().lookAt(this.cam.position, this.ctl.target, this.cam.up);
      const right = new THREE.Vector3().setFromMatrixColumn(m, 0), up = new THREE.Vector3().setFromMatrixColumn(m, 1);
      if (this.narrow()) {   // card at the bottom: put the part in the middle of the space above it
        const yc = (58 + (this.H - 52 - info.offsetHeight)) / 2;
        ctr.addScaledVector(up, -(this.H / 2 - yc) / ppu);
      } else {               // card on the right: put the part in the middle of the space to its left
        const xc = (this.W - info.offsetWidth - 24) / 2;
        ctr.addScaledVector(right, (this.W / 2 - xc) / ppu);
      }
      v.target = ctr;
      this.atHome = false; this.tweenTo(v, 750);
    }
    this.poke();
  }
  setPhase(p) {
    this.phase = p;
    this.sh.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.phase === p)));
    for (const c of Object.values(this.comps)) c.opT = p === 'all' || c.phase === 'both' || c.phase === p ? 1 : 0.14;
    for (const f of this.flows) f.opT = p === 'all' || f.phase === 'both' || f.phase === p ? 1 : 0.1;
    for (const q of this.pads) q.opT = p === 'all' || q.phase === 'both' || q.phase === p ? 1 : 0.3;
    this.dirty = true; this.start();
  }
  setPlaying(on) {
    this.playing = on;
    const b = this.sh.querySelector('[data-act=play]');
    b.innerHTML = (on ? ICON.pause : ICON.play) + `<span class="t">${on ? 'Pause flow' : 'Play flow'}</span>`;
    b.setAttribute('aria-label', on ? 'Pause the moving dots' : 'Play the moving dots');
    this.dirty = true; this.start();
  }
  toast(msg) {
    const t = this.sh.querySelector('.toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(this.toastT); this.toastT = setTimeout(() => t.classList.remove('on'), 1600);
  }

  bindUI() {
    const sh = this.sh;
    sh.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => this.setPhase(b.dataset.phase)));
    sh.querySelector('[data-act=play]').addEventListener('click', () => this.setPlaying(!this.playing));
    sh.querySelector('[data-act=in]').addEventListener('click', () => this.zoomBy(1.4));
    sh.querySelector('[data-act=out]').addEventListener('click', () => this.zoomBy(1 / 1.4));
    sh.querySelector('[data-act=reset]').addEventListener('click', () => this.resetView());
    sh.querySelector('.x').addEventListener('click', () => { this.select(null); this.stage.focus({ preventScroll: true }); });
    sh.querySelector('select').addEventListener('change', (e) => this.select(e.target.value || null));
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
      if (moved < 6) { const id = this.pickAt(e.clientX, e.clientY); if (id) this.select(id); else if (this.sel) this.select(null); }
    });
    this.canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) this.setHover(this.pickAt(e.clientX, e.clientY)); });
    this.canvas.addEventListener('pointerleave', () => this.setHover(null));
    this.canvas.addEventListener('dblclick', (e) => {
      if (this.pickAt(e.clientX, e.clientY)) return;
      const r = this.canvas.getBoundingClientRect(), rc = this.rc || (this.rc = new THREE.Raycaster());
      rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.cam);
      const p = new THREE.Vector3(); if (!rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return;
      const v = this.currentView(); v.target = v.target.clone().lerp(p, 0.5); v.zoom *= 1.6; this.atHome = false; this.tweenTo(v, 450);
    });
    this.stage.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT') { if (e.key === 'Escape') this.select(null); return; }
      const k = e.key, D = THREE.MathUtils.degToRad;
      const map = { ArrowLeft: () => this.turn(D(-15), 0), ArrowRight: () => this.turn(D(15), 0), ArrowUp: () => this.turn(0, D(-8)), ArrowDown: () => this.turn(0, D(8)),
        '+': () => this.zoomBy(1.4), '=': () => this.zoomBy(1.4), '-': () => this.zoomBy(1 / 1.4), Escape: () => this.select(null) };
      if (map[k]) { e.preventDefault(); map[k](); }
    });
  }

  // ---------- loop ----------
  poke() { this.dirty = true; this.start(); }
  start() { if (this.ready && this.visible && !this.raf) this.raf = requestAnimationFrame((t) => this.loop(t)); }
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; }
  loop(now) {
    const busy = this.visible ? this.frame(now) : false;
    this.raf = null;
    if (busy) this.start();
  }
  camMoved(commit) {
    const c = this.cam, s = this.lastCam;
    const moved = !s || s.p.distanceToSquared(c.position) > 1e-10 || Math.abs(s.z - c.zoom) > 1e-9 || 8 * (1 - Math.abs(s.q.dot(c.quaternion))) > 1e-10;
    if (moved && commit) this.lastCam = { p: c.position.clone(), q: c.quaternion.clone(), z: c.zoom };
    return moved;
  }
  frame(now, force) {
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0; this.last = now;
    let busy = this.stepAnim(now);
    this.ctl.update();
    if (this.camMoved(true)) busy = true;
    // fade dimmed parts, lift the hovered part
    for (const c of Object.values(this.comps)) {
      if (Math.abs(c.op - c.opT) > 0.005) { c.op += (c.opT - c.op) * (this.reduce ? 1 : Math.min(1, dt * 10)); busy = true; } else c.op = c.opT;
      for (const m of c.mats) { const o = m.userData.base * c.op, tr = o < 0.999 || m.userData.baseTr; if (m.opacity !== o) m.opacity = o; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } }
      const lt = (c.id === this.hover || c.id === this.sel) ? 0.22 : 0;
      if (Math.abs(c.liftY - lt) > 0.002) { c.liftY += (lt - c.liftY) * (this.reduce ? 1 : Math.min(1, dt * 12)); busy = true; } else c.liftY = lt;
      c.lift.position.y = c.liftY;
    }
    for (const q of this.pads) {
      if (Math.abs(q.op - q.opT) > 0.005) { q.op += (q.opT - q.op) * (this.reduce ? 1 : Math.min(1, dt * 10)); busy = true; } else q.op = q.opT;
      const m = q.mat, o = m.userData.base * q.op; if (m.opacity !== o) { m.opacity = o; }
    }
    if (this.playing) { this.t += dt; busy = true; }
    for (const f of this.flows) {
      if (Math.abs(f.op - f.opT) > 0.005) { f.op += (f.opT - f.op) * (this.reduce ? 1 : Math.min(1, dt * 10)); busy = true; } else f.op = f.opT;
      for (const m of [f.lineMat, f.dotMat]) { const o = m.userData.base * f.op, tr = o < 0.999 || m.userData.baseTr; if (m.opacity !== o) m.opacity = o; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } }
      const n = f.dots.length;
      f.dots.forEach((d, i) => { f.at(((this.t * 2.2 / f.L) + i / n) % 1, d.position); });
    }
    if (busy || this.dirty || force) {
      this.renderer.render(this.scene, this.cam);
      this.placeLabels();
      this.dirty = false;
    }
    return busy || this.anim != null;
  }
}

class RagChunking3D extends HTMLElement {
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

if (!customElements.get(TAG)) customElements.define(TAG, RagChunking3D);
