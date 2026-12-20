# LLM Fundamentals, Lesson 2: interactive 3D meaning space

This folder contains an interactive 3D model of the sixteen sentence embeddings behind Table 2.4 of Lesson 2, built as a web component. Readers can turn it, zoom in, and select a sentence to see its exact cosine similarity to each of the other fifteen. It follows the conventions of the RAG Lesson 1 3D model (`animations/RAG/lesson-1/3d-model/`).

| File | Description |
|---|---|
| `llm-meaning-space.js` | The interactive model, defined as the `<agenticed-llm-meaning-space>` element. One self-contained file, with three.js bundled in |
| `preview.html` | A test page that shows the model in a lesson column and in a narrow column |
| `meaning-space-preview.jpg` | A still picture of the model, shown automatically if a browser cannot run WebGL. Keep it next to the .js file |
| `src/element.js`, `src/data.js`, `src/banner.txt` | The readable source of the .js file |
| `build.mjs` | Rebuilds the .js file from `src/` |
| `make_data.py` | Rebuilds `src/data.js` from the stored embeddings |
| `README.md` | This file |

## Connecting it to the website

Add the following two lines where the model should appear:

```html
<script src="/animations/llm-fundamentals/lesson-2/3d-model/llm-meaning-space.js" defer></script>
<agenticed-llm-meaning-space></agenticed-llm-meaning-space>
```

- **Paths.** The path above works on the live site. When a page is opened locally from the file system, use a path relative to that page.
- **One script per page.** Load the script once, even if the element appears more than once.
- **Style isolation.** The model renders inside a Shadow DOM, so `site.css` does not affect it and its styles do not affect the page.
- **Sizing.** The model fills the width of its column. Wider than about 600 px it is a 16:9 stage; narrower, it becomes a 3:4 stage with the information card at the bottom. Do not give it a fixed height or place it in an iframe.
- **Spacing.** The element has a margin of 28 px above and below. To change it, style the element, for example `agenticed-llm-meaning-space { margin: 40px 0; }`.
- **Fonts.** The model uses Outfit and Inter, and loads them from Google Fonts if the page has not already done so.
- **Loading.** The file is about 532 KB, or about 139 KB when the server compresses it. The 3D scene is built only when the reader scrolls near it, and it stops drawing when it is off screen or idle.
- **No WebGL.** If a browser cannot run WebGL, the model shows `meaning-space-preview.jpg` and a short note instead.

### Where it goes in Lesson 2

`content/llm-fundamentals/lesson-02.md` has a placeholder in Section 2.9, after the cautions on interpreting similarity scores, with its caption as Figure 2.2:

```
<!-- 3D MODEL: <agenticed-llm-meaning-space></agenticed-llm-meaning-space> -->
```

When the Lesson 2 page is built, add the element there and the script once, next to the page's other scripts before `</body>`.

## Reader interaction

| To do this | Mouse and keyboard | Touch |
|---|---|---|
| Turn the model | Drag, or the arrow keys | Drag sideways (dragging up and down scrolls the page) |
| Zoom | The zoom buttons, Ctrl + scroll, or the + and − keys | Pinch, or the zoom buttons |
| Read about a sentence | Click its point, or choose it in "Go to a sentence" | Tap its point |
| Compare two sentences | With one selected, click another point or a row in the card | The same, by tapping |
| Stop or start the rotation | Pause rotation / Play rotation | The same |
| Return to the start | Reset view | The same |

- Plain mouse-wheel scrolling keeps scrolling the page; the model shows a short hint instead of zooming, so it never traps the reader.
- Selecting a sentence pauses the rotation, moves the camera so that the point lies beside the card, joins it to its three most similar sentences with their scores, and dims the other points. The card lists the similarity to all fifteen other sentences, highest first.
- Comparing a second sentence draws a blue line between the two and shows their score in the card and on the line.
- Labels that would overlap a control, another label or another point are hidden until there is room; turning or zooming the model reveals them.
- Keyboard: Tab to the model, then use the arrow keys, + and −, and Escape to close the card. "Go to a sentence" and the rows of the card give every score without a mouse.
- If the reader's system requests reduced motion, the model starts without rotating, and the camera jumps instead of flying.

## Real and approximate content

- **Exact:** every similarity score in the card and on the lines is the cosine similarity between the full 384-number all-MiniLM-L6-v2 embeddings stored in `packages/experiment-core/data/embeddings-all-minilm-l6-v2.json`. Selecting "Kitten sleeping" gives 0.558 for "Cat napping" and 0.001 for "Stock market fell", as in Table 2.4.
- **Approximate:** the positions. 384 dimensions cannot be shown exactly in three, so the points are placed by three-dimensional multidimensional scaling of 1 − cosine similarity (scikit-learn, random state 154, the best of 300 starting points). Distances in the model correlate at 0.80 with 1 − cosine similarity, and 15 of the 16 sentences have their true nearest neighbour as their nearest point. The exception, "Dogs need a walk every day.", has no similar sentence in the set (its highest score is 0.165). Principal component analysis was considered and rejected: its first three components keep only 36% of the variation. The note under the model states that positions are approximate and scores exact.
- **Topic colours and the seven topic links** come from the `topic` field of the stored data. A link joins two sentences on the same topic that are each other's nearest neighbours.
- **Illustrative:** the floor, glows, colours, drop lines and rotation speed.

## Testing

Tested in headless Chrome (software WebGL) with the real Inter and Outfit fonts, at widths of 320, 390, 768 and 1200 px: the starting view while rotating, a sentence selected by clicking its point, a second sentence compared, and the model turned and zoomed with the keyboard. Checked on every one: no label outside the model, no overlapping labels, no label under a control, no text under 12 px, no page overflow and no console errors. Also tested: Pause and Play rotation, Escape, Reset view, reduced motion, two copies on one page (the second starts only when scrolled near), drawing stopping when off screen, resizing between the wide and phone layouts, and a browser with WebGL turned off. Touch gestures were not tested on a real phone; please try the model once on a phone, and in Safari and Firefox.

## Changing it

Edit the files in `src/` (`element.js` holds the scene, text, labels, controls and camera; `data.js` is generated), then rebuild with Node.js 18 or newer, from this folder:

```
npm install --no-save three@0.160.0 esbuild@0.28.2
node build.mjs
```

To regenerate `src/data.js` after the stored embeddings change, run `python make_data.py` (needs `numpy` and `scikit-learn`), then rebuild. `node_modules` is already ignored by the repository's `.gitignore`. three.js is MIT-licensed.
