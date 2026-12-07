# LLM Fundamentals, Lesson 2: how text becomes tokens, and tokens become meaning

This folder holds one animation, built as a web component. It drops into any page with two lines and looks the same everywhere. It was built from the RAG Lecture 1 animation, the same way as the Lesson 1 animation, so it uses the same player, styles and controls.

| File | What it is |
|---|---|
| `llm-tokens-embeddings.js` | The animation: the `<agenticed-llm-tokens-embeddings>` tag |
| `preview.html` | A test page. Open it directly in your browser |
| `README.md` | This file |

## Embedding it in a course page

Put these two lines where the animation should appear:

```html
<script src="/animations/llm-fundamentals/lesson-2/llm-tokens-embeddings.js" defer></script>
<agenticed-llm-tokens-embeddings></agenticed-llm-tokens-embeddings>
```

A few things to know:

- **Paths.** The path above works on the live site. If you open a page by double-clicking it on your laptop, use a relative path instead, for example `../animations/llm-fundamentals/lesson-2/llm-tokens-embeddings.js`.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of the column you put it in. Below about 680px wide it switches to a tall drawing made for phones. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag itself, for example `agenticed-llm-tokens-embeddings { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.

## How it works for the learner

- Eight steps, one caption each. **Back** and **Next** move one step, and **Play** runs through them.
- The bar under the drawing shows progress. It is split into two groups: cutting text into tokens, and from IDs to meaning. Clicking a segment jumps to that step.
- The left and right arrow keys also move between steps, and Space plays or pauses.
- If the reader has "reduce motion" turned on, each step appears without moving.

| Step | Title | What it shows |
|---|---|---|
| 1 | Letters, words or tokens? | "unbelievably" cut three ways: 12 letters, 1 whole word, 3 tokens |
| 2 | Common words stay whole | "Happy birthday, Grandma!" as 5 tokens with IDs, and "HAPPY BIRTHDAY" also taking 5 |
| 3 | Some languages cost more | The Spanish birthday wish in GPT-2 (15 tokens) and o200k_base (8 tokens) |
| 4 | The model never sees letters | "How many r's are in strawberry?" as tokens, and "2026" splitting into "202" and "6" |
| 5 | An ID is only a label | Seats 17715, 17716 and 17717 holding "birthday", "punt" and "prove" |
| 6 | Each ID picks an embedding | ID 17715 picking its row in an embedding table |
| 7 | Similar meanings sit close | A sketched meaning map: family words, food words, party words, money words |
| 8 | Measuring closeness | Four real cosine similarity scores between sentence pairs |

## What is real and what is illustrative

- **Real tokens and IDs (o200k_base, the tokenizer GPT-4o uses):** `un` `bel` `ievably`; `Happy` 37408, `birthday` 17715, `,` 11, `Grandma` 130976, `!` 0; `H` 39, `APPY` 124449, `B` 418, `IRTH` 153213, `DAY` 48977; the 8 tokens of "¡Feliz cumpleaños, abuela!"; the question "How many r’s are in strawberry?" (where " strawberry" is one token, 101830); `2026` as `202` + `6`; the neighbours 17716 `punt` and 17717 `prove`, and the table rows 17713 `280` and 17714 `ον` (a Greek letter pair).
- **Real tokens (GPT-2):** the 15 tokens of the Spanish wish, including 2 byte pieces for "¡" (shown as dashed boxes), and " birthday" = 10955.
- **Real similarity scores:** 0.558, 0.552, 0.068 and 0.001, recalculated from the stored all-MiniLM-L6-v2 vectors in `packages/experiment-core/data/embeddings-all-minilm-l6-v2.json`. The same numbers appear in Lesson 2.
- **Illustrative, and labelled on screen:** the shades of the embedding cells (step 6) and the 2-D meaning map (step 7). The "12 pieces / 1 piece" letter and word rows in step 1 show the idea; only the token row is tokenizer output.
- One small point: on its own, "strawberry" splits into `st` + `raw` + `berry`, but with a space in front, as in a real question, it is a single token. Either way the model never sees the letters.

## Tested

Headless Chrome at 320, 390, 768 and 1200px wide, every step: no text outside the drawing, no overlapping labels, no console errors. Also tested: the keyboard, Play and Pause, clicking the progress bar, resizing between the wide and tall layouts, two copies on one page, and "reduce motion". Please also try it once in Safari and Firefox.

## Making another animation the same way

Follow the steps in `animations/RAG/Lecture 1/README.md`: copy this file, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` as they are.
