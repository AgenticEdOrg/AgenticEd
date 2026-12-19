# LLM Fundamentals, Lesson 2: Tokenization and Embeddings

This folder contains the step-through animation for Lesson 2 of the LLM Fundamentals course. It shows how text is divided into tokens and how each token ID selects an embedding. The animation is a self-contained web component built from the RAG Lecture 1 animation, in the same way as the Lesson 1 animation, and it uses the same player, styles and controls.

| File | Description |
|---|---|
| `llm-tokens-embeddings.js` | The animation, defined as the `<agenticed-llm-tokens-embeddings>` element |
| `preview.html` | A test page that can be opened directly in a browser |
| `README.md` | This file |

## Embedding the animation in a course page

Add the following two lines where the animation should appear:

```html
<script src="/animations/llm-fundamentals/lesson-2/llm-tokens-embeddings.js" defer></script>
<agenticed-llm-tokens-embeddings></agenticed-llm-tokens-embeddings>
```

- **Paths.** The path above works on the live site. When a page is opened locally from the file system, use a relative path instead, for example `../animations/llm-fundamentals/lesson-2/llm-tokens-embeddings.js`.
- **Style isolation.** The animation renders inside a Shadow DOM, so `site.css` does not affect it and its styles do not affect the page.
- **Sizing.** The animation fills the width of its container. Below approximately 680 px it switches to a vertical layout designed for phones. Do not give it a fixed height or place it in an iframe.
- **Spacing.** The element has a margin of 28 px above and below. To change it, style the element directly, for example `agenticed-llm-tokens-embeddings { margin: 40px 0; }`.
- **Fonts.** The animation uses Outfit and Inter, and loads them from Google Fonts if the page has not already done so.

## Learner interaction

- The animation has eight steps, each with a caption. **Back** and **Next** move one step; **Play** advances through all steps automatically.
- The progress bar is divided into two phases: tokenization, and token IDs and embeddings. Selecting a segment moves to that step.
- The left and right arrow keys move between steps, and the Space bar starts or pauses playback.
- When the reader's system requests reduced motion, each step appears without animation.

| Step | Title | Content |
|---|---|---|
| 1 | Characters, words or subword tokens | "unbelievably" represented three ways: 12 letters, 1 whole word, 3 tokens |
| 2 | Frequent words become single tokens | "Happy birthday, Grandma!" as 5 tokens with their IDs, and "HAPPY BIRTHDAY" as 5 tokens |
| 3 | Token counts differ between languages | The Spanish greeting in GPT-2 (15 tokens) and o200k_base (8 tokens) |
| 4 | The model receives tokens, not letters | "How many r’s are in strawberry?" as tokens, and "2026" divided into "202" and "6" |
| 5 | A token ID is only a label | IDs 17715, 17716 and 17717, which belong to the unrelated tokens "birthday", "punt" and "prove" |
| 6 | The ID selects an embedding | ID 17715 selecting its row in an embedding table |
| 7 | Related meanings lie close together | A sketched two-dimensional map with groups of family, food, celebration and finance words |
| 8 | Measuring similarity | Four real cosine similarities between sentence pairs |

## Real and illustrative content

- **Real tokens and IDs from o200k_base, the tokenizer used by GPT-4o:** `un` `bel` `ievably`; `Happy` 37408, ` birthday` 17715, `,` 11, ` Grandma` 130976, `!` 0; `H` 39, `APPY` 124449, ` B` 418, `IRTH` 153213, `DAY` 48977; the 8 tokens of "¡Feliz cumpleaños, abuela!"; the 8 tokens of the question "How many r’s are in strawberry?", in which ` strawberry` is the single token 101830; `2026` as `202` + `6`; and the neighbouring IDs 17713 `280`, 17714 `ον`, 17716 ` punt` and 17717 ` prove`.
- **Real tokens from the GPT-2 tokenizer:** the 15 tokens of the Spanish greeting, including the 2 byte-level pieces of "¡" (shown as dashed boxes), and the ID 10955 for ` birthday`.
- **Real similarity scores:** 0.558, 0.552, 0.068 and 0.001, calculated from the stored all-MiniLM-L6-v2 vectors in `packages/experiment-core/data/embeddings-all-minilm-l6-v2.json`. Lesson 2 gives the same values rounded to two decimal places, and its companion notebook reproduces them.
- **Interpretation of the scores.** Cosine similarity ranges from −1 to 1. With this model, close paraphrases score about 0.55, not close to 1, and unrelated sentences score near 0. The caption of step 8 states this, so that learners do not read 0.55 as a weak result.
- **Illustrative, and labelled as such on screen:** the shades of the embedding cells (step 6) and the two-dimensional meaning map (step 7). In step 1, the letter and whole-word rows illustrate the alternatives; only the token row is tokenizer output.
- **Note on "strawberry".** Without a leading space, "strawberry" is divided into `st` + `raw` + `berry`; with a leading space, as in a question, it is a single token. In neither case does the model receive the individual letters.

## Testing

Tested in headless Chrome at widths of 320, 390, 768 and 1200 px, on every step, with an automated check that every visible label lies inside the drawing and that no two labels overlap. No console errors were reported. Screenshots of all eight steps were also reviewed in both the wide and the vertical layout. The player code is unchanged from the previous version. Please also check the animation once in Safari and Firefox.

## Creating another animation with the same player

Follow the steps in `animations/RAG/Lecture 1/README.md`: copy this file, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` unchanged.
