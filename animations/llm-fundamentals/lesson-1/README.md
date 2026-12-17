# LLM Fundamentals, Lesson 1: how an LLM reads your message and writes a reply

This folder holds one animation, built as a web component. It drops into any page with two lines and looks the same everywhere. It was built from the RAG Lecture 1 animation, so it uses the same player, styles and controls.

| File | What it is |
|---|---|
| `llm-how-it-works.js` | The animation: the `<agenticed-llm-how-it-works>` tag |
| `preview.html` | A test page. Open it directly in your browser |
| `README.md` | This file |

## Embedding it in a course page

Put these two lines where the animation should appear:

```html
<script src="/animations/llm-fundamentals/lesson-1/llm-how-it-works.js" defer></script>
<agenticed-llm-how-it-works></agenticed-llm-how-it-works>
```

A few things to know:

- **Paths.** The path above works on the live site. If you open a page by double-clicking it on your laptop, use a relative path instead, for example `../animations/llm-fundamentals/lesson-1/llm-how-it-works.js`.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of the column you put it in. Below about 680px wide it switches to a tall drawing made for phones. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag itself, for example `agenticed-llm-how-it-works { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.

## How it works for the learner

- Eight steps, one caption each. **Back** and **Next** move one step, and **Play** runs through them.
- The bar under the drawing shows progress. It is split into three groups: before you use it (training), reading your message, and writing the reply. Clicking a segment jumps to that step.
- The left and right arrow keys also move between steps, and Space plays or pauses.
- If the reader has "reduce motion" turned on, each step appears without moving.

| Step | Title | What it shows |
|---|---|---|
| 1 | It learned by guessing the next word | A practice round: "The cat sat on the ___", the guess "mat", and the check |
| 2 | You send a message | "Write a short birthday message for my grandma" going into the model |
| 3 | Your words are cut into tokens | The 8 real tokens, and "grandma" splitting into "grand" and "ma" on its own |
| 4 | Tokens become numbers | Each token's real ID and a strip of embedding cells |
| 5 | Words look at each other | Attention: "short", "birthday" and "grandma" pointing at "message" |
| 6 | Every possible next token gets a score | Probabilities for the first word of the reply |
| 7 | Pick one, add it, repeat | The reply growing token by token until a stop token |
| 8 | The finished reply | The full message, and why it should still be checked |

## What is real and what is illustrative

- **Real:** the 8 prompt tokens and their IDs (`Write` 10930, `a` 261, `short` 4022, `birthday` 17715, `message` 3176, `for` 395, `my` 922, `grandma` 119585), the split of "grandma" on its own into `grand` + `ma`, and the reply tokens `Happy`, `birthday`, `,`, `Grandma`, `!`. All come from OpenAI's o200k_base tokenizer (used by GPT-4o). Other models' tokenizers split text differently.
- **Illustrative, and labelled on screen:** the shades of the embedding cells (step 4), the attention lines (step 5) and the next-token percentages (step 6). The "cat sat on the mat" practice round in step 1 shows the idea of training, not a real training example.
- The example message and reply match Lesson 1 (`content/llm-fundamentals/lesson-01.md`).

## Tested

Headless Chrome at 320, 390, 768 and 1200px wide, every step: no text outside the drawing, no overlapping labels, no console errors. Also tested: the keyboard, Play and Pause, clicking the progress bar, resizing between the wide and tall layouts, two copies on one page, and "reduce motion". Please also try it once in Safari and Firefox. The smallest labels in the drawing measure about 10.4px on a 320px-wide phone, 13px at 390px, and 11px in the wide layout at 768px.

## Making another animation the same way

Follow the steps in `animations/RAG/Lecture 1/README.md`: copy this file, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` as they are.
