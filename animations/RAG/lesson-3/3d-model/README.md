# RAG, Lesson 3: interactive 3D model of document loading and preprocessing

This folder holds the Lesson 3 example as an interactive 3D model, built as a web component. It drops into any page with two lines.

The model shows every component the lesson uses:
- the three sources: `Food_Recipe_Guide.pdf`, `pancakes.html` and `Kitchen_FAQ.md`;
- their three loaders;
- the Inspect, Clean and Add metadata steps;
- a bin for the leftovers that cleaning removes;
- the three clean documents, and the text splitter they go to next (Lesson 4).

Coloured platforms group the parts into "Load and extract", "Prepare" and "Ready for Lesson 4". Readers can turn the model, zoom in, select a part to see what it receives and produces, show the path of one format, and watch dots move along every connection.

It uses the same engine, controls and style as the Lesson 1 and Lesson 2 models.

| File | What it is |
|---|---|
| `rag-lesson3-3d-model.js` | The interactive model: the `<agenticed-rag-preprocessing-3d>` tag. One self-contained file, with three.js bundled in |
| `preview.html` | A test page. Open it in your browser to see the model in a lesson column and in a narrow column |
| `rag-lesson3-3d-model-preview.jpg` | A still picture of the model. Shown automatically if a browser cannot run WebGL, so keep it next to the .js file |
| `rag-lesson3-3d-model.glb` | The same scene as a plain 3D file, for Spline, Blender or other 3D tools (not used by the web page) |
| `src/scene.js`, `src/element.js`, `src/banner.txt` | The readable source of the .js file |
| `build.mjs` | Rebuilds the .js file from `src/` |
| `README.md` | This file |

## Connecting it to the website

Put these two lines where the model should appear:

```html
<script src="/animations/RAG/lesson-3/3d-model/rag-lesson3-3d-model.js" defer></script>
<agenticed-rag-preprocessing-3d></agenticed-rag-preprocessing-3d>
```

A few things to know:

- **Paths.** The path above works on the live site. In a page at the root of the site, such as a future `rag-lesson-03.html`, you can also write `animations/RAG/lesson-3/3d-model/rag-lesson3-3d-model.js`. If you open a page by double-clicking it on your laptop, use a path relative to that page.
- **Its own tag.** The tag is different from the Lesson 1 and Lesson 2 models' tags, so all three can be on the same page.
- **One script per page.** Load the script once, even if you put the tag on the page more than once.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of its column. Wider than about 600px it is a 16:9 stage with the pipeline running left to right. Narrower, it becomes a 3:4 stage, turned so the pipeline runs from top to bottom. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag, for example `agenticed-rag-preprocessing-3d { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.
- **Loading.** The file is about 540 KB, or about 140 KB when the server compresses it. The 3D scene is only built when the reader scrolls near it, and it stops drawing when it is off screen.
- **No WebGL.** If a browser cannot run WebGL, the model shows `rag-lesson3-3d-model-preview.jpg` and a short note instead.

### Where it goes in Lesson 3

The lesson text, `content/rag/lesson3/rag-lesson-03.md`, has a placeholder in section 3.7 (Worked example), with its caption as Figure 3.2:

```
<!-- 3D MODEL: <agenticed-rag-preprocessing-3d></agenticed-rag-preprocessing-3d> -->
```

When a `rag-lesson-03.html` page is built from the lesson, add the model there in the same style as `rag-lesson-01.html`:

```html
<section id="model-3d" data-toc="Explore in 3D">
  <p class="sec-n">Interactive</p>
  <h2>Explore document loading in 3D</h2>
  <p>Drag to turn the model, zoom in on any part, and select a part to see what it receives and produces.</p>
  <agenticed-rag-preprocessing-3d></agenticed-rag-preprocessing-3d>
