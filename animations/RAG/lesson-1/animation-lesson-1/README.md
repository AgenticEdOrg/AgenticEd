# RAG, Lesson 1: how a RAG system answers a question

This folder holds one animation, built as a web component. It drops into any page with two lines and looks the same everywhere. It was built from the LLM Fundamentals Lesson 2 animation, so it uses the same player, styles and controls (the player and `BASE_CSS` are byte-for-byte the same).

| File | What it is |
|---|---|
| `rag-lesson1-animation.js` | The animation: the `<agenticed-rag-pipeline>` tag |
| `preview.html` | A test page. Open it directly in your browser |
| `README.md` | This file |

## Embedding it in a course page

Put these two lines where the animation should appear:

```html
<script src="/animations/RAG/lesson-1/animation-lesson-1/rag-lesson1-animation.js" defer></script>
<agenticed-rag-pipeline></agenticed-rag-pipeline>
```

A few things to know:

- **The tag matches the lesson.** The tag matches the placeholder in `content/rag/lesson1/rag-lesson-01.md`. It is the same tag the old Lecture 1 animation used, and `rag-lesson-01.html` still loads that old script from `animations/RAG/Lecture%201/rag-pipeline.js`, which is no longer in the repository. To show this animation there, change that line to `animations/RAG/lesson-1/animation-lesson-1/rag-lesson1-animation.js`. Load only one script with this tag on a page: whichever loads first wins.
- **Paths.** The path above works on the live site. If you open a page by double-clicking it on your laptop, use a relative path instead, for example `../animations/RAG/lesson-1/animation-lesson-1/rag-lesson1-animation.js`.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of the column you put it in. Below about 680px wide it switches to a tall drawing made for phones. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag itself, for example `agenticed-rag-pipeline { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.

## How it works for the learner

- Eight steps, one caption each. **Back** and **Next** move one step, and **Play** runs through them.
- The bar under the drawing shows progress. It is split into three groups: the problem, the indexing workflow and the query workflow, as in sections 1.1, 1.3.1 and 1.3.2 of the lesson. Clicking a segment jumps to that step.
- The left and right arrow keys also move between steps, and Space plays or pauses.
- If the reader has "reduce motion" turned on, each step appears without moving.

| Step | Title | What it shows |
|---|---|---|
| 1 | Without RAG, the LLM guesses | The question goes to an LLM that has never seen the recipe guide, and it guesses |
| 2 | Extract and clean the text | Food_Recipe_Guide.pdf, its extracted text with layout leftovers marked, and the clean text |
| 3 | Split the text into chunks | One chunk per recipe (pizza, burger, pasta, chocolate cake), all from the one PDF, and why chunks help |
| 4 | Embed each chunk and store it | The embedding model turns each chunk into a vector; the vector database stores vector, text and metadata |
| 5 | Embed the question | The same embedding model, in the same place, turns the question into a vector |
| 6 | Find the closest chunk | Cosine similarity against each chunk; the chocolate cake chunk scores highest and is retrieved |
| 7 | Build the augmented prompt | Instruction, context and question, as in Figure 1.2 of the lesson |
| 8 | Generate a grounded answer | The LLM reads only the prompt and answers 180°C for 30–35 minutes, with its source |

## What is real and what is illustrative

- **Real similarity scores (step 6):** chocolate cake 0.767, pizza 0.242, burger 0.121, pasta 0.069. These are cosine similarities between the question "How long should I bake a chocolate cake?" and the four chunk texts below, computed with all-MiniLM-L6-v2 (fp32 ONNX, mean pooling). The model files were checked against the SHA-256 hashes recorded in `studio/embeddings/all-minilm-l6-v2-ebd573955cf2.json`, and the same code reproduces that file's 16 stored vectors to within 0.000001.
- **Real vector shades (steps 4 to 6):** each strip shows the first 8 of the 384 numbers from the same model, shaded on one shared scale.
- **Fictional, as the lesson says:** Food_Recipe_Guide.pdf and all of its text. The lesson only quotes the chocolate cake baking sentence, so the four chunk texts were written for this animation (the cake text matches the lesson and the Lesson 2 extract):
  - Pizza: "Pizza / Ingredients: 300 g strong flour, 7 g dried yeast, 200 ml warm water, tomato sauce, 150 g mozzarella. / Knead the dough for 10 minutes and leave it to rise for 1 hour. Roll it out, add the toppings and bake at 240°C for 10–12 minutes."
  - Burger: "Burger / Ingredients: 500 g minced beef, 1 onion, 1 egg, 4 buns, salt and pepper. / Shape the mixture into four patties. Grill or fry them for 4–5 minutes on each side and serve in toasted buns."
  - Pasta: "Pasta / Ingredients: 400 g spaghetti, 2 cloves of garlic, 400 g chopped tomatoes, olive oil, basil. / Boil the pasta in salted water for 10 minutes. Drain the pasta and toss it with the sauce. Serve immediately."
  - Chocolate cake: "Chocolate Cake / Ingredients: 200 g flour, 200 g sugar, 50 g cocoa powder, 2 eggs, 120 ml milk. / Preheat the oven to 180°C and grease a 20 cm tin. Mix the dry ingredients, then add the eggs and milk. Pour the batter into the tin. / Bake at 180°C for 30–35 minutes, until a skewer inserted into the centre comes out clean."
  - (" / " marks a line break in the chunk text.)
- **Illustrative, and labelled on screen:** the model's guess in step 1 and the extraction leftovers in step 2 (a page footer, a word broken across lines and extra spaces).
- If the chunk texts change, the scores change too. Recompute them before editing the numbers.

## Tested

Headless Chrome at 320, 390, 768 and 1200px wide, on every step and on both copies in `preview.html` (with `site.css` and `lesson.css`): no text outside the drawing, no overlapping text, no text crossing shapes, no text under 12px, no page overflow, no console errors, step titles on one line, and the buttons stay in place between steps. Also tested: the keyboard, Play and Pause, clicking the progress bar, Start again, the moving dots in both drawings, resizing between the wide and tall layouts, two copies on one page, and "reduce motion". Please also try it once in Safari and Firefox.

## Making another animation the same way

Copy `rag-lesson1-animation.js` into the new lesson's folder, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` as they are.
