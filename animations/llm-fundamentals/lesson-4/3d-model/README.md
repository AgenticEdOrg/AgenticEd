# LLM Fundamentals, Lesson 4: interactive 3D attention model

This folder contains an interactive 3D model of attention weights, built as a web component. It shows the weights that GPT-2 Small computes for "The trophy didn't fit in the suitcase because it was too big". Each row is a token that attends, each column is a token attended to, and the height of each bar is the weight. Readers can select a row or a bar, switch between eight heads, and compare the eight side by side.

| File | Description |
|---|---|
| `llm-attention-3d.js` | The interactive model, defined as the `<agenticed-llm-attention-3d>` element. One self-contained file, with three.js bundled in |
| `preview.html` | A test page that shows the model in a lesson column and in a narrow column |
| `llm-attention-3d-preview.jpg` | A still picture of the model, shown automatically if a browser cannot run WebGL. Keep it next to the .js file |
| `src/element.js`, `src/scene.js`, `src/data.js`, `src/banner.txt` | The readable source of the .js file |
| `build.mjs` | Rebuilds the .js file from `src/` |
| `README.md` | This file |

## Connecting it to the website

Add the following two lines where the model should appear:

```html
<script src="/animations/llm-fundamentals/lesson-4/3d-model/llm-attention-3d.js" defer></script>
<agenticed-llm-attention-3d></agenticed-llm-attention-3d>
```

- **Paths.** The path above works on the live site. When a page is opened locally from the file system, use a path relative to that page.
- **One script per page.** Load the script once, even if the element appears more than once.
- **Style isolation.** The model renders inside a Shadow DOM, so `site.css` does not affect it and its styles do not affect the page.
- **Sizing.** The model fills the width of its column. Wider than about 600 px it is a 16:9 stage with the information card inside it; narrower, it becomes a 5:7 stage with the card below it. Do not give it a fixed height or place it in an iframe.
- **Spacing.** The element has a margin of 28 px above and below. To change it, style the element, for example `agenticed-llm-attention-3d { margin: 40px 0; }`.
- **Fonts.** The model uses Outfit and Inter, and loads them from Google Fonts if the page has not already done so.
- **Loading.** The file is about 561 KB, or about 149 KB when the server compresses it. The 3D scene is built only when the reader scrolls near it, and it stops drawing when it is off screen, or when the flow is paused and nothing is moving.
- **No WebGL.** If a browser cannot run WebGL, the model shows `llm-attention-3d-preview.jpg` and a short note instead.

### Where it goes in Lesson 4

`content/llm-fundamentals/lesson-04.md` has a placeholder at the end of Section 4.6, with its caption as Figure 4.4:

```
<!-- 3D MODEL: <agenticed-llm-attention-3d></agenticed-llm-attention-3d> -->
```

## Reader interaction

| To do this | Mouse and keyboard | Touch |
|---|---|---|
| Turn the model | Drag, or the arrow keys | Drag sideways (dragging up and down scrolls the page) |
| Zoom | The zoom buttons, Ctrl + scroll, or the + and − keys | Pinch, or the zoom buttons |
| See what a token attends to | Click its row or its name, or choose it in "Go to" | Tap it |
| Read one weight | Click a bar | Tap it |
| Change to another head | Choose it in "Go to"; the bars move to their new heights | The same |
| Compare eight heads | Eight heads, then select one to open it | The same |
| Stop or start the flow | Pause flow / Play flow | The same |
| Return to the start | Reset view | The same |

- The card lists the highest weights of the selected token and the number of later tokens that the causal mask excludes.
- Plain mouse-wheel scrolling keeps scrolling the page; the model shows a short hint instead of zooming.
- Keyboard: Tab to the model, then use the arrow keys, + and −, and Escape to close the card. "Go to" reaches every head and every token without a mouse.
- If the reader's system requests reduced motion, the flow starts paused, and the bars and the camera change without moving.

## Exact and illustrative content

- **Exact:** every weight, for all eight heads. The values in `src/data.js` were computed with `openai-community/gpt2`, and are stored to three decimal places. `lesson-04.ipynb` computes the same weights.
- **Bar heights** are proportional to the weights. Weights below about 1% are drawn at a small minimum height so that they remain visible. Masked cells are drawn as flat grey tiles, and have a weight of exactly 0.
- **The moving balls** show the direction in which information passes, from the token attended to towards the token that attends. The volume of each ball is proportional to the weight. Their speed and paths are illustrative.
- **The pattern names** ("The previous token", "Both candidate nouns") describe this sentence only. They are not labels given by the model.

## Testing

Tested in headless Chrome (software WebGL) with the real Inter and Outfit fonts, at widths of 320, 390, 768 and 1200 px. All 21 entries of "Go to" were selected at each width, and the eight-head view and a turned view were checked. In every case there were no labels outside the model, no overlapping labels, no labels under a control, no page overflow and no console errors. The heights of all 169 cells were compared with the data for each of the eight heads. Also tested: selecting a token, a bar, a masked cell and a head by clicking, the change between heads, pausing, Escape, Reset view, the arrow and zoom keys, reduced motion, drawing stopping when paused and when off screen, and a browser with WebGL turned off.

Not tested: touch gestures on a real phone, Safari and Firefox. Please try the model once in each.

## Changing it

Edit the files in `src/` (`scene.js` holds the 3D objects and their motion; `element.js` holds the labels, card, controls and camera; `data.js` holds the weights and the descriptions of the heads), then rebuild with Node.js 18 or newer, from this folder:

```
npm install --no-save three@0.160.0 esbuild@0.28.2
node build.mjs
```

`node_modules` is already ignored by the repository's `.gitignore`. three.js is MIT-licensed.
