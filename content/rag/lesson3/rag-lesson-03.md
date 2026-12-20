# Lesson 3: Document Loading and Preprocessing

## Learning objectives

By the end of this lesson, you will be able to:

1. Load documents from PDFs, web pages and Markdown files into one common form.
2. Extract the text from each format and inspect it for problems.
3. Clean unnecessary content and formatting inconsistencies without damaging the facts.
4. Organise documents using relevant metadata.
5. Explain how poor preparation leads to wrong answers later in the pipeline.

**Prerequisites.** Lessons 1 and 2. This lesson continues the recipe example.
**Companion notebook.** `lesson-03.ipynb`

---

## 3.1 Why preparation matters

Lesson 2 described the document loader as the first component of the indexing stage. This lesson looks at that component, and at the preparation that follows it, in detail.

Everything a RAG system knows comes from the text it indexes. If that text contains page numbers, menus or broken words, they are split into chunks, embedded and retrieved like any other text. Lesson 1 called these **preparation errors**: poor extraction or cleaning can split, corrupt or hide the information a user needs.

Two examples from the recipe company show the risk:

- If the page footer "Page 2 of 2" stays in the guide's text, it becomes part of the chocolate cake chunk. It adds noise to that chunk's embedding and to every prompt that uses it.
- If a web page's cookie banner is indexed, a user who asks about privacy may be shown a pancake recipe, because that page mentions cookies.

Preparation removes such problems once, before indexing, instead of leaving every later component to cope with them.

## 3.2 The preparation pipeline

Preparing a document takes five steps, shown in Figure 3.1.

1. **Load.** Read the source file with a loader suited to its format.
2. **Extract.** Turn the file's contents into plain text.
3. **Inspect.** Look at the extracted text and check it for problems.
4. **Clean.** Remove what does not belong and repair what is broken.
5. **Add metadata.** Record what the document is and where it came from.

The result is a **document**, the same shape as in Lesson 2: clean text plus metadata. It is then passed to the text splitter (Lesson 4).

<!-- ANIMATION: <agenticed-rag-preprocessing></agenticed-rag-preprocessing> -->

**Figure 3.1.** Loading and preparing three sources in three formats.

```
  Food_Recipe_Guide.pdf ─→ PDF loader ────────┐
  pancakes.html ─────────→ Web-page loader ───┼─→ Inspect → Clean → Add metadata → Documents → Text splitter (Lesson 4)
  Kitchen_FAQ.md ────────→ Markdown loader ───┘
```

In practice, a loader usually carries out steps 1 and 2 together, and some loaders also do part of the cleaning. What matters is that all five steps happen before indexing.

## 3.3 Loading different formats

The food company now has three sources for its assistant, in three formats (Table 3.1).

**Table 3.1.** The company's sources.

| Source | Format | Content |
|---|---|---|
| `Food_Recipe_Guide.pdf` | PDF, 2 pages | The four recipes from Lessons 1 and 2 |
| `pancakes.html` | Web page, from `https://recipes.example.com/pancakes` | A pancake recipe |
| `Kitchen_FAQ.md` | Markdown | Answers about fan ovens and storing cake |

Each format needs its own loader, because each stores text differently. Every loader, however, returns the same thing: a document with text and metadata. This is what allows the rest of the system to ignore the original format.

### 3.3.1 PDF files

A PDF describes how a page looks: each piece of text is placed at a position on the page. It does not record which lines form a paragraph. A PDF loader reads the PDF's **text layer**, page by page, and returns the text in reading order.

The extracted text of the recipe guide contains everything in the recipes, and four kinds of leftovers:

- **Page furniture.** The header "Food Recipe Guide · Spring edition" appears on both pages, and the footers "Page 1 of 2" and "Page 2 of 2" appear at the bottom.
- **Wrapped lines.** Each printed line becomes a separate line of text, so sentences are broken in the middle.
- **Broken words.** A word split across two lines with a hyphen, "min-" and "utes", is extracted as two pieces.
- **Ligatures.** Some fonts print "fl" and "fi" as a single character, such as "ﬂ". In the extracted text, "ﬂour" does not match a search for "flour".

Some PDFs are scanned images of paper and have no text layer at all. Their extracted text is empty, and they need **optical character recognition (OCR)**, which reads text from an image, before they can be used.

### 3.3.2 Web pages

A web page is written in HTML, which marks up the page's parts with tags such as `<nav>`, `<main>` and `<footer>`. Besides the content, a page usually contains **boilerplate**: navigation menus, cookie banners, related links, scripts and a footer.

Taking every piece of text from the pancake page gives 600 characters, including "We use cookies to improve your experience", "Shop", "Privacy" and "Follow us on social media". A web-page loader that keeps only the main content and removes the menus, banner, related links, script and footer gives 365 characters: the title, the ingredients and the method. About 40% of the page's text was boilerplate.

