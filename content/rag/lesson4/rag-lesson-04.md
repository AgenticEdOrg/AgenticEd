# Lesson 4: Document Chunking Strategies

## Learning objectives

By the end of this lesson, you will be able to:

1. Explain why documents are divided into chunks before they are embedded.
2. Describe and implement fixed-size, sentence-based, paragraph-based and heading-based chunking.
3. Explain the purpose of chunk overlap, and its cost.
4. Compare chunking strategies by what they retrieve, and choose one to suit a document.

**Prerequisites.** Lessons 1 to 3. This lesson splits the cleaned recipe guide from Lesson 3.
**Companion notebook.** `lesson-04.ipynb`

---

## 4.1 Why chunking matters

Lesson 3 produced clean documents. The next component of the indexing stage, the **text splitter** (Lesson 2), divides each document into **chunks**, and each chunk is embedded and stored separately.

Why not embed each document whole? The cleaned recipe guide shows three reasons. The numbers below come from the companion notebook, using the embedding model from Lessons 1 and 2.

- **A single vector blurs the meaning.** One vector for the whole guide must represent four recipes at once. For the question *How long should I bake a chocolate cake?* it scores 0.526. The chocolate cake recipe on its own scores 0.767.
- **Embedding models read a limited amount of text.** all-MiniLM-L6-v2 reads at most 256 tokens. The guide is 249 tokens, just under the limit. A slightly longer guide would be cut off, and the text after the limit would never be embedded or found.
- **The prompt should contain only what is relevant.** If the whole guide were retrieved, all four recipes would be sent to the LLM for a question about one of them.

Chunking solves these problems, but it raises a new one: **where to cut**. A chunk that is too large mixes several topics, as the whole guide does. A chunk that is too small, or cut in the wrong place, loses the information or context needed to answer. The strategies in this lesson are different answers to the question of where to cut.

## 4.2 Measuring chunk size

Chunk size can be measured in three units:

- **Characters.** Easy to count, and used by many splitters. The cleaned guide is 954 characters.
- **Tokens.** What the embedding model and the LLM actually read. In English, one token is on average about four characters. The guide is 249 tokens.
- **Words or sentences.** Natural for people, but less precise.

Whatever the unit, every chunk must fit within the embedding model's limit, 256 tokens for the model in this course. The companion notebook prints both the characters and the tokens of every chunk, so the limit can be checked.

## 4.3 Four chunking strategies

Each strategy below was applied to the cleaned guide in the companion notebook. Each was then tested with the same question, *How long should I bake a chocolate cake?*: which chunk is retrieved, with what similarity score, and does it contain the answer, "Bake at 180°C for 30–35 minutes"?

<!-- ANIMATION: <agenticed-rag-chunking></agenticed-rag-chunking> -->

**Figure 4.1.** The recipe guide split in four ways, and what each retrieves.

```
FIXED-SIZE        |Pizza Ingredients: 300 g …|…or 10–12 minutes. Burger…|…|…Bake at 180°C f|or 30–35 minutes…|
SENTENCE-BASED    |sentences …|sentences …|…|Pour the batter into the tin. Bake at 180°C for 30–35 minutes…|
PARAGRAPH-BASED   |Pizza … Burger … (page 1)          |Pasta … Chocolate Cake … (page 2)        |
HEADING-BASED     |Pizza …        |Burger …       |Pasta …        |Chocolate Cake … 30–35 minutes …    |
```

### 4.3.1 Fixed-size chunking

**Fixed-size chunking** cuts the text every *n* characters (or tokens), wherever that falls. It needs no knowledge of the document, so it works on any text, and it gives chunks of predictable size.

Its weakness is that the cuts ignore the text. With chunks of 220 characters, the guide is divided into 5 chunks:

- Chunk 4 begins in the middle of a word: "ents:", the end of "Ingredients".
- The answer is cut in two. Chunk 4 ends with "Bake at 180°C f" and chunk 5 begins with "or 30–35 minutes".
- The best match for the question is chunk 4, with a score of 0.467. It contains the temperature but **not the baking time**, so the LLM cannot answer correctly.

