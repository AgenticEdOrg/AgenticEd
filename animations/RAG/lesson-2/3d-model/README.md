# RAG, Lesson 2: interactive 3D model of the RAG architecture

This folder holds the Lesson 2 architecture as an interactive 3D model, built as a web component. It drops into any page with two lines. The six components stand on coloured platforms for the stage that uses them: the indexing stage at the back, the query-answering stage at the front, and the embedding model and vector database on a shared platform between them. Readers can turn it, zoom in, select a component to see what it receives and produces in the recipe example, and watch dots move along every connection.

It uses the same engine, controls and style as the Lesson 1 model (`animations/RAG/lesson-1/3d-model/`), so readers who used one will know the other.

| File | What it is |
|---|---|
| `rag-lesson2-3d-model.js` | The interactive model: the `<agenticed-rag-architecture-3d>` tag. One self-contained file, with three.js bundled in |
| `preview.html` | A test page. Open it in your browser to see the model in a lesson column and in a narrow column |
| `rag-lesson2-3d-model-preview.jpg` | A still picture of the model. Shown automatically if a browser cannot run WebGL, so keep it next to the .js file |
| `rag-lesson2-3d-model.glb` | The same scene as a plain 3D file, for Spline, Blender or other 3D tools (not used by the web page) |
| `src/scene.js`, `src/element.js`, `src/banner.txt` | The readable source of the .js file |
| `build.mjs` | Rebuilds the .js file from `src/` |
| `README.md` | This file |

## Connecting it to the website

Put these two lines where the model should appear:

```html
<script src="/animations/RAG/lesson-2/3d-model/rag-lesson2-3d-model.js" defer></script>
<agenticed-rag-architecture-3d></agenticed-rag-architecture-3d>
```

A few things to know:

- **Paths.** The path above works on the live site. In a page at the root of the site, such as a future `rag-lesson-02.html`, you can also write `animations/RAG/lesson-2/3d-model/rag-lesson2-3d-model.js`. If you open a page by double-clicking it on your laptop, use a path relative to that page.
- **Its own tag.** The tag is different from the Lesson 1 model's (`agenticed-rag-3d-model`), so both models can be on the same page.
- **One script per page.** Load the script once, even if you put the tag on the page more than once.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of its column. Wider than about 600px it is a 16:9 stage; narrower, it becomes a 3:4 stage turned so the stages run top to bottom. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag, for example `agenticed-rag-architecture-3d { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.
- **Loading.** The file is about 540 KB, or about 140 KB when the server compresses it. The 3D scene is only built when the reader scrolls near it, and it stops drawing when it is off screen.
- **No WebGL.** If a browser cannot run WebGL, the model shows `rag-lesson2-3d-model-preview.jpg` and a short note instead.

### Where it goes in Lesson 2

The lesson text, `content/rag/lesson2/rag-lesson-02.md`, has a placeholder at the end of section 2.4 (Tracing a query through the pipeline), with its caption as Figure 2.2:

```
<!-- 3D MODEL: <agenticed-rag-architecture-3d></agenticed-rag-architecture-3d> -->
```

When a `rag-lesson-02.html` page is built from the lesson, add the model there in the same style as `rag-lesson-01.html`:

```html
<section id="model-3d" data-toc="Explore in 3D">
  <p class="sec-n">Interactive</p>
  <h2>Explore the architecture in 3D</h2>
  <p>Drag to turn the model, zoom in on any part, and select a component to see what it receives and produces.</p>
  <agenticed-rag-architecture-3d></agenticed-rag-architecture-3d>
