# LLM Fundamentals, Lesson 4: Self-Attention and Multi-Head Attention

This folder contains the two visual pieces for Lesson 4 of the LLM Fundamentals course:

- **The step-through animation** (this folder): ten steps that follow the lesson from the question of what "it" refers to, through the calculation of attention, to multi-head attention. It is a self-contained web component with the same player, styles and controls as the animations for Lessons 1 to 3; the player and `BASE_CSS` are unchanged.
- **The interactive 3D model** (`3d-model/`): the attention weights of GPT-2 Small for the lesson's sentence. See `3d-model/README.md`.

| File | Description |
|---|---|
| `llm-attention.js` | The animation, defined as the `<agenticed-llm-attention>` element |
| `preview.html` | A test page that can be opened directly in a browser |
| `README.md` | This file |
| `3d-model/` | The interactive 3D model and its source |

## Embedding the animation in a course page

Add the following two lines where the animation should appear:

```html
<script src="/animations/llm-fundamentals/lesson-4/llm-attention.js" defer></script>
<agenticed-llm-attention></agenticed-llm-attention>
```

`content/llm-fundamentals/lesson-04.md` marks the place, at the end of Section 4.1:

```
<!-- ANIMATION: <agenticed-llm-attention></agenticed-llm-attention> -->
```

- **Paths.** The path above works on the live site. When a page is opened locally from the file system, use a path relative to that page.
- **Style isolation.** The animation renders inside a Shadow DOM, so `site.css` does not affect it and its styles do not affect the page.
- **Sizing.** The animation fills the width of its container. Below approximately 680 px it switches to a vertical layout designed for phones. Do not give it a fixed height or place it in an iframe.
- **Spacing.** The element has a margin of 28 px above and below. To change it, style the element directly, for example `agenticed-llm-attention { margin: 40px 0; }`.
- **Fonts.** The animation uses Outfit and Inter, and loads them from Google Fonts if the page has not already done so.
- **File size.** About 326 KB, or about 33 KB when the server compresses it.

## Learner interaction

- The animation has ten steps, each with a caption. **Back** and **Next** move one step; **Play** advances through all steps automatically.
- The progress bar is divided into four phases: why tokens need attention (steps 1 and 2), computing attention (steps 3 to 5), the causal mask (steps 6 and 7), and attention in GPT-2 (steps 8 to 10). Selecting a segment moves to that step.
- The left and right arrow keys move between steps, and the Space bar starts or pauses playback.
- When the reader's system requests reduced motion, each step appears without animation.

| Step | Title | Lesson section | Content |
|---|---|---|---|
| 1 | What does "it" refer to? | 4.1 | The sentence, its two candidate nouns, and the effect of the last word |
| 2 | Query, key and value | 4.2 | One vector of 768 numbers projected to three vectors of 64 |
| 3 | Step 1: the scores | 4.3 | The dot product of the query with each key |
| 4 | Steps 2 and 3: scale, then softmax | 4.3 | From scores to attention weights |
| 5 | Step 4: the weighted sum | 4.3 | The output (1.70, 1.95), also shown as a point between the values |
| 6 | No access to later tokens | 4.4 | The causal mask for all 13 tokens |
| 7 | A test: change the last word | 4.4 | "big" replaced with "small": the weights from "it" do not change |
| 8 | A real attention head | 4.5 | The heatmap of block 5, head 4 |
| 9 | Different heads, different patterns | 4.6 | The six heads of Table 4.5 |
| 10 | Twelve heads, one output | 4.6 | 12 heads of 64 numbers, joined and projected to 768 |

## Real and illustrative content

- **Worked example (steps 3 to 5)** is that of the lesson and the companion notebook. It uses small vectors chosen for the purpose, not values from a model.
- **Attention weights (steps 7 to 9)** were computed with GPT-2 Small (`openai-community/gpt2`) for the sentence "The trophy didn't fit in the suitcase because it was too big". The largest change in step 7 covers all 144 heads.
- **Dimensions (steps 2 and 10)** are those of GPT-2 Small.
- **Illustrative, and labelled as such on screen:** the shades of the vector cells in step 2.

## Testing

Tested in headless Chrome with the real Inter and Outfit fonts, at widths of 320, 390, 768 and 1200 px, on every step: no text outside the drawing, no overlapping text, the Back and Next buttons in the same place on all ten steps (within 1 px at 320 px), no page overflow and no console errors. (The automatic check also lists the slanted column names of the two grids, because their bounding boxes intersect; the names themselves do not touch.) Screenshots of all ten steps were reviewed in both layouts.

At 320 px the drawing scales down, and the smallest text is about 11 px. The animation has not been tested in Safari or Firefox; please check it once in each.

## Creating another animation with the same player

Follow the steps in `animations/RAG/Lecture 1/README.md`: copy this file, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` unchanged.
