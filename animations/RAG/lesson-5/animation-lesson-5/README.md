# RAG, Lesson 5: embeddings and vector databases

This folder holds one animation, built as a web component. It drops into any page with two lines and looks the same everywhere. It was built from the Lesson 1 animation, so it uses the same player, styles and controls (the player and `BASE_CSS` are byte-for-byte the same).

| File | What it is |
|---|---|
| `rag-lesson5-animation.js` | The animation: the `<agenticed-rag-embeddings>` tag |
| `preview.html` | A test page. Open it directly in your browser |
| `README.md` | This file |

## Embedding it in a course page

Put these two lines where the animation should appear:

```html
<script src="/animations/RAG/lesson-5/animation-lesson-5/rag-lesson5-animation.js" defer></script>
<agenticed-rag-embeddings></agenticed-rag-embeddings>
```

A few things to know:

- **The tag matches the lesson.** The tag matches the placeholder for Figure 5.1 in `content/rag/lesson5/rag-lesson-05.md`, in section 5.4. It is different from the other lessons' tags, so several animations can be on one page.
- **Paths.** The path above works on the live site. If you open a page by double-clicking it on your laptop, use a relative path instead, for example `../animations/RAG/lesson-5/animation-lesson-5/rag-lesson5-animation.js`.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of the column you put it in. Below about 680px wide it switches to a tall drawing made for phones. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag itself, for example `agenticed-rag-embeddings { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.

## How it works for the learner

- Eight steps, one caption each. **Back** and **Next** move one step, and **Play** runs through them.
- The bar under the drawing shows progress, in three groups: embeddings, vector databases, and FAISS and Chroma. Clicking a segment jumps to that step.
- The left and right arrow keys also move between steps, and Space plays or pauses.
- If the reader has "reduce motion" turned on, each step appears without moving.

| Step | Title | What it shows |
|---|---|---|
| 1 | Text becomes numbers | The question, the embedding model, and its vector: the first 8 of 384 numbers as shades |
| 2 | Similar meaning, close vectors | Five sentences compared with the cake question (0.844, 0.646, 0.560, 0.385, 0.041) |
| 3 | Measuring closeness | The angle between two vectors, and cosine similarity, dot product, Euclidean distance and cosine distance |
| 4 | A map of meaning | The 7 chunks and the question on a flat PCA map, with the warning that the map keeps only 55% of the variation |
| 5 | Why a vector database? | A record (id, vector, text, metadata), the five operations, and the storage sizes |
| 6 | Exact or approximate | Exact search against every point, and approximate search following links between neighbours |
| 7 | FAISS | `index.search` returning positions and scores: 0.767, 0.664, 0.495 |
| 8 | Chroma | `collection.query` returning distances (0.233, 0.336, 0.505), and a filtered search |

## What is real and what is illustrative

All numbers come from running `content/rag/lesson5/lesson-05.ipynb` with all-MiniLM-L6-v2:

- **The embedding (step 1):** the first 8 of the 384 numbers for the cake question (0.054, 0.028, 0.025, 0.016, …) and its length of 1.
- **Similarities (steps 2 and 3):** the five sentence scores, and, for the cocoa sponge sentence, a cosine similarity and dot product of 0.646, a Euclidean distance of 0.841 and a cosine distance of 0.354.
- **The map (step 4):** the PCA positions of the 7 chunks and the question; the map keeps 55% of the variation.
- **Storage (step 5):** 7 × 384 × 4 = 10,752 bytes; a million chunks, about 1.5 GB (calculated).
- **Search results (steps 7 and 8):** the FAISS scores, the Chroma distances, and the results with the "kitchen tips" filter.
- **Illustrative, and labelled on screen:**
  - the angle drawing in step 3, a flat sketch of 384 dimensions;
  - the 16 random points and the links between them in step 6.
- **Fictional, as the lesson says:** the company's documents.

## Tested

Headless Chrome at 320, 390, 768 and 1200px wide, on every step and on both copies in `preview.html` (with `site.css` and `lesson.css`). Every check passed:

- no text outside the drawing;
- no overlapping text, and no text crossing shapes;
- no text under 12px;
- no page overflow and no console errors;
- the buttons stay in place between steps.

Also tested:

- the keyboard, Play and Pause;
- clicking the progress bar, and Start again;
- the moving dots in both drawings;
- resizing between the wide and tall layouts;
- two copies on one page;
- "reduce motion".

Please also try it once in Safari and Firefox.

## Making another animation the same way

Copy `rag-lesson5-animation.js` into the new lesson's folder, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` as they are.