</section>
```

and add the script once, next to the page's other scripts before `</body>`:

```html
<script src="animations/RAG/lesson-2/3d-model/rag-lesson2-3d-model.js" defer></script>
```

The page's `<style>` block can also get `agenticed-rag-architecture-3d{display:block;}`, so space is kept for the model before its script loads.

## How it works for the reader

| To do this | Mouse and keyboard | Touch |
|---|---|---|
| Turn the model | Drag, or the arrow keys | Drag sideways (dragging up and down scrolls the page) |
| Zoom | The zoom buttons, Ctrl + scroll, double-click, or the + and - keys | Pinch, or the zoom buttons |
| Move around | Right-drag | Two-finger drag |
| Learn about a part | Click it, or choose it in "Go to a part" | Tap it |
| Show one stage | Whole system, Indexing or Query answering (top left) | The same (the last button reads "Query" on phones) |
| Stop or start the moving dots | Pause flow / Play flow | The same |
| Go back to the start | Reset view (bottom right) | The same |

- **The stages.** Each stage has its own platform and a label: "Indexing stage", "Shared" and "Query-answering stage". Zoom in and each label adds a second line, such as "before questions are asked". On very narrow screens the labels drop the word "stage".
- **The parts list.** "Go to a part" numbers the six components 1 to 6 in the order of the lesson (document loader, text splitter, embedding model, vector database, retriever, LLM). It also lists the source document, the user, the prompt template and the answer, which are not components.
- **Cards.** Selecting a part flies the camera to it and opens a card with what it does, what it receives and what it produces, using the lesson's numbers. Escape or the close button closes the card.
- **Callouts.** The question and the answer are shown as speech cards. Zoom in and the retriever also shows "Returned: Chocolate Cake, 0.767". On a phone the answer card appears when you zoom in or select Answer, so it does not hide the model.
- **Filters.** The Indexing and Query answering buttons fade the other stage and its platform. The embedding model and the vector database stay visible in both, because both stages share them.
- **Labels.** Labels that would overlap are hidden until there is room.
- **Scrolling.** Plain mouse-wheel scrolling keeps scrolling the page; the model shows a short hint instead of zooming, so it never traps the reader.
- **Keyboard.** Tab to the model, then use the arrow keys, + and -, and Escape. The "Go to a part" list gives every part's card without a mouse.
- **Reduced motion.** If the reader has "reduce motion" turned on, the dots start paused and the camera jumps instead of flying.

## What is real and what is illustrative

- **Real:** the numbers in the cards are computed with all-MiniLM-L6-v2, the same as the Lesson 2 animation and `content/rag/lesson2/lesson-02.ipynb`:
  - the similarity scores (chocolate cake 0.767, pizza 0.242, burger 0.121, pasta 0.069);
  - the chunk lengths (66, 53, 50 and 86 tokens);
  - the 384 numbers per vector.
- **The lesson's choices:** the retriever settings, k = 2 and a minimum score of 0.4.
- **Fictional, as the lesson says:** the recipe guide and its contents.
- **Illustrative:** the shapes, icons, colours, layout and the speed of the moving dots. The platforms group the parts by stage; they are not physical parts of a RAG system.

## Tested

Headless Chrome, 77 automated checks, all passing.

- **Layout, at 320, 390, 768 and 1200px wide:** checked in the starting view, with a part selected, with the Query answering filter on, zoomed in, and turned. In every case there was no label outside the model, no overlapping labels, no label under the buttons, no text under 12px, no page overflow and no console errors. All 13 labels (10 parts and 3 stages) show in the starting view at every width.
- **Interactions:**
  - moving dots, and Pause and Play;
  - dragging to turn;
  - plain scrolling (the page scrolls and the hint shows), and Ctrl + scroll;
  - the zoom buttons, double-click, and Reset view;
  - clicking the LLM, "Go to a part", Escape and the close button;
  - the Indexing and Query answering filters;
  - the arrow and + keys;
  - two copies on one page;
  - resizing between the wide and phone layouts;
  - pausing when scrolled off screen;
  - "reduce motion";
  - a browser with WebGL turned off.

Touch gestures were not tested on a real phone. Please try it once on a phone, and in Safari and Firefox.

## Changing it

Edit the files in `src/`: `scene.js` builds the 3D scene and the stage platforms, and `element.js` holds the text, labels, controls and camera. Then rebuild with Node.js 18 or newer, from this folder:

```
npm install --no-save three@0.160.0 esbuild@0.28.2
node build.mjs
```

`node_modules` is already ignored by the repository's `.gitignore`. three.js is MIT-licensed.