### 4.3.2 Sentence-based chunking

**Sentence-based chunking** splits the text into sentences, then groups whole sentences until the next one would make the chunk too large. No sentence is ever cut.

With a maximum of 200 characters, the guide is divided into 6 chunks. The best match scores 0.520 and contains the whole answer sentence, but it begins *Pour the batter into the tin. Bake at 180°C for 30–35 minutes…* The heading "Chocolate Cake" fell into the previous chunk, so this chunk never says which recipe it belongs to. Grouping by sentence keeps sentences whole, but it can separate a sentence from its **context**.

### 4.3.3 Paragraph-based chunking

**Paragraph-based chunking** splits the text wherever the document has a paragraph break, usually a blank line. In well-written prose, a paragraph is one idea, so a paragraph makes a natural chunk.

The cleaned guide has only one blank line, where its two pages met. Paragraph splitting therefore gives 2 chunks, each containing two recipes (428 and 524 characters). The best match scores 0.541 and contains the answer, but also the whole pasta recipe, which the LLM must read past. Paragraph-based chunking is only as good as the document's paragraphs.

### 4.3.4 Heading-based chunking

**Heading-based chunking** splits the text at each heading, so that each chunk is one section, from its heading to the next. In Markdown, headings are marked with `#`. In the cleaned guide, which came from a PDF, a heading is a short line that does not end like a sentence.

Heading-based chunking divides the guide into 4 chunks, one per recipe. These are exactly the chunks used in Lessons 1 and 2. The best match is the whole chocolate cake recipe, with a score of 0.767: the right recipe, its heading, its ingredients and its method, and nothing else.

Its limitation is that it needs headings. A document without them, or with very long sections, needs another strategy, or a second split within each section.

## 4.4 Chunk overlap

**Chunk overlap** makes each chunk repeat the last part of the chunk before it, so that text near a cut appears whole in at least one chunk. It is used mainly with fixed-size chunking.

Repeating the fixed-size split of Section 4.3.1 with an overlap of 50 characters gives 6 chunks instead of 5. One chunk now contains the whole sentence "Bake at 180°C for 30–35 minutes", and it is the best match, with a score of 0.576.

Overlap has costs:

- **More chunks.** Repeated text means more vectors to store and search: 6 instead of 5 here, and many more in a large collection.
- **Repeated text in the prompt.** When two neighbouring chunks are both retrieved, the overlapping text is sent to the LLM twice.
- **No guarantee.** A slightly different size or overlap can place the answer on a boundary again, because the cuts still ignore the text.

A common starting point is an overlap of 10–20% of the chunk size.

## 4.5 Comparing and choosing a strategy

Table 4.1 compares the strategies on the cake question. The values come from the companion notebook.

**Table 4.1.** Chunking the recipe guide: the best match for *How long should I bake a chocolate cake?*

| Strategy | Chunks | Best match | Score | Contains the answer? |
|---|---|---|---|---|
| No splitting (whole guide) | 1 | All four recipes | 0.526 | Yes, among three other recipes |
| Fixed-size, 220 characters | 5 | End of the cake recipe, cut off | 0.467 | **No**: the time is in the next chunk |
| Fixed-size, 220 characters, 50 overlap | 6 | End of the cake recipe | 0.576 | Yes |
| Sentence-based, up to 200 characters | 6 | The last two sentences, without the heading | 0.520 | Yes, but not which recipe |
| Paragraph-based | 2 | Pasta and chocolate cake | 0.541 | Yes, with the pasta recipe too |
| Heading-based | 4 | The whole chocolate cake recipe | 0.767 | Yes |

The best strategy depends on the documents and the questions. Table 4.2 gives a starting point.

**Table 4.2.** Choosing a chunking strategy.

