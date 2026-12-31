# LLM Fundamentals, Lesson 3: interactive 3D transformer

This folder contains an interactive 3D model of GPT-2 Small, built as a web component. The eight tokens of the lesson's prompt, "Write a short birthday message for my grandma", pass through the 12 transformer blocks together. Readers can turn the model, select any part to read about it, and open a block to see inside.

| File | Description |
|---|---|
| `llm-transformer-3d.js` | The interactive model, defined as the `<agenticed-llm-transformer-3d>` element. One self-contained file, with three.js bundled in |
| `preview.html` | A test page that shows the model in a lesson column and in a narrow column |
| `llm-transformer-3d-preview.jpg` | A still picture of the model, shown automatically if a browser cannot run WebGL. Keep it next to the .js file |
| `src/element.js`, `src/scene.js`, `src/data.js`, `src/banner.txt` | The readable source of the .js file |
| `build.mjs` | Rebuilds the .js file from `src/` |
| `README.md` | This file |

## Connecting it to the website

Add the following two lines where the model should appear:

```html
<script src="/animations/llm-fundamentals/lesson-3/3d-model/llm-transformer-3d.js" defer></script>
<agenticed-llm-transformer-3d></agenticed-llm-transformer-3d>
```

- **Paths.** The path above works on the live site. When a page is opened locally from the file system, use a path relative to that page.
- **One script per page.** Load the script once, even if the element appears more than once.
- **Style isolation.** The model renders inside a Shadow DOM, so `site.css` does not affect it and its styles do not affect the page.
- **Sizing.** The model fills the width of its column. Wider than about 600 px it is a 16:9 stage; narrower, it becomes a 5:7 stage in which the data flows from the bottom to the top, with the information card at the bottom. Do not give it a fixed height or place it in an iframe.
- **Spacing.** The element has a margin of 28 px above and below. To change it, style the element, for example `agenticed-llm-transformer-3d { margin: 40px 0; }`.
- **Fonts.** The model uses Outfit and Inter, and loads them from Google Fonts if the page has not already done so.
- **Loading.** The file is about 572 KB, or about 152 KB when the server compresses it. The 3D scene is built only when the reader scrolls near it, and it stops drawing when it is off screen, or when the flow is paused and nothing is moving.
- **No WebGL.** If a browser cannot run WebGL, the model shows `llm-transformer-3d-preview.jpg` and a short note instead.

### Where it goes in Lesson 3

`content/llm-fundamentals/lesson-03.md` has a placeholder at the end of Section 3.9, with its caption as Figure 3.3:

```
<!-- 3D MODEL: <agenticed-llm-transformer-3d></agenticed-llm-transformer-3d> -->
```

## Reader interaction

| To do this | Mouse and keyboard | Touch |
|---|---|---|
| Turn the model | Drag, or the arrow keys | Drag sideways (dragging up and down scrolls the page) |
| Zoom | The zoom buttons, Ctrl + scroll, or the + and − keys | Pinch, or the zoom buttons |
| Read about a part | Click it, or choose it in "Go to a part" | Tap it |
| Open a block | Inside a block, or select a block and choose "Look inside this block" | The same |
| See what a token can attend to | Open a block, then choose a token in "Go to a part" | The same |
| Stop or start the flow | Pause flow / Play flow | The same |
| Return to the start | Reset view | The same |

- Plain mouse-wheel scrolling keeps scrolling the page; the model shows a short hint instead of zooming.
- The card for each part states what the part does, what it receives, what it produces and how many parameters it has.
- Selecting a token gives its token ID and position, highlights its path through the model, and redraws the arcs on self-attention from the tokens that it can use.
- Keyboard: Tab to the model, then use the arrow keys, + and −, and Escape to close the card. "Go to a part" reaches every part without a mouse.
- If the reader's system requests reduced motion, the flow starts paused, and the camera jumps instead of flying.

## Exact and illustrative content

- **Exact:** the number and order of the components, the shapes, the token IDs, the positions and the parameter counts. The counts were checked against `GPT2LMHeadModel(GPT2Config())` in the Hugging Face transformers library. They agree with the figures in Lesson 3 and its notebook.
- **Exact:** the arcs on self-attention. Each joins the selected token to one token before it, and the ball marks the token itself. They show which tokens may be used, not how strongly; attention weights are the subject of Lesson 4.
- **To scale:** the side view of each feed-forward unit. Its ends and its middle have heights in the ratio 1 : 4, as 768 : 3,072.
- **Illustrative:** the shades of the vectors (each shown as 8 cells, not 768), the heights and number of the score bars (16 per token, not 50,257), the widening of the output projection, the sizes of the other parts, the colours, and the speed of the flow.

## Testing

Tested in headless Chrome (software WebGL) with the real Inter and Outfit fonts, at widths of 320, 390, 768 and 1200 px. All 33 entries of "Go to a part" were selected at each width, and the block view and the turned view were checked. In every case there were no labels outside the model, no overlapping labels, no labels under a control, no text under 12 px, no page overflow and no console errors. At 320 px, the longest cards scroll. Also tested: selecting a token by clicking it, opening a block by the tab and by the card, pausing, Escape, Reset view, the arrow and zoom keys, reduced motion, drawing stopping when paused and when off screen, and a browser with WebGL turned off.

Not tested: touch gestures on a real phone, Safari and Firefox. Please try the model once in each.

## Changing it

Edit the files in `src/` (`scene.js` holds the 3D objects and their motion; `element.js` holds the labels, card, controls and camera; `data.js` holds the text and figures), then rebuild with Node.js 18 or newer, from this folder:

```
npm install --no-save three@0.160.0 esbuild@0.28.2
node build.mjs
```

`node_modules` is already ignored by the repository's `.gitignore`. three.js is MIT-licensed.
