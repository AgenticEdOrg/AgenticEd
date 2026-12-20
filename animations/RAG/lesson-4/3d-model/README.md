# RAG, Lesson 4: interactive 3D model of chunking strategies

This folder holds the Lesson 4 example as an interactive 3D model, built as a web component. It drops into any page with two lines.

The model shows every component the lesson uses:
- the clean recipe guide from Lesson 3;
- the four text splitters: fixed-size, sentence-based, paragraph-based and heading-based;
- the overlap setting of the fixed-size splitter;
- the chunks each splitter makes;
- the embedding model and vector database they go to next (Lesson 5).

The chunks are drawn **to scale**: each tile's length is the chunk's real length in characters. For the question *How long should I bake a chocolate cake?*, each strategy's best match is raised and coloured: violet if it contains the answer, red if it does not.

It uses the same engine, controls and style as the models for Lessons 1 to 3.

| File | What it is |
|---|---|
| `rag-lesson4-3d-model.js` | The interactive model: the `<agenticed-rag-chunking-3d>` tag. One self-contained file, with three.js bundled in |
| `preview.html` | A test page. Open it in your browser to see the model in a lesson column and in a narrow column |
| `rag-lesson4-3d-model-preview.jpg` | A still picture of the model. Shown automatically if a browser cannot run WebGL, so keep it next to the .js file |
| `rag-lesson4-3d-model.glb` | The same scene as a plain 3D file, for Spline, Blender or other 3D tools (not used by the web page) |
| `src/scene.js`, `src/element.js`, `src/banner.txt` | The readable source of the .js file |
| `build.mjs` | Rebuilds the .js file from `src/` |
| `README.md` | This file |

## Connecting it to the website

Put these two lines where the model should appear:

```html
<script src="/animations/RAG/lesson-4/3d-model/rag-lesson4-3d-model.js" defer></script>
<agenticed-rag-chunking-3d></agenticed-rag-chunking-3d>
```

A few things to know:

- **Paths.** The path above works on the live site. In a page at the root of the site, such as a future `rag-lesson-04.html`, you can also write `animations/RAG/lesson-4/3d-model/rag-lesson4-3d-model.js`. If you open a page by double-clicking it on your laptop, use a path relative to that page.
- **Its own tag.** The tag is different from the other lessons' models, so several can be on the same page.
- **One script per page.** Load the script once, even if you put the tag on the page more than once.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of its column. Wider than about 600px it is a 16:9 stage, with the four strategies as rows. Narrower, it becomes a 3:4 stage, turned so the strategies stand side by side as columns. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag, for example `agenticed-rag-chunking-3d { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.
- **Loading.** The file is about 540 KB, or about 140 KB when the server compresses it. The 3D scene is only built when the reader scrolls near it, and it stops drawing when it is off screen.
- **No WebGL.** If a browser cannot run WebGL, the model shows `rag-lesson4-3d-model-preview.jpg` and a short note instead.

### Where it goes in Lesson 4

The lesson text, `content/rag/lesson4/rag-lesson-04.md`, has a placeholder at the end of section 4.5 (Comparing and choosing a strategy), with its caption as Figure 4.2:

```
<!-- 3D MODEL: <agenticed-rag-chunking-3d></agenticed-rag-chunking-3d> -->
```

When a `rag-lesson-04.html` page is built from the lesson, add the model there in the same style as `rag-lesson-01.html`:

```html
<section id="model-3d" data-toc="Explore in 3D">
  <p class="sec-n">Interactive</p>
  <h2>Explore chunking strategies in 3D</h2>
  <p>Drag to turn the model, zoom in on any part, and select a splitter or its chunks to see what it produced.</p>
  <agenticed-rag-chunking-3d></agenticed-rag-chunking-3d>