| Documents | Suggested strategy | Why |
|---|---|---|
| Structured, with clear headings: manuals, guides, policies, recipe books | Heading-based | Each chunk is a whole section, with its heading as context |
| Well-written prose with real paragraphs: articles, reports | Paragraph-based, with a maximum size | Each paragraph is usually one idea |
| Plain text without structure: reviews, emails, transcripts | Sentence-based, with a maximum size | Sentences are never cut |
| Unknown or mixed text, or a first experiment | Fixed-size with 10–20% overlap | Works on anything; a baseline to compare others against |

Strategies are often combined. A common approach splits by heading first, then splits any section that is still too long by paragraph or sentence, with a small overlap. Whatever the strategy, test it with real questions, as in Table 4.1, and check that the best match contains the answer.

As in Lesson 2, every chunk keeps its document's metadata and adds its own, such as the section and its position, so that answers can be traced. Changing the strategy or its settings means re-indexing every document (Lesson 2, Table 2.6).

Figure 4.2 shows the four strategies as an interactive model. Select a splitter or its chunks to see what it produced for the recipe guide.

<!-- 3D MODEL: <agenticed-rag-chunking-3d></agenticed-rag-chunking-3d> -->

**Figure 4.2.** The four chunking strategies as an interactive 3D model.

## Summary

- Documents are split into chunks so that each vector represents one idea, each chunk fits the embedding model's limit, and only relevant text reaches the prompt.
- Chunk size can be measured in characters, tokens or sentences, and every chunk must fit the embedding model's token limit.
- Fixed-size chunking is simple and works on any text, but its cuts can split words and sentences, including the answer.
- Overlap repeats text across cuts so that sentences near a boundary survive whole, at the cost of more chunks and repeated text.
- Sentence-, paragraph- and heading-based chunking cut at natural boundaries. For the recipe guide, heading-based chunking gives the best result: one whole recipe per chunk.
- Choose a strategy to suit the documents, and test it with real questions.

## Key terms

- **Chunk overlap:** text repeated at the start of a chunk from the end of the chunk before, so that text near a cut appears whole in one chunk.
- **Chunk size:** the length of a chunk, measured in characters, tokens or sentences.
- **Chunking:** dividing a document into smaller pieces for embedding and retrieval.
- **Fixed-size chunking:** cutting text every fixed number of characters or tokens.
- **Heading-based chunking:** cutting text at each heading, so that each chunk is one section.
- **Paragraph-based chunking:** cutting text at paragraph breaks.
- **Sentence-based chunking:** grouping whole sentences into chunks up to a maximum size.
- **Text splitter:** the component that divides documents into chunks.
- **Token limit:** the maximum number of tokens an embedding model reads; text beyond it is ignored.

## Quick check

**1. Why not embed the whole recipe guide as one chunk?**
One vector would have to represent four recipes, so it matches the cake question less well (0.526 against 0.767). It would also send all four recipes to the LLM, and a longer guide would go past the model's 256-token limit.

**2. What went wrong with fixed-size chunks of 220 characters?**
The cut fell inside the answer: "Bake at 180°C f" ended one chunk and "or 30–35 minutes" started the next, so the best match didn't contain the baking time.

**3. What does chunk overlap fix, and what does it cost?**
It repeats text across cuts so a sentence near a boundary appears whole in one chunk. It costs more chunks to store and search, and repeated text in the prompt.

**4. Which strategy would you choose for a product manual with clear section headings?**
Heading-based chunking: each chunk is one whole section, with its heading as context.

## Companion notebook

The notebook `lesson-04.ipynb` splits the cleaned recipe guide from Lesson 3 in five ways: fixed-size, fixed-size with overlap, sentence-based, paragraph-based and heading-based. It prints every chunk with its size in characters and tokens, tests each strategy with the chocolate cake question, and builds Table 4.1. In the exercises, the learner looks for a fixed size and overlap that keep the answer whole, and tests the strategies with a question about the pizza.

## Next lesson

Lesson 5 examines embeddings and vector databases: how the chunks are turned into vectors, how those vectors are stored, and how different vector databases compare.
