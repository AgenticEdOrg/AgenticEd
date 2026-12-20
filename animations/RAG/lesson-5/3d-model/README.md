# RAG, Lesson 5: interactive 3D model of embeddings and vector databases

This folder holds the Lesson 5 example as an interactive 3D model, built as a web component. It drops into any page with two lines.

The model shows every component the lesson uses:
- the company's seven chunks from Lesson 4 (four from the recipe guide, one from pancakes.html, two from Kitchen_FAQ.md);
- the user and the question *How long should I bake a chocolate cake?*;
- the embedding model, all-MiniLM-L6-v2, which turns each text into 384 numbers;
- a 3D map of meaning, with one pin per chunk and one for the question;
- the lines from the question to its three nearest chunks;
- the two vector databases from the lesson: FAISS and Chroma.

Each pin stands at its **real position**: the 384 numbers of each embedding are reduced to 3 with PCA, which keeps 70% of the variation.

It uses the same engine, controls and style as the models for Lessons 1 to 4.

| File | What it is |
|---|---|
| `rag-lesson5-3d-model.js` | The interactive model: the `<agenticed-rag-embeddings-3d>` tag. One self-contained file, with three.js bundled in |
| `preview.html` | A test page. Open it in your browser to see the model in a lesson column and in a narrow column |
| `rag-lesson5-3d-model-preview.jpg` | A still picture of the model. Shown automatically if a browser cannot run WebGL, so keep it next to the .js file |
| `rag-lesson5-3d-model.glb` | The same scene as a plain 3D file, for Spline, Blender or other 3D tools (not used by the web page) |
| `src/scene.js`, `src/element.js`, `src/banner.txt` | The readable source of the .js file |
| `build.mjs` | Rebuilds the .js file from `src/` |
| `README.md` | This file |

## Connecting it to the website

Put these two lines where the model should appear:

```html
<script src="/animations/RAG/lesson-5/3d-model/rag-lesson5-3d-model.js" defer></script>
<agenticed-rag-embeddings-3d></agenticed-rag-embeddings-3d>
```

A few things to know:

- **Paths.** The path above works on the live site. In a page at the root of the site, such as a future `rag-lesson-05.html`, you can also write `animations/RAG/lesson-5/3d-model/rag-lesson5-3d-model.js`. If you open a page by double-clicking it on your laptop, use a path relative to that page.
- **Its own tag.** The tag is different from the other lessons' models, so several can be on the same page.
- **One script per page.** Load the script once, even if you put the tag on the page more than once.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of its column. Wider than about 600px it is a 16:9 stage, with text, map and databases from left to right. Narrower, it becomes a 3:4 stage, turned so they run from top to bottom. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag, for example `agenticed-rag-embeddings-3d { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.
- **Loading.** The file is about 540 KB, or about 140 KB when the server compresses it. The 3D scene is only built when the reader scrolls near it, and it stops drawing when it is off screen.
- **No WebGL.** If a browser cannot run WebGL, the model shows `rag-lesson5-3d-model-preview.jpg` and a short note instead.

### Where it goes in Lesson 5

The lesson text, `content/rag/lesson5/rag-lesson-05.md`, has a placeholder in section 5.7 (Worked example: searching the company's knowledge), with its caption as Figure 5.2:

```
<!-- 3D MODEL: <agenticed-rag-embeddings-3d></agenticed-rag-embeddings-3d> -->
```

When a `rag-lesson-05.html` page is built from the lesson, add the model there in the same style as `rag-lesson-01.html`:

```html
<section id="model-3d" data-toc="Explore in 3D">
  <p class="sec-n">Interactive</p>
  <h2>Explore embeddings in 3D</h2>
  <p>Drag to turn the model, zoom in on the map, and select any pin or database to see what it holds.</p>
  <agenticed-rag-embeddings-3d></agenticed-rag-embeddings-3d>
