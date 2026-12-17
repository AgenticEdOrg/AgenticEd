# RAG, Lesson 1: interactive 3D model of the RAG system

This folder holds the Lesson 1 worked example as an interactive 3D model, built as a web component. It drops into any page with two lines. Readers can turn it, zoom in on any part, select a part to see what it receives and produces, and watch dots move along every connection to follow the data.

| File | What it is |
|---|---|
| `rag-lesson1-3d-model.js` | The interactive model: the `<agenticed-rag-3d-model>` tag. One self-contained file, with three.js bundled in |
| `preview.html` | A test page. Open it in your browser to see the model in a lesson column and in a narrow column |
| `rag-lesson1-3d-model-preview.jpg` | A still picture of the model. Shown automatically if a browser cannot run WebGL, so keep it next to the .js file |
| `rag-lesson1-3d-model.glb` | The same scene as a plain 3D file, for Spline, Blender or other 3D tools (not used by the web page) |
| `src/scene.js`, `src/element.js`, `src/banner.txt` | The readable source of the .js file |
| `build.mjs` | Rebuilds the .js file from `src/` |
| `README.md` | This file |

## Connecting it to the website

Put these two lines where the model should appear:

```html
<script src="/animations/RAG/lesson-1/3d-model/rag-lesson1-3d-model.js" defer></script>
<agenticed-rag-3d-model></agenticed-rag-3d-model>
```

A few things to know:

- **Paths.** The path above works on the live site. In a page at the root of the site, such as `rag-lesson-01.html`, you can also write `animations/RAG/lesson-1/3d-model/rag-lesson1-3d-model.js`. If you open a page by double-clicking it on your laptop, use a path relative to that page.
- **One script per page.** Load the script once, even if you put the tag on the page more than once.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of its column. Wider than about 600px it is a 16:9 stage with the workflow running left to right; narrower, it becomes a 3:4 stage turned so the workflow runs top to bottom. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag, for example `agenticed-rag-3d-model { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.
- **Loading.** The file is about 535 KB, or about 140 KB when the server compresses it. The 3D scene is only built when the reader scrolls near it, and it stops drawing when it is off screen.
- **No WebGL.** If a browser cannot run WebGL, the model shows `rag-lesson1-3d-model-preview.jpg` and a short note instead.

### Where it goes in Lesson 1

The lesson text, `content/rag/lesson1/rag-lesson-01.md`, now has a placeholder at the end of section 1.4 (Worked example), after the final answer, with its caption as Figure 1.3:

```
<!-- 3D MODEL: <agenticed-rag-3d-model></agenticed-rag-3d-model> -->
```

The live page `rag-lesson-01.html` still has the older Lakeview school-policy version of Lesson 1, so the model has not been added there: the recipe model would not match that text. When the page is rebuilt from `rag-lesson-01.md`, add the model in section 1.4 like this, in the same style as the page's other sections:

```html
<section id="model-3d" data-toc="Explore in 3D">
  <p class="sec-n">Interactive</p>
  <h2>Explore the whole system in 3D</h2>
  <p>Drag to turn the model, zoom in on any part, and select a part to see what it receives and produces.</p>
  <agenticed-rag-3d-model></agenticed-rag-3d-model>
</section>
```

and add the script once, next to the page's other scripts before `</body>`:

```html
<script src="animations/RAG/lesson-1/3d-model/rag-lesson1-3d-model.js" defer></script>
```

The page's `<style>` block can also get `agenticed-rag-3d-model{display:block;}`, as it already has for the animation, so space is kept for the model before its script loads.

## How it works for the reader

| To do this | Mouse and keyboard | Touch |
|---|---|---|
| Turn the model | Drag, or the arrow keys | Drag sideways (dragging up and down scrolls the page) |
| Zoom | The zoom buttons, Ctrl + scroll, double-click, or the + and - keys | Pinch, or the zoom buttons |
| Move around | Right-drag | Two-finger drag |
| Learn about a part | Click it, or choose it in "Go to a part" | Tap it |
| Show one workflow | Whole system, Indexing or Query (top left) | The same |
| Stop or start the moving dots | Pause flow / Play flow | The same |
| Go back to the start | Reset view (bottom right) | The same |

- Plain mouse-wheel scrolling keeps scrolling the page; the model shows a short hint instead of zooming, so it never traps the reader.
- Selecting a part flies the camera to it and opens a card with what the part does, what it receives and what it produces. Escape or the close button closes the card.
- When zoomed out, each part shows a short label (the lesson's step names: Text extraction, Cleaning, Chunking, Retrieval, Augmentation and so on). Zoom in and the full names and a second line appear. Labels that would overlap are hidden until there is room.
- The question and the answer are shown as speech cards. On a phone the answer card appears when you zoom in or select Answer, so it does not hide the model.
- The Indexing and Query buttons fade the other workflow. The embedding model and the vector database stay visible in both, because both workflows share them.
- Keyboard: Tab to the model, then use the arrow keys, + and -, and Escape. The "Go to a part" list gives every part's card without a mouse.
- If the reader has "reduce motion" turned on, the dots start paused and the camera jumps instead of flying.

## What is real and what is illustrative

- **Real:** the similarity scores in the Similarity search card (chocolate cake 0.767, pizza 0.242, burger 0.121, pasta 0.069) are cosine similarities from all-MiniLM-L6-v2, the same numbers as the Lesson 1 animation and `content/rag/lesson1/lesson-01.ipynb`. The 384 numbers per vector and the final answer match the lesson.
- **Fictional, as the lesson says:** the recipe guide and its contents.
- **Illustrative:** the shapes, icons, colours, layout and the speed of the moving dots.

## Tested

Headless Chrome at 320, 390, 768 and 1200px wide: the starting view, a selected part, the Query filter, zoomed in and turned. Checked on every one: no label outside the model, no overlapping labels, no label under the buttons, no text under 12px, no page overflow, no console errors. Also tested: dragging to turn, plain scrolling (the page scrolls and the hint shows), Ctrl + scroll, the zoom buttons, double-click, Reset view, clicking a part, "Go to a part", Escape and the close button, the Indexing and Query filters, the arrow and + keys, Pause and Play, two copies on one page, resizing between the wide and phone layouts, pausing when scrolled off screen, "reduce motion", and a browser with WebGL turned off. Touch gestures were not tested on a real phone; please try it once on a phone, and in Safari and Firefox.

## Changing it

Edit the files in `src/` (`scene.js` builds the 3D scene, `element.js` holds the text, labels, controls and camera), then rebuild with Node.js 18 or newer, from this folder:

```
npm install --no-save three@0.160.0 esbuild@0.28.2
node build.mjs
```

`node_modules` is already ignored by the repository's `.gitignore`. three.js is MIT-licensed.
