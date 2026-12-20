# LLM Fundamentals, Lesson 1: From Prompt to Reply

This folder contains the step-through animation for Lesson 1 of the LLM Fundamentals course. It shows how a large language model processes a prompt and generates a reply. The animation is a self-contained web component built from the RAG Lecture 1 animation, and it uses the same player, styles and controls.

| File | Description |
|---|---|
| `llm-how-it-works.js` | The animation, defined as the `<agenticed-llm-how-it-works>` element |
| `preview.html` | A test page that can be opened directly in a browser |
| `README.md` | This file |

## Embedding the animation in a course page

Add the following two lines where the animation should appear:

```html
<script src="/animations/llm-fundamentals/lesson-1/llm-how-it-works.js" defer></script>
<agenticed-llm-how-it-works></agenticed-llm-how-it-works>
```

- **Paths.** The path above works on the live site. When a page is opened locally from the file system, use a relative path instead, for example `../animations/llm-fundamentals/lesson-1/llm-how-it-works.js`.
- **Style isolation.** The animation renders inside a Shadow DOM, so `site.css` does not affect it and its styles do not affect the page.
- **Sizing.** The animation fills the width of its container. Below approximately 680 px it switches to a vertical layout designed for phones. Do not give it a fixed height or place it in an iframe.
- **Spacing.** The element has a margin of 28 px above and below. To change it, style the element directly, for example `agenticed-llm-how-it-works { margin: 40px 0; }`.
- **Fonts.** The animation uses Outfit and Inter, and loads them from Google Fonts if the page has not already done so.

## Learner interaction

- The animation has eight steps, each with a caption. **Back** and **Next** move one step; **Play** advances through all steps automatically.
- The progress bar is divided into three phases: training, processing the prompt, and generating the reply. Selecting a segment moves to that step.
- The left and right arrow keys move between steps, and the Space bar starts or pauses playback.
- When the reader's system requests reduced motion, each step appears without animation.

| Step | Title | Content |
|---|---|---|
| 1 | Pre-training: predicting the next token | A training example ("The cat sat on the ___"), the prediction "mat" and the comparison with the correct token |
| 2 | The prompt is submitted | The prompt "Write a short birthday message for my grandma" passed to the model |
| 3 | Tokenization | The 8 GPT-2 tokens, and the division of "grandma" without a leading space into `grand` + `ma` |
| 4 | Token IDs and embeddings | The GPT-2 token ID of each token, with a strip of embedding cells |
| 5 | Attention in the transformer blocks | Attention lines from the earlier tokens "short" and "birthday" to "message" |
| 6 | Next-token probabilities | Probabilities for the first token of the reply |
| 7 | The generation loop | The reply growing one token at a time until an end-of-sequence token |
| 8 | The completed reply | The complete reply, and why its content should still be verified |

## Real and illustrative content

- **Real data:** the 8 prompt tokens and their GPT-2 token IDs (`Write` 16594, ` a` 257, ` short` 1790, ` birthday` 10955, ` message` 3275, ` for` 329, ` my` 616, ` grandma` 49890); the division of "grandma" without a leading space into `grand` + `ma`; and the reply tokens `Happy`, ` birthday`, `,`, ` Grand`, `ma`, `!`. All are produced by the GPT-2 tokenizer, which matches Lesson 1 and its companion notebook. The tokenizer used by GPT-4o (`o200k_base`) divides the prompt in the same way, but keeps " Grandma" as a single token.
- **Illustrative, and labelled as such on screen:** the shades of the embedding cells (step 4), the attention lines (step 5) and the next-token percentages (step 6). The training example in step 1 illustrates the idea of training and is not taken from real training data.
- **Attention direction.** Attention lines point only from earlier tokens to later ones, because GPT-style models use causal attention: each token can attend only to itself and to the tokens before it.
- The example prompt and reply match Lesson 1 (`content/llm-fundamentals/lesson-01.md`).

## Testing

Tested in headless Chrome at widths of 320, 390, 768 and 1200 px, on every step, with an automated check that every visible label lies inside the drawing and that no two labels overlap. No console errors were reported. Screenshots of all eight steps were also reviewed in both the wide and the vertical layout. Please also check the animation once in Safari and Firefox.

## Creating another animation with the same player

Follow the steps in `animations/RAG/Lecture 1/README.md`: copy this file, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` unchanged.
