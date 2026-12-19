# LLM Fundamentals, Lesson 2: Tokenization and Embeddings

This folder contains the two visual pieces for Lesson 2 of the LLM Fundamentals course:

- **The step-through animation** (this folder): ten steps that follow sections 2.2 to 2.9 of the lesson, from choosing the unit of text to the cosine similarity of real sentence embeddings. It is a self-contained web component built from the RAG Lecture 1 animation and uses the same player, styles and controls; the player and `BASE_CSS` are unchanged.
- **The interactive 3D model** (`3d-model/`): the sixteen sentence embeddings behind Table 2.4, which readers can turn and explore. See `3d-model/README.md`.

| File | Description |
|---|---|
| `llm-tokens-embeddings.js` | The animation, defined as the `<agenticed-llm-tokens-embeddings>` element |
| `preview.html` | A test page that can be opened directly in a browser |
| `README.md` | This file |
| `3d-model/` | The interactive 3D model and its source |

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
- **Fonts.** The animation uses Outfit and Inter, and loads them from Google Fonts if the page has not already done so. The Hindi text in step 4 uses the reader's own Devanagari font (Nirmala UI on Windows, Noto Sans Devanagari on Android, Devanagari Sangam MN or Kohinoor Devanagari on Apple devices).
- **File size.** About 196 KB, or about 28 KB when the server compresses it.

## Learner interaction

- The animation has ten steps, each with a caption. **Back** and **Next** move one step; **Play** advances through all steps automatically.
- The progress bar is divided into three phases: tokenization (steps 1 to 5), token IDs and embeddings (steps 6 to 8), and measuring similarity (steps 9 and 10). Selecting a segment moves to that step.
- The left and right arrow keys move between steps, and the Space bar starts or pauses playback.
- When the reader's system requests reduced motion, each step appears without animation.

| Step | Title | Lesson section | Content |
|---|---|---|---|
| 1 | Choosing the unit of text | 2.2 | "unbelievably" as 12 characters, 1 whole word and 3 subword tokens |
| 2 | Byte-pair encoding | 2.3 | The corpus of Table 2.1 and the seven merges that make "birthday" one token, while "third" stays as `th` `ir` `d` |
| 3 | Tokenizing the greeting | 2.4 | "Happy birthday, Grandma!" in GPT-2 (6 tokens) and o200k_base (5 tokens), with IDs; the effect of capital letters |
| 4 | Counts across languages | 2.5 | Token counts for the greeting in English, Spanish and Hindi in both tokenizers, as bars |
| 5 | Tokens, not letters | 2.4 | "How many r's are in strawberry?" as tokens, the ten letters the model does not receive, and the splits of "2026" |
| 6 | A token ID is a label | 2.7 | IDs 17713 to 17717 in o200k_base, which belong to unrelated tokens, and the GPT-2 ID of the same token |
| 7 | The ID selects an embedding | 2.8 | ID 17715 selecting its row in an embedding table |
| 8 | Related meanings cluster | 2.8 | A map of 16 real sentence embeddings, coloured by topic |
| 9 | Cosine similarity | 2.9 | The worked example: a = (2, 1), b = (1, 2), c = (−1, 2); 0.8 and 0; the range from −1 to 1 |
| 10 | Similarity of real sentences | 2.9 | The four scores of Table 2.4 on an axis from −1 to 1 |

## Real and illustrative content

- **Tokens and IDs** come from the GPT-2 and o200k_base tokenizers, computed from the tokenizer files in `studio/tokenizers/`, which reproduce all 30 reference cases in `tests/studio/fixtures/tokenizer-reference.json`:
  - o200k_base: `un` `bel` `ievably`; `Happy` 37408, ` birthday` 17715, `,` 11, ` Grandma` 130976, `!` 0; the question "How many r's are in strawberry?" as `How` 5299, ` many` 1991, ` r` 428, `'s` 885, ` are` 553, ` in` 306, ` strawberry` 101830, `?` 30; `2026` as `202` + `6`; IDs 17713 `280`, 17714 `ον`, 17716 ` punt`, 17717 ` prove`.
  - GPT-2: `Happy` 25082, ` birthday` 10955, `,` 11, ` Grand` 5675, `ma` 2611, `!` 0; `2026` as `20` + `26`.
  - Counts: "HAPPY BIRTHDAY" 7 (GPT-2) and 5 (o200k_base); "Happy birthday" 2 and 2; the greeting in English 6 and 5, Spanish 15 and 8, Hindi (जन्मदिन मुबारक हो, दादी!) 38 and 11.
- **Byte-pair encoding (step 2)** is computed on the lesson's corpus (birthday ×4, bird ×3, third ×2, day ×2), starting from letters and breaking ties alphabetically. The merges and their counts (9, 7, 6, 6, 6, 4, 4) are those of Table 2.1 and of the companion notebook.
- **The meaning map (step 8)** places the 16 stored all-MiniLM-L6-v2 sentence embeddings from `packages/experiment-core/data/embeddings-all-minilm-l6-v2.json` with two-dimensional multidimensional scaling of 1 − cosine similarity (scikit-learn, random state 10). In the map, every sentence's nearest point is its nearest sentence by cosine similarity (16 of 16). The lines join the seven topic pairs, which are each other's nearest neighbours. A 2-D map cannot show all 384 dimensions exactly, so distances are approximate, as the footer says.
- **Similarity scores (step 10):** 0.558, 0.552, 0.068 and 0.001, calculated from the same stored vectors. Lesson 2 gives them to two decimal places, and the companion notebook reproduces them.
- **Illustrative, and labelled as such on screen:** the shades of the embedding cells in step 7. The embedding table in step 7 uses o200k_base IDs; its values are not published.

## Testing

Tested in headless Chrome with the real Inter, Outfit and Noto Sans Devanagari fonts, at widths of 320, 390, 768 and 1200 px, on every step:

- no text outside the drawing and no overlapping text;
- the Back and Next buttons stay in the same place on all ten steps at every width;
- all text is at least 12 px at 390 px and wider (at 320 px the drawing scales down, and the smallest text is about 11 px);
- no page overflow and no console errors.

Screenshots of all ten steps were also reviewed in both layouts. Please also check the animation once in Safari and Firefox.

## Creating another animation with the same player

Follow the steps in `animations/RAG/Lecture 1/README.md`: copy this file, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` unchanged.
