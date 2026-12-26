# LLM Fundamentals, Lesson 3: Neural Networks and the Transformer Architecture

This folder contains the two visual pieces for Lesson 3 of the LLM Fundamentals course:

- **The step-through animation** (this folder): ten steps that follow the lesson from a single neural network layer to GPT-2 Small. It is a self-contained web component with the same player, styles and controls as the Lesson 2 animation; the player and `BASE_CSS` are unchanged.
- **The interactive 3D model** (`3d-model/`): GPT-2 Small as a model that readers can turn, explore and open. See `3d-model/README.md`.

| File | Description |
|---|---|
| `llm-transformer.js` | The animation, defined as the `<agenticed-llm-transformer>` element |
| `preview.html` | A test page that can be opened directly in a browser |
| `README.md` | This file |
| `3d-model/` | The interactive 3D model and its source |

## Embedding the animation in a course page

Add the following two lines where the animation should appear:

```html
<script src="/animations/llm-fundamentals/lesson-3/llm-transformer.js" defer></script>
<agenticed-llm-transformer></agenticed-llm-transformer>
```

`content/llm-fundamentals/lesson-03.md` marks the place, at the end of Section 3.1:

```
<!-- ANIMATION: <agenticed-llm-transformer></agenticed-llm-transformer> -->
```

- **Paths.** The path above works on the live site. When a page is opened locally from the file system, use a path relative to that page.
- **Style isolation.** The animation renders inside a Shadow DOM, so `site.css` does not affect it and its styles do not affect the page.
- **Sizing.** The animation fills the width of its container. Below approximately 680 px it switches to a vertical layout designed for phones. Do not give it a fixed height or place it in an iframe.
- **Spacing.** The element has a margin of 28 px above and below. To change it, style the element directly, for example `agenticed-llm-transformer { margin: 40px 0; }`.
- **Fonts.** The animation uses Outfit and Inter, and loads them from Google Fonts if the page has not already done so.
- **File size.** About 308 KB, or about 35 KB when the server compresses it.

## Learner interaction

- The animation has ten steps, each with a caption. **Back** and **Next** move one step; **Play** advances through all steps automatically.
- The progress bar is divided into four phases: a neural network layer (steps 1 to 3), the transformer (steps 4 to 7), GPT-2 Small (steps 8 and 9), and why it scaled (step 10). Selecting a segment moves to that step.
- The left and right arrow keys move between steps, and the Space bar starts or pauses playback.
- When the reader's system requests reduced motion, each step appears without animation.

| Step | Title | Lesson section | Content |
|---|---|---|---|
| 1 | What a layer computes | 3.2 | Three neurons turn the input (1, 2) into the output (0, 1, 1.5) |
| 2 | The activation function | 3.2 | The curves of ReLU and GELU |
| 3 | The feed-forward network | 3.3 | Expansion and projection: 768 to 3,072 to 768 in GPT-2 Small |
| 4 | The decoder-only transformer | 3.4 | Token embedding, positional information, transformer blocks, output projection |
| 5 | Positional information | 3.5 | The input vector for " birthday": row 10955 of the token table plus row 3 of the position table |
| 6 | Inside a transformer block | 3.6 | Layer normalisation, self-attention, the feed-forward network and the residual connections |
| 7 | Residual and normalisation | 3.6 | One numerical example of each |
| 8 | The prompt in 12 blocks | 3.7 | The shape 8 × 768 through every block, then 8 × 50,257 |
| 9 | Where the parameters are | 3.8 | The 124,439,808 parameters of GPT-2 Small by component |
| 10 | In order, or all at once | 3.9 | A recurrent layer beside a transformer block |

## Real and illustrative content

- **Worked example (steps 1 and 3)** is that of the lesson and the companion notebook, and was calculated separately.
- **Token IDs** are those of the GPT-2 tokenizer: `Write` 16594, ` a` 257, ` short` 1790, ` birthday` 10955, ` message` 3275, ` for` 329, ` my` 616, ` grandma` 49890.
- **Shapes and parameter counts** were checked against `GPT2LMHeadModel(GPT2Config())` in the Hugging Face transformers library: 124,439,808 in total; 38,597,376 in the token embedding; 786,432 in the position embedding; 7,087,872 in each block.
- **Curves of ReLU and GELU (step 2)** are plotted from their formulas.
- **Illustrative, and labelled as such on screen:** the shades of the vector cells and the heights of the output scores.

## Testing

Tested in headless Chrome with the real Inter and Outfit fonts, at widths of 320, 390, 768 and 1200 px, on every step:

- no text outside the drawing and no overlapping text;
- the Back and Next buttons stay in the same place on all ten steps at 390 px and wider (at 320 px they are 24 px higher on step 1 than on the other steps);
- no page overflow and no console errors.

At 320 px the drawing scales down, and the smallest text is about 11 px. Screenshots of all ten steps were also reviewed in both layouts. The animation has not been tested in Safari or Firefox; please check it once in each.

## Creating another animation with the same player

Follow the steps in `animations/RAG/Lecture 1/README.md`: copy this file, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` unchanged.