</section>
```

and add the script once, next to the page's other scripts before `</body>`:

```html
<script src="animations/RAG/lesson-4/3d-model/rag-lesson4-3d-model.js" defer></script>
```

The page's `<style>` block can also get `agenticed-rag-chunking-3d{display:block;}`, so space is kept for the model before its script loads.

## How it works for the reader

| To do this | Mouse and keyboard | Touch |
|---|---|---|
| Turn the model | Drag, or the arrow keys | Drag sideways (dragging up and down scrolls the page) |
| Zoom | The zoom buttons, Ctrl + scroll, double-click, or the + and - keys | Pinch, or the zoom buttons |
| Move around | Right-drag | Two-finger drag |
| Learn about a part | Click it, or choose it in "Go to a part" | Tap it |
| Show one strategy | All four, Fixed-size, Sentence, Paragraph or Heading (top left) | The same (the buttons read All, Fixed, Sent., Para. and Head. on phones) |
| Stop or start the moving dots | Pause flow / Play flow | The same |
| Go back to the start | Reset view (bottom right) | The same |

- **Strategy buttons.** Each button fades the other three strategies' splitters, chunks and connections. The clean guide, the embedding model and the vector database stay visible, because every strategy uses them.
- **Cards.** Selecting a part flies the camera to it and opens a card with what it does, what it receives and what it produces, using the numbers from the lesson notebook. Escape or the close button closes the card.
- **Callouts.**
  - "Best: the whole cake recipe" is shown under the heading-based chunks, and the test question next to the guide.
  - Zoom in and the fixed-size chunks also show where the answer was cut.
- **Labels.**
  - Each row of chunks is labelled with its number of chunks.
  - On phones, the counts move into the splitter labels, such as "Fixed (5)", because the columns stand close together. The row labels appear when you zoom in or select a row.
  - Labels that would overlap are hidden until there is room.
- **Scrolling.** Plain mouse-wheel scrolling keeps scrolling the page; the model shows a short hint instead of zooming.
- **Keyboard.** Tab to the model, then use the arrow keys, + and -, and Escape. The "Go to a part" list gives every part's card without a mouse.
- **Reduced motion.** If the reader has "reduce motion" turned on, the dots start paused and the camera jumps instead of flying.

## What is real and what is illustrative

The chunks and numbers come from running `content/rag/lesson4/lesson-04.ipynb` on the cleaned guide from Lesson 3, with all-MiniLM-L6-v2:

- **Chunk lengths and boundaries**, from each strategy's real character positions in the 954-character guide:
  - fixed-size, 220 characters: 5 chunks;
  - sentence-based, up to 200 characters: 6 chunks;
  - paragraph-based: 2 chunks;
  - heading-based: 4 chunks.
- **Best-match scores** for the cake question:
  - fixed-size: 0.467, without the answer;
  - with 50 overlap: 0.576;
  - sentence-based: 0.520;
  - paragraph-based: 0.541;
  - heading-based: 0.767;
  - the whole guide as one chunk: 0.526.
- **Token counts:** the guide is 249 tokens, and the longest chunk, a paragraph chunk, is 134 tokens. The model reads at most 256.

The fixed-size row shows the split without overlap, the case that loses the answer. The overlap setting's card gives the result with overlap.

What is fictional or illustrative:
- **Fictional, as the lesson says:** the recipe guide.
- **Illustrative:** the shapes, icons, colours, layout and the speed of the moving dots.

## Tested

Headless Chrome, 77 automated checks, all passing.

**Layout**, at 320, 390, 768 and 1200px wide, in the starting view, with a part selected, with the Sentence filter on, zoomed in, and turned. In every case there was:
- no label outside the model;
- no overlapping labels;
- no label under the buttons;
- no text under 12px;
- no page overflow;
- no console errors.

All 15 labels (12 parts and 3 platforms) show in the starting view on wide screens. On phones, all labels show except the four row counts, which by design appear in the splitter labels instead.

**Interactions:**
- moving dots, and Pause and Play;
- dragging to turn;
- plain scrolling, where the page scrolls and the hint shows;
- Ctrl + scroll;
- the zoom buttons, double-click and Reset view;
- clicking the vector database, "Go to a part", Escape and the close button;
- the strategy filters;
- the arrow and + keys;
- two copies on one page;
- resizing between the wide and phone layouts;
- pausing when scrolled off screen;
- "reduce motion";
- a browser with WebGL turned off.

Touch gestures were not tested on a real phone. Please try it once on a phone, and in Safari and Firefox.

## Changing it

Edit the files in `src/`: `scene.js` builds the 3D scene, the platforms and the to-scale chunks (the `SPANS` table holds each strategy's chunk boundaries), and `element.js` holds the text, labels, controls and camera. Then rebuild with Node.js 18 or newer, from this folder:

```
npm install --no-save three@0.160.0 esbuild@0.28.2
node build.mjs
```

`node_modules` is already ignored by the repository's `.gitignore`. three.js is MIT-licensed.