</section>
```

and add the script once, next to the page's other scripts before `</body>`:

```html
<script src="animations/RAG/lesson-3/3d-model/rag-lesson3-3d-model.js" defer></script>
```

The page's `<style>` block can also get `agenticed-rag-preprocessing-3d{display:block;}`, so space is kept for the model before its script loads.

## How it works for the reader

| To do this | Mouse and keyboard | Touch |
|---|---|---|
| Turn the model | Drag, or the arrow keys | Drag sideways (dragging up and down scrolls the page) |
| Zoom | The zoom buttons, Ctrl + scroll, double-click, or the + and - keys | Pinch, or the zoom buttons |
| Move around | Right-drag | Two-finger drag |
| Learn about a part | Click it, or choose it in "Go to a part" | Tap it |
| Follow one format | Whole pipeline, PDF, Web page or Markdown (top left) | The same (the buttons read All, PDF, Web and MD on phones) |
| Stop or start the moving dots | Pause flow / Play flow | The same |
| Go back to the start | Reset view (bottom right) | The same |

- **Format buttons.** The PDF, Web page and Markdown buttons fade the other two formats' source, loader and connections. The shared steps (Inspect, Clean, Add metadata, the leftovers bin, the documents and the text splitter) stay visible, because every document passes through them.
- **Cards.** Selecting a part flies the camera to it and opens a card with what it does, what it receives and what it produces, using the numbers from the lesson notebook. Escape or the close button closes the card.
- **Callouts.** "3 clean documents" is shown next to the documents. Zoom in and two more appear: the text exactly as extracted from the PDF ("…30–35 min- / utes … Page 2 of 2"), and what the leftovers bin holds.
- **Labels.**
  - Zoom in and the full names and a second line appear.
  - On phones, the sources and loaders use shorter labels (PDF, Web, MD and Loader).
  - Labels that would overlap are hidden until there is room. At 320px wide, one of the three identical "Loader" labels hides in the starting view.
- **Scrolling.** Plain mouse-wheel scrolling keeps scrolling the page; the model shows a short hint instead of zooming.
- **Keyboard.** Tab to the model, then use the arrow keys, + and -, and Escape. The "Go to a part" list gives every part's card without a mouse.
- **Reduced motion.** If the reader has "reduce motion" turned on, the dots start paused and the camera jumps instead of flying.

## What is real and what is illustrative

The numbers in the cards come from running `content/rag/lesson3/lesson-03.ipynb` on its three example files:
- **The PDF:** 1,048 characters as extracted and 954 after cleaning. Inspection finds 2 page labels, 1 repeated header, 1 broken word and the "ﬂ" ligature. The cleaning rules make 2, 2, 2, 1 and 6 changes.
- **The web page:** 600 characters of text in all, 365 of main content.
- **The Markdown file:** 384 characters as written, 331 after loading.

What is fictional or illustrative:
- **Fictional, as the lesson says:** the three files, their contents and the dates in the metadata.
- **Illustrative:** the shapes, icons, colours, layout and the speed of the moving dots. The platforms group the steps; they are not physical parts of a RAG system.

## Tested

Headless Chrome, 77 automated checks, all passing.

**Layout**, at 320, 390, 768 and 1200px wide, in the starting view, with a part selected, with the Web page filter on, zoomed in, and turned. In every case there was:
- no label outside the model;
- no overlapping labels;
- no label under the buttons;
- no text under 12px;
- no page overflow;
- no console errors.

All 15 labels (12 parts and 3 platforms) show in the starting view from 390px up.

**Interactions:**
- moving dots, and Pause and Play;
- dragging to turn;
- plain scrolling, where the page scrolls and the hint shows;
- Ctrl + scroll;
- the zoom buttons, double-click and Reset view;
- clicking Add metadata, "Go to a part", Escape and the close button;
- the format filters;
- the arrow and + keys;
- two copies on one page;
- resizing between the wide and phone layouts;
- pausing when scrolled off screen;
- "reduce motion";
- a browser with WebGL turned off.

Touch gestures were not tested on a real phone. Please try it once on a phone, and in Safari and Firefox.

## Changing it

Edit the files in `src/`: `scene.js` builds the 3D scene and the platforms, and `element.js` holds the text, labels, controls and camera. Then rebuild with Node.js 18 or newer, from this folder:

```
npm install --no-save three@0.160.0 esbuild@0.28.2
node build.mjs
```

`node_modules` is already ignored by the repository's `.gitignore`. three.js is MIT-licensed.
