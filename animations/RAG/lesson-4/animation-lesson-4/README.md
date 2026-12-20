# RAG, Lesson 4: where to cut, chunking strategies

This folder holds one animation, built as a web component. It drops into any page with two lines and looks the same everywhere. It was built from the Lesson 1 animation, so it uses the same player, styles and controls (the player and `BASE_CSS` are byte-for-byte the same).

| File | What it is |
|---|---|
| `rag-lesson4-animation.js` | The animation: the `<agenticed-rag-chunking>` tag |
| `preview.html` | A test page. Open it directly in your browser |
| `README.md` | This file |

## Embedding it in a course page

Put these two lines where the animation should appear:

```html
<script src="/animations/RAG/lesson-4/animation-lesson-4/rag-lesson4-animation.js" defer></script>
<agenticed-rag-chunking></agenticed-rag-chunking>
```

A few things to know:

- **The tag matches the lesson.** The tag matches the placeholder for Figure 4.1 in `content/rag/lesson4/rag-lesson-04.md`, in section 4.3. It is different from the other lessons' tags, so several animations can be on one page.
- **Paths.** The path above works on the live site. If you open a page by double-clicking it on your laptop, use a relative path instead, for example `../animations/RAG/lesson-4/animation-lesson-4/rag-lesson4-animation.js`.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of the column you put it in. Below about 680px wide it switches to a tall drawing made for phones. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag itself, for example `agenticed-rag-chunking { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.

## How it works for the learner

- Eight steps, one caption each. **Back** and **Next** move one step, and **Play** runs through them.
- The bar under the drawing shows progress, in four groups: why chunk, fixed-size, natural boundaries and the comparison. Clicking a segment jumps to that step.
- The left and right arrow keys also move between steps, and Space plays or pauses.
- If the reader has "reduce motion" turned on, each step appears without moving.

Every step shows the cleaned recipe guide as one coloured strip (one colour per recipe), with an orange box around the answer sentence, "Bake at 180°C for 30–35 minutes". Below it are the chunks each strategy makes, with the best match for the cake question highlighted.

| Step | Title | What it shows |
|---|---|---|
| 1 | One chunk is too much | The whole guide as one chunk: 0.526, against 0.767 for the cake recipe alone, and 249 of 256 tokens |
| 2 | Cut every 220 characters | Fixed-size cuts, with two close-ups: "Ingredi \| ents" and "Bake at 180°C f \| or 30–35 minutes" |
| 3 | The answer is lost | The best match, chunk 4 (0.467), without the baking time |
| 4 | Add some overlap | 50 characters of overlap, 6 chunks, the best match (0.576) holds the whole answer |
| 5 | Split by sentence | 6 chunks; the best match (0.520) has the answer but not the recipe's name |
| 6 | Split by paragraph | 2 chunks, one per page; the best match (0.541) also holds the pasta recipe |
| 7 | Split by heading | 4 chunks, one per recipe; the best match (0.767) is the whole cake recipe |
| 8 | Which works best? | All six scores side by side, with whether the answer was in the best chunk |

## What is real and what is illustrative

All numbers and cut points come from running `content/rag/lesson4/lesson-04.ipynb` on the cleaned guide from Lesson 3, with all-MiniLM-L6-v2:

- **Chunk boundaries:** the strips and chunk boxes are drawn to scale, from each strategy's real character positions.
- **Scores:** whole guide 0.526; fixed-size 220, 0.467; with 50 overlap, 0.576; sentence-based, 0.520; paragraph-based, 0.541; heading-based, 0.767.
- **Token counts:** the guide is 249 tokens; the model reads 256.
- **Fictional, as the lesson says:** the recipe guide.
- **Shortened for space:** the text shown in the "Best match" cards is shortened with "…"; the full chunks are printed in the notebook.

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

Copy `rag-lesson4-animation.js` into the new lesson's folder, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` as they are.