</section>
```

and add the script once, next to the page's other scripts before `</body>`:

```html
<script src="animations/RAG/lesson-5/3d-model/rag-lesson5-3d-model.js" defer></script>
```

The page's `<style>` block can also get `agenticed-rag-embeddings-3d{display:block;}`, so space is kept for the model before its script loads.

## How it works for the reader

| To do this | Mouse and keyboard | Touch |
|---|---|---|
| Turn the model | Drag, or the arrow keys | Drag sideways (dragging up and down scrolls the page) |
| Zoom | The zoom buttons, Ctrl + scroll, double-click, or the + and - keys | Pinch, or the zoom buttons |
| Move around | Right-drag | Two-finger drag |
| Learn about a part | Click it, or choose it in "Go to a part" | Tap it |
| Show one stage | Whole system, Indexing or Query (top left) | The same (the buttons read All, Index and Query on phones) |
| Stop or start the moving dots | Pause flow / Play flow | The same |
| Go back to the start | Reset view (bottom right) | The same |

- **Stage buttons.**
  - Indexing fades the user and the question; the chunks flow through the embedding model into FAISS and Chroma.
  - Query fades the chunk stack; the question flows through the same embedding model.
  - The map and the databases stay visible in both, because both stages use them.
- **Cards.** Selecting a part flies the camera to it and opens a card with what it does, what it receives and what it produces, using the numbers from the lesson notebook. Escape or the close button closes the card.
- **Callouts.**
  - The user's question is shown next to the user, and "Nearest: Chocolate Cake, similarity 0.767" above the question's pin.
  - On phones the callout is shorter ("Nearest: Cake 0.767").
- **Colours.** Recipe pins are orange, kitchen-tip pins violet, and the question's pin blue. The three violet lines join the question to its three nearest chunks.
- **Labels.** Labels that would overlap are hidden until there is room.
- **Scrolling.** Plain mouse-wheel scrolling keeps scrolling the page; the model shows a short hint instead of zooming.
- **Keyboard.** Tab to the model, then use the arrow keys, + and -, and Escape. The "Go to a part" list gives every part's card without a mouse.
- **Reduced motion.** If the reader has "reduce motion" turned on, the dots start paused and the camera jumps instead of flying.

## What is real and what is illustrative

The positions and numbers come from running `content/rag/lesson5/lesson-05.ipynb` with all-MiniLM-L6-v2, FAISS and Chroma:

- **Pin positions:** a 3D PCA of the 384-number embeddings of the seven chunks and the question. The three directions keep 37%, 19% and 15% of the variation, 70% in all.
- **Nearest-chunk lines and scores**, from FAISS (cosine similarity, using all 384 numbers):
  - Chocolate Cake: 0.767;
  - Storing chocolate cake: 0.664;
  - Fan ovens: 0.495.
- **Chroma distances** for the same question: 0.233, 0.336 and 0.505 (distance = 1 − similarity).
- **Storage:** 7 vectors × 384 numbers × 4 bytes = 10,752 bytes, about 1.54 GB per million chunks.

The PCA map is a picture of the vectors, not the search itself. Distances on the map are only roughly right, because 30% of the variation is left out. The search uses all 384 numbers, and the cards say so.

What is fictional or illustrative:
- **Fictional, as the lesson says:** the company, its recipe guide, web page and kitchen FAQ.
- **Illustrative:** the shapes, icons, colours, layout, the scale of the map and the speed of the moving dots.

## Tested

Headless Chrome, 77 automated checks, all passing.

**Layout**, at 320, 390, 768 and 1200px wide, in the starting view, with a part selected, with the Query filter on, zoomed in, and turned. In every case there was:
- no label outside the model;
- no overlapping labels;
- no label under the buttons;
- no text under 12px;
- no page overflow;
- no console errors.

All 16 labels (13 parts and 3 platforms) show in the starting view at 390px and wider. At 320px the "Vector databases" platform label waits for room; FAISS and Chroma stay labelled.

**Interactions:**
- moving dots, and Pause and Play;
- dragging to turn;
- plain scrolling, where the page scrolls and the hint shows;
- Ctrl + scroll;
- the zoom buttons, double-click and Reset view;
- clicking Chroma, "Go to a part", Escape and the close button;
- the stage filters;
- the arrow and + keys;
- two copies on one page;
- resizing between the wide and phone layouts;
- pausing when scrolled off screen;
- "reduce motion";
- a browser with WebGL turned off.

Touch gestures were not tested on a real phone. Please try it once on a phone, and in Safari and Firefox.

## Changing it

Edit the files in `src/`: `scene.js` builds the 3D scene, the platforms and the pins (the `PCA` table holds each pin's position and `NEAREST` the three nearest chunks), and `element.js` holds the text, labels, controls and camera. Then rebuild with Node.js 18 or newer, from this folder:

```
npm install --no-save three@0.160.0 esbuild@0.28.2
node build.mjs
```

`node_modules` is already ignored by the repository's `.gitignore`. three.js is MIT-licensed.