Every website is built differently, so the parts to remove must be checked for each site. Some pages also build their content with JavaScript after loading; these need a loader that runs the page in a browser.

### 3.3.3 Markdown files

Markdown is plain text with light formatting: `#` marks a heading, `**bold**` marks bold text, and `[text](address)` marks a link. Loading it needs no special library.

Two kinds of formatting are treated differently:

- **Headings are kept.** They show where each topic starts, which the text splitter can use in Lesson 4.
- **Inline formatting is removed.** The symbols `**`, `*` and the link syntax add nothing to the meaning. The link's address is not thrown away; it is kept in the metadata.

Table 3.2 summarises the three formats.

**Table 3.2.** Loading the three formats.

| Format | What the loader reads | Typical leftovers | Watch for |
|---|---|---|---|
| PDF | The text layer, page by page | Headers, footers, page numbers, wrapped lines, broken words, ligatures | Scanned pages with no text: they need OCR |
| Web page | The HTML, keeping the main content | Menus, cookie banners, related links, scripts, footers | Furniture inside the main content; pages built with JavaScript |
| Markdown | The file as text | Formatting symbols and link syntax | Keeping headings, which help splitting later |

## 3.4 Inspecting the extracted text

Extracted text should always be inspected before it is used. Problems are much easier to fix here than after the text has been split, embedded and stored.

Table 3.3 lists useful checks and what they found in the recipe guide. These values come from the companion notebook.

**Table 3.3.** Inspection checks, and the results for `Food_Recipe_Guide.pdf`.

| Check | What it reveals | Result for the guide |
|---|---|---|
| Length of the text | Empty or very short text, such as a scanned page | 1,048 characters over 2 pages |
| Page labels | Page numbers left in the text | 2 ("Page 1 of 2", "Page 2 of 2") |
| Lines repeated across pages | Headers and footers | 1 line, repeated on both pages |
| Words broken with a hyphen at a line end | Words split across lines | 1 ("min-" / "utes") |
| Unusual characters | Ligatures, symbols, wrongly decoded text | "ﬂ" |

The web page and the Markdown file passed every check, because their loaders had already removed the boilerplate and formatting.

## 3.5 Cleaning the text

Cleaning applies a set of rules, each fixing one kind of problem found during inspection. Table 3.4 shows the rules used for the recipe guide and how many changes each made.

**Table 3.4.** Cleaning rules applied to `Food_Recipe_Guide.pdf`.

| Rule | Before | After | Changes |
|---|---|---|---|
| Normalise characters | `strong ﬂour` | `strong flour` | 2 |
| Remove a header repeated on every page | `Food Recipe Guide · Spring edition` | (removed) | 2 |
| Remove page labels | `Page 2 of 2` | (removed) | 2 |
| Rejoin words broken across lines | `min-` / `utes` | `minutes` | 1 |
| Rejoin lines that continue a sentence | `200 ml warm water,` / `tomato sauce` | `200 ml warm water, tomato sauce` | 6 |
| Remove extra spaces and blank lines | Two or more spaces | One space | 0 |

After cleaning, the guide is 954 characters long and reads as four recipes, each with its heading, ingredients and method. It is exactly the text that Lessons 1 and 2 split into four chunks.

### Avoiding over-cleaning

Cleaning can also damage text. A tempting shortcut is to remove every character that is not plain English text (every non-ASCII character). Applied to the guide, it turns

> Bake at 180°C for 30–35 minutes

into

> Bake at 180C for 3035 minutes

The temperature loses its degree sign, and the baking time becomes a meaningless number. Three habits prevent this:

- **Use specific rules.** Each rule should target one problem that inspection found.
- **Check that the facts survive.** After cleaning, confirm that key values, such as "180°C" and "30–35 minutes", are still present.
- **Keep the original file.** If a rule turns out to be wrong, the document can be prepared again.

## 3.6 Organising documents with metadata

**Metadata** is information about a document that is stored with it. Lesson 1 introduced it as information kept alongside each chunk. Most of it is recorded here, at loading time, and every chunk inherits it from its document.

**Table 3.5.** Useful metadata fields.

| Field | Example | Used for |
|---|---|---|
| `source` | `Food_Recipe_Guide.pdf` | Identifying the document, and finding its records when it is re-indexed |
| `format` | `pdf` | Choosing the loader when the document is prepared again |
| `title` | `Food Recipe Guide` | Citing the source in an answer |
| `url` or `pages` | `https://recipes.example.com/pancakes`, or 2 pages | Letting the user open the original |
| `category` | `recipes` | Filtering, for example searching only recipes |
| `last_updated` | `2026-01-15` | Preferring current information, and noticing when to re-index |
| `language` | `en` | Choosing models and filtering by language |

