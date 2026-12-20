# RAG, Lesson 2: the components of a RAG system

This folder holds one animation, built as a web component. It drops into any page with two lines and looks the same everywhere. It was built from the Lesson 1 animation, so it uses the same player, styles and controls (the player and `BASE_CSS` are byte-for-byte the same).

| File | What it is |
|---|---|
| `rag-lesson2-animation.js` | The animation: the `<agenticed-rag-architecture>` tag |
| `preview.html` | A test page. Open it directly in your browser |
| `README.md` | This file |

## Embedding it in a course page

Put these two lines where the animation should appear:

```html
<script src="/animations/RAG/lesson-2/animation-lesson-2/rag-lesson2-animation.js" defer></script>
<agenticed-rag-architecture></agenticed-rag-architecture>
```

A few things to know:

- **The tag matches the lesson.** The tag matches the placeholder for Figure 2.1 in `content/rag/lesson2/rag-lesson-02.md`, at the end of section 2.3. It is different from the Lesson 1 tag (`agenticed-rag-pipeline`), so both animations can be on one page.
- **Paths.** The path above works on the live site. If you open a page by double-clicking it on your laptop, use a relative path instead, for example `../animations/RAG/lesson-2/animation-lesson-2/rag-lesson2-animation.js`.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of the column you put it in. Below about 680px wide it switches to a tall drawing made for phones. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag itself, for example `agenticed-rag-architecture { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.

## How it works for the learner

- Eight steps, one caption each. **Back** and **Next** move one step, and **Play** runs through them.
- The bar under the drawing shows progress, in four groups: the overview, the indexing stage, the query-answering stage and changes, as in sections 2.2, 2.3, 2.4 and 2.6 of the lesson. Clicking a segment jumps to that step.
- The left and right arrow keys also move between steps, and Space plays or pauses.
- If the reader has "reduce motion" turned on, each step appears without moving.

| Step | Title | What it shows |
|---|---|---|
| 1 | Six components, two stages | The whole architecture: the indexing stage, the query-answering stage, and the embedding model and vector database shared between them |
| 2 | Document loader | Food_Recipe_Guide.pdf goes in; one document (text plus metadata) comes out |
| 3 | Text splitter | The document is cut at each heading into four chunks, with their real token counts |
| 4 | Embedding model | Each chunk becomes 384 numbers; the same model is used for questions |
| 5 | Vector database | The four records: identifier, vector, chunk text and metadata |
| 6 | Retriever | The question is embedded and searched; with k = 2 and a minimum score of 0.4, only the chocolate cake chunk is returned |
| 7 | Prompt template and LLM | The template filled in with the chunk and the question, then the LLM and the grounded answer |
| 8 | Change one part at a time | What must run again after five common changes (Table 2.6 of the lesson) |

## What is real and what is illustrative

- **Real similarity scores (step 6):** chocolate cake 0.767, pizza 0.242, burger 0.121, pasta 0.069, for "How long should I bake a chocolate cake?". The same numbers as Lesson 1, computed with all-MiniLM-L6-v2 (fp32 ONNX, mean pooling), using model files checked against the SHA-256 hashes in `studio/embeddings/all-minilm-l6-v2-ebd573955cf2.json`.
- **Real token counts (step 3):** pizza 66, burger 53, pasta 50, chocolate cake 86, from the same model's tokenizer (including its two special tokens). The lesson notebook prints the same numbers.
- **Real vector shades (steps 4 and 5):** the first 8 of the 384 numbers for each chunk, shaded on one shared scale.
- **Real brownie score (step 8 footnote):** once `Dessert_Guide.pdf` is indexed, the Brownies chunk scores 0.715 for "How long do I bake brownies?". Before that, the closest chunk is Chocolate Cake at 0.498.
- **Retriever settings:** k = 2 and a minimum score of 0.4 are the lesson's chosen settings, not a standard.
- **Fictional, as the lesson says:** Food_Recipe_Guide.pdf, Dessert_Guide.pdf and all of their text. The four recipe chunks are the same text as Lesson 1 (listed in the Lesson 1 animation README). The brownie chunk is: "Brownies / Ingredients: 185 g dark chocolate, 185 g butter, 3 eggs, 275 g caster sugar, 85 g flour, 40 g cocoa powder. / Melt the chocolate and butter together, then whisk in the eggs and sugar. Fold in the flour and cocoa. / Bake at 160°C for 25 minutes, until the top is set but the middle is still slightly soft." (" / " marks a line break.)
- If the chunk texts change, the scores change too. Recompute them before editing the numbers.

## Tested

Headless Chrome at 320, 390, 768 and 1200px wide, on every step and on both copies in `preview.html` (with `site.css` and `lesson.css`): no text outside the drawing, no overlapping text, no text crossing shapes, no text under 12px, no page overflow, no console errors, and the buttons stay in place between steps. Also tested: the keyboard, Play and Pause, clicking the progress bar, Start again, the moving dots in both drawings, resizing between the wide and tall layouts, two copies on one page, and "reduce motion". Please also try it once in Safari and Firefox.

## Making another animation the same way

Copy `rag-lesson2-animation.js` into the new lesson's folder, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` as they are.
