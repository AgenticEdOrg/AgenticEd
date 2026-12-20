# RAG, Lesson 3: loading and preparing documents

This folder holds one animation, built as a web component. It drops into any page with two lines and looks the same everywhere. It was built from the Lesson 1 animation, so it uses the same player, styles and controls (the player and `BASE_CSS` are byte-for-byte the same).

| File | What it is |
|---|---|
| `rag-lesson3-animation.js` | The animation: the `<agenticed-rag-preprocessing>` tag |
| `preview.html` | A test page. Open it directly in your browser |
| `README.md` | This file |

## Embedding it in a course page

Put these two lines where the animation should appear:

```html
<script src="/animations/RAG/lesson-3/animation-lesson-3/rag-lesson3-animation.js" defer></script>
<agenticed-rag-preprocessing></agenticed-rag-preprocessing>
```

A few things to know:

- **The tag matches the lesson.** The tag matches the placeholder for Figure 3.1 in `content/rag/lesson3/rag-lesson-03.md`, in section 3.2. It is different from the Lesson 1 and Lesson 2 tags, so all three animations can be on one page.
- **Paths.** The path above works on the live site. If you open a page by double-clicking it on your laptop, use a relative path instead, for example `../animations/RAG/lesson-3/animation-lesson-3/rag-lesson3-animation.js`.
- **It won't clash with your page.** It renders inside Shadow DOM, so `site.css` can't change it and its styles can't leak out.
- **It sizes itself.** It fills the width of the column you put it in. Below about 680px wide it switches to a tall drawing made for phones. Please don't give it a fixed height or put it in an iframe.
- **Spacing.** It has a 28px margin above and below. To change that, style the tag itself, for example `agenticed-rag-preprocessing { margin: 40px 0; }`.
- **Fonts.** It uses Outfit and Inter, and loads them from Google Fonts if the page hasn't already.

## How it works for the learner

- Eight steps, one caption each. **Back** and **Next** move one step, and **Play** runs through them.
- The bar under the drawing shows progress, in five groups: the overview, loading and extracting, inspecting and cleaning, metadata and the result. Clicking a segment jumps to that step.
- The left and right arrow keys also move between steps, and Space plays or pauses.
- If the reader has "reduce motion" turned on, each step appears without moving.

| Step | Title | What it shows |
|---|---|---|
| 1 | Three sources, one shape | The PDF, web page and Markdown file, each through its own loader, then inspect, clean and add metadata, giving three documents |
| 2 | Loading a PDF | A page of the guide and its extracted text, with the header, page label, broken word and ligature highlighted; a note on scanned PDFs and OCR |
| 3 | Loading a web page | The pancake page with its menu, cookie banner, related links and footer marked, the main content kept, and 600 against 365 characters |
| 4 | Loading a Markdown file | The FAQ as written and as loaded: headings kept, formatting removed, link address saved as metadata |
| 5 | Inspect the text | The five checks and their results for the PDF; the other two files pass every check |
| 6 | Clean it carefully | The five cleaning rules and their counts, 1,048 to 954 characters, and the over-cleaning warning |
| 7 | Add metadata | The metadata of the three documents |
| 8 | Ready for splitting | Characters before and after for each source, then on to the text splitter (Lesson 4) |

## What is real and what is illustrative

All numbers and extracted text come from running `content/rag/lesson3/lesson-03.ipynb` on its three example files.

- **Real extracted text (step 2):** the lines shown are the text pypdf extracts from the notebook's `Food_Recipe_Guide.pdf`, including the header, the hyphen in "min-" / "utes", the "ﬂ" ligature and "Page 2 of 2".
- **Real counts:**
  - The web page has 600 characters of text in all and 365 of main content (step 3).
  - The inspection finds 1,048 characters, 2 page labels, 1 repeated header line, 1 broken word and the "ﬂ" ligature (step 5).
  - The cleaning rules make 2, 2, 2, 1 and 6 changes (step 6).
  - The before and after totals are 1,048 to 954 for the PDF, 600 to 365 for the web page and 384 to 331 for the Markdown file (step 8).
- **Real over-cleaning output (step 6):** removing every non-ASCII character turns the cake line into "Bake at 180C for 3035 minutes".
- **Fictional, as the lesson says:** the three files, their contents and the dates in the metadata (step 7).
- **Illustrative:** the drawings of the PDF page and the web page.

## Tested

Headless Chrome at 320, 390, 768 and 1200px wide, on every step and on both copies in `preview.html` (with `site.css` and `lesson.css`): no text outside the drawing, no overlapping text, no text crossing shapes, no text under 12px, no page overflow, no console errors, and the buttons stay in place between steps. Also tested: the keyboard, Play and Pause, clicking the progress bar, Start again, the moving dots in both drawings, resizing between the wide and tall layouts, two copies on one page, and "reduce motion". Please also try it once in Safari and Firefox.

## Making another animation the same way

Copy `rag-lesson3-animation.js` into the new lesson's folder, change `TAG`, then replace `TITLE`, `STEPS`, `WIDE_SVG` (`viewBox="0 0 720 360"`) and `TALL_SVG` (`viewBox="0 0 320 496"`). Leave the player and `BASE_CSS` as they are.