Some metadata comes from the file itself, such as the number of pages, the web page's address or the Markdown file's main heading. Other fields, such as the category, are added by the people who manage the documents.

Metadata has three main uses:

- **Citation.** An answer can say where its information came from, for example "Food Recipe Guide (Food_Recipe_Guide.pdf, updated 2026-01-15)".
- **Filtering.** The system can search only some documents, for example only those in the `recipes` category.
- **Maintenance.** When a document changes, its `source` identifies every record to replace (Lesson 2, Section 2.6).

## 3.7 Worked example: three sources, three documents

Table 3.6 shows the result of preparing the company's three sources. The values come from the companion notebook. The sources and dates are fictional.

**Table 3.6.** The three sources before and after preparation.

| Source | Text after loading | After cleaning | Main changes | Metadata added |
|---|---|---|---|---|
| `Food_Recipe_Guide.pdf` | 1,048 characters | 954 characters | Header, page labels, broken word, wrapped lines and ligatures fixed | title, pages, category `recipes`, last updated 2026-01-15 |
| `pancakes.html` | 365 characters (600 before the boilerplate was removed) | 365 characters | Menu, cookie banner, related links, script and footer removed by the loader | title, URL, category `recipes`, last updated 2026-03-02 |
| `Kitchen_FAQ.md` | 331 characters (384 in the file, before the formatting was removed) | 331 characters | Bold, italic and link syntax removed by the loader; headings kept | title, link address, category `kitchen tips`, last updated 2026-02-20 |

The output is three clean documents with metadata, ready for the text splitter. Figure 3.2 shows the same preparation as an interactive model: select any component to see what it receives and produces in this example.

<!-- 3D MODEL: <agenticed-rag-preprocessing-3d></agenticed-rag-preprocessing-3d> -->

**Figure 3.2.** Document loading and preprocessing as an interactive 3D model.

## Summary

- The quality of a RAG system's answers depends on the quality of the text it indexes. Preparation errors are cheapest to fix before indexing.
- Preparation has five steps: load, extract, inspect, clean and add metadata. The result is a document: clean text plus metadata.
- Each format needs its own loader, but every loader produces the same kind of document.
- PDFs bring page furniture, wrapped lines, broken words and ligatures, and scanned PDFs need OCR. Web pages bring boilerplate such as menus, banners and footers. Markdown brings formatting symbols.
- Inspect the extracted text before cleaning it. Clean with specific rules, check that the facts survive, and keep the original files.
- Metadata such as the source, title, address, category and date makes answers traceable, lets the system filter documents, and identifies the records to replace when a document changes.

## Key terms

- **Boilerplate:** the parts of a web page that are not its content, such as menus, cookie banners, related links and footers.
- **Ligature:** a single character that stands for two letters, such as "ﬂ" for "fl".
- **Loader:** a component that reads a source in one format and returns its text as a document with metadata.
- **Metadata:** information about a document that is stored with it, such as its source, title and date.
- **Optical character recognition (OCR):** reading text from an image, needed for scanned documents that have no text layer.
- **Over-cleaning:** cleaning that removes or changes information the document needs, such as units or numbers.
- **Page furniture:** text repeated on every page for layout, such as headers, footers and page numbers.
- **Preprocessing:** preparing extracted text for indexing by inspecting it, cleaning it and adding metadata.
- **Text layer:** the machine-readable text stored in a PDF, separate from how the page looks.

## Quick check

**1. Why does the footer "Page 2 of 2" need to be removed before indexing?**
It would become part of the chocolate cake chunk, adding noise to its embedding and to every prompt that uses it.

**2. A PDF loader returns an empty text for one page. What is the likely cause?**
The page is a scanned image with no text layer, so it needs OCR before its text can be used.

**3. Why not simply remove every character that isn't plain English text?**
It damages the facts: "180°C for 30–35 minutes" becomes "180C for 3035 minutes".

**4. Give one use of the `source` metadata field.**
It identifies every record of a document, so they can all be replaced when the document is re-indexed. It also lets an answer cite where its information came from.

## Companion notebook

The notebook `lesson-03.ipynb` creates the company's three sources and prepares them. It loads the PDF with pypdf, the web page with Beautiful Soup and the Markdown file with plain Python, inspects each extracted text, cleans it with the rules in Table 3.4, and adds metadata. It shows what over-cleaning does to the cake recipe, and checks that the cleaned guide matches the text used in Lessons 1 and 2. In the exercise, the learner finds and removes a newsletter box on a new brownie page.

## Next lesson

Lesson 4 examines document chunking strategies: how the text splitter divides these documents into chunks, using fixed-size, sentence-based, paragraph-based and heading-based chunking, and how chunk size and overlap affect what is retrieved.
