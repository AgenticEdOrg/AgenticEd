# Lesson 2: Understanding RAG Architecture

## Learning objectives

By the end of this lesson, you will be able to:

1. Identify the main components of a RAG architecture.
2. Describe the role of document loaders, text splitters, embedding models, vector databases, retrievers and LLMs, and state what each one receives and produces.
3. Differentiate between the indexing stage and the query-answering stage, and name the components each stage uses.
4. Trace a user query through a RAG pipeline, component by component.
5. Predict which stage must run again when a component or a document changes.

**Prerequisites.** Lesson 1. This lesson continues its worked example, `Food_Recipe_Guide.pdf`.
**Companion notebook.** `lesson-02.ipynb`

---

## 2.1 From steps to components

Lesson 1 described *what happens* in a RAG system: the steps of the indexing workflow and the query workflow. This lesson describes *what does the work*: the components that carry out those steps, and how they connect.

A **RAG architecture** is the set of components that make up a RAG system, together with the connections between them. Each component has one job, a defined input and a defined output. The output of one component becomes the input of the next, as in an assembly line.

Thinking in components has two practical benefits:

- **Each part can be understood and tested on its own.** When an answer is wrong, the fault can be traced to the component that produced the wrong output.
- **Each part can be replaced on its own.** A PDF loader can be replaced by a web-page loader, or one vector database by another, without rewriting the rest of the system, provided the new component accepts the same input and produces the same output.

## 2.2 The six components

Table 2.1 lists the six main components of a RAG architecture.

**Table 2.1.** The components of a RAG architecture.

| Component | Role | Receives | Produces | Stage |
|---|---|---|---|---|
| Document loader | Reads a source file and extracts its text | A file, such as a PDF | A document: text plus metadata | Indexing |
| Text splitter | Divides a document into chunks | A document | Chunks, each with metadata | Indexing |
| Embedding model | Converts text into an embedding | Text | A vector of numbers | Both |
| Vector database | Stores embeddings and searches them by similarity | Records to store, or a query vector to search with | Stored records, or the closest records with their scores | Both |
| Retriever | Finds the chunks relevant to a question | A question | The most relevant chunks | Query answering |
| LLM | Generates the answer | An augmented prompt | An answer | Query answering |

Table 2.2 maps the ten steps of Lesson 1 onto these components.

**Table 2.2.** The steps of Lesson 1 and the components that carry them out.

| Lesson 1 step | Component |
|---|---|
| Text extraction | Document loader |
| Cleaning | Document loader, or a preprocessing step after it (Lesson 3) |
| Chunking | Text splitter |
| Embedding | Embedding model |
| Storage | Vector database |
| Query embedding | Embedding model, called by the retriever |
| Similarity search | Vector database, called by the retriever |
| Retrieval | Retriever |
| Augmentation | Prompt template (application code) |
| Generation | LLM |

Augmentation is not one of the six components. It is carried out by a **prompt template**: a fixed piece of text with places for the question and the retrieved chunks. The application code fills in the template and passes the result to the LLM. The application code that connects the components in this way is called **orchestration**.

### 2.2.1 Document loader

A **document loader** reads a source file and returns its text as a **document**: the text together with metadata describing where it came from.

In the worked example, a PDF loader reads `Food_Recipe_Guide.pdf` and returns one document. Its text contains the four recipes, and its metadata records the source file name and its two pages.

Each file format needs its own loader: a PDF loader, a web-page loader, a Markdown loader and so on. Because every loader produces the same kind of output, a document, the rest of the system does not need to know which format the text came from. Lesson 3 examines loading and preprocessing in detail.

### 2.2.2 Text splitter

A **text splitter** divides a document into chunks. Each chunk keeps the document's metadata and adds its own, such as the section it belongs to and its position in the document.

In the worked example, the splitter divides the guide at each recipe heading. It produces four chunks, shown in Table 2.3. Their lengths are measured in **tokens**, the word pieces that the embedding model reads.

**Table 2.3.** The four chunks of the recipe guide.

| Position | Section | Length |
|---|---|---|
| 1 | Pizza | 66 tokens |
| 2 | Burger | 53 tokens |
| 3 | Pasta | 50 tokens |
| 4 | Chocolate Cake | 86 tokens |

Splitting by heading is only one strategy. Lesson 4 compares fixed-size, sentence-based, paragraph-based and heading-based splitting, and the use of overlap between chunks.

### 2.2.3 Embedding model

An **embedding model** converts a piece of text into an embedding: a vector of numbers that represents its meaning. The model used throughout this course, all-MiniLM-L6-v2, produces 384 numbers for each text and reads at most 256 tokens; any text beyond that limit is ignored.

The embedding model is used in **both** stages. During indexing it embeds every chunk; during query answering it embeds the question. The same model must be used for both, because embeddings from different models are not comparable.

### 2.2.4 Vector database

A **vector database** stores embeddings and searches them by similarity. Each entry is a **record** made up of four parts:

- an **identifier**, such as `Food_Recipe_Guide.pdf#4`;
- the **vector**, 384 numbers for this embedding model;
- the **chunk text**, so that the text can be returned when the record is found;
- the **metadata**, such as the source, section and position.

The vector database also has two roles. During indexing it **adds** records. During query answering it **searches** them: given a query vector, it returns the records whose vectors are closest, each with a similarity score. Examples of vector databases include FAISS, Chroma and pgvector; Lesson 5 compares them.

### 2.2.5 Retriever

A **retriever** receives a question and returns the chunks most relevant to it. It does not store anything itself. Instead, it uses two other components: it asks the embedding model to embed the question, and it asks the vector database to search with the resulting vector.

A retriever is usually configured with two settings:

- **k**, the maximum number of chunks to return;
- a **minimum score**, below which a chunk is not returned even if it is among the top k.

In this lesson the retriever returns at most two chunks (`k = 2`) with a minimum score of 0.4. Section 2.5 shows why the minimum score matters.

### 2.2.6 LLM

The **LLM** receives the augmented prompt and generates the answer. It is the only component that generates text, and it is used only in the query-answering stage.

The LLM does not search the vector database and does not know that a retriever exists. Everything it knows about the recipe guide arrives in the prompt. This is why the quality of the answer depends on the quality of the retrieved chunks.

## 2.3 The indexing stage and the query-answering stage

The six components are arranged in two stages, as Lesson 1 introduced.

- The **indexing stage** prepares the knowledge. It runs before any questions are asked, and again whenever a document changes. Its speed matters less, because no user is waiting for it.
- The **query-answering stage** answers one question. It runs every time a user asks something, so its speed matters: a user is waiting for the answer.

Table 2.4 shows which components each stage uses.

**Table 2.4.** The components used by each stage.

| Component | Indexing stage | Query-answering stage |
|---|---|---|
| Document loader | Loads each document | Not used |
| Text splitter | Splits each document into chunks | Not used |
| Embedding model | Embeds each chunk | Embeds the question |
| Vector database | Adds a record for each chunk | Searches the records |
| Retriever | Not used | Finds the relevant chunks |
| LLM | Not used | Generates the answer |

Two components are **shared**: the embedding model and the vector database. They are the link between the stages. The indexing stage writes to the vector database, and the query-answering stage reads from it, through the same embedding model.

<!-- ANIMATION: <agenticed-rag-architecture></agenticed-rag-architecture> -->

**Figure 2.1.** The components of a RAG system, and the data each passes to the next.

```
INDEXING STAGE (before questions are asked)

  Food_Recipe_Guide.pdf → Document loader → Text splitter → Embedding model → Vector database
                                                              (shared)          (shared)
                                                                 ▲                  ▲
QUERY-ANSWERING STAGE (for every question)                       │ embed            │ search
                                                                 │                  │
  Question → Retriever ──────────────────────────────────────────┴──────────────────┘
                 │
                 └─→ Retrieved chunks → Prompt template → LLM → Answer
```

## 2.4 Tracing a query through the pipeline

This section follows the question from Lesson 1 through each component and records what each one receives and produces. The indexing stage has already run: the vector database holds the four records of Table 2.3. The scores below are real values computed with all-MiniLM-L6-v2. The recipe guide itself is fictional.

A user asks:

> How long should I bake a chocolate cake?

**Table 2.5.** One question traced through the query-answering stage.

| # | Component | Receives | Produces |
|---|---|---|---|
| 1 | Retriever | The question | A request to the embedding model |
| 2 | Embedding model | The question text | A query vector of 384 numbers, beginning 0.054, 0.028, 0.025, … |
| 3 | Vector database | The query vector | Four records with scores: Chocolate Cake 0.767, Pizza 0.242, Burger 0.121, Pasta 0.069 |
| 4 | Retriever | The four scored records | One chunk: Chocolate Cake. Pizza is among the top two but falls below the minimum score of 0.4 |
| 5 | Prompt template | The question and the Chocolate Cake chunk | The augmented prompt shown in Figure 1.2 of Lesson 1 |
| 6 | LLM | The augmented prompt | *According to the Food Recipe Guide, the chocolate cake should be baked at 180°C for 30–35 minutes.* |

Three points stand out in the trace.

- **The question is embedded, not the answer.** The vector database never sees the question text; it receives only the query vector.
- **The retriever decides what the LLM sees.** Of the four recipes, only one reaches the prompt.
- **Each step can be checked separately.** If the answer were wrong, the trace would show whether the fault lay in retrieval (step 4) or in generation (step 6).

Figure 2.2 shows the same architecture as an interactive model. The indexing stage and the query-answering stage stand on separate platforms, and the shared components sit between them. Select any component to see what it receives and what it produces in this example.

<!-- 3D MODEL: <agenticed-rag-architecture-3d></agenticed-rag-architecture-3d> -->

**Figure 2.2.** The RAG architecture as an interactive 3D model.

## 2.5 When the question cannot be answered

A user asks a question that the recipe guide does not cover:

> How do I make sushi rice?

The vector database still returns four scored records, because similarity search always returns the closest matches, even when none of them is relevant. The highest score is Pasta, at 0.344.

This is where the retriever's minimum score is useful. No record reaches 0.4, so the retriever returns **no chunks**. The system can then tell the user that the information is not available, without sending an irrelevant recipe to the LLM.

The minimum score is a trade-off. Set too high, it rejects chunks that would have answered the question. Set too low, it lets irrelevant chunks through. A suitable value depends on the embedding model and the documents, and is found by testing with real questions. Lesson 9 covers how to evaluate such settings.

## 2.6 Changing one part of the system

Because each component has a defined job, a change to one part affects only the stage that uses it. Table 2.6 shows what must run again after common changes.

**Table 2.6.** The effect of common changes.

| Change | What must run again |
|---|---|
| A new document is added | The indexing stage, for that document only |
| A document is edited | The indexing stage, for that document only; its old records are replaced |
| The LLM is replaced | Nothing; the next question uses the new LLM |
| The retriever's k or minimum score is changed | Nothing; the next question uses the new settings |
| The text splitter is changed | The indexing stage, for every document |
| The embedding model is replaced | The indexing stage, for every document, because the old vectors cannot be compared with the new model's vectors |

**Example: adding a document.** The food company publishes a second guide, `Dessert_Guide.pdf`, which contains a brownie recipe. A user asks:

> How long do I bake brownies?

Before the new guide is indexed, the closest record is the Chocolate Cake chunk, with a score of 0.498. It passes the minimum score, so the cake recipe is sent to the LLM. The prompt's instruction to answer only from the context, and to say when the context does not contain the answer, is what prevents the model from giving the cake's baking time for brownies.

After the indexing stage runs for `Dessert_Guide.pdf` alone, the Brownies chunk scores 0.715 and is retrieved first. The LLM, the retriever and the four existing records are unchanged.

## Summary

- A RAG architecture consists of six main components: a document loader, a text splitter, an embedding model, a vector database, a retriever and an LLM. A prompt template, filled in by the application code, carries out augmentation.
- Each component has one job, a defined input and a defined output, so it can be tested and replaced on its own.
- The indexing stage uses the loader, splitter, embedding model and vector database. The query-answering stage uses the retriever, embedding model, vector database and LLM.
- The embedding model and the vector database are shared by both stages and link them.
- The retriever embeds the question, searches the vector database, and applies its k and minimum-score settings to decide which chunks the LLM sees.
- Adding or editing a document re-runs indexing for that document only. Replacing the embedding model or the text splitter requires every document to be re-indexed. Replacing the LLM requires no re-indexing.

## Key terms

- **Component:** a part of a RAG system with one job, a defined input and a defined output.
- **Document:** the output of a document loader: the text of a source file together with its metadata.
- **Document loader:** a component that reads a source file and returns its text as a document.
- **Indexing stage:** the stage that loads, splits, embeds and stores documents before questions are asked.
- **k:** the maximum number of chunks a retriever returns.
- **Minimum score:** a similarity threshold below which the retriever does not return a chunk.
- **Orchestration:** the application code that passes the output of each component to the next.
- **Prompt template:** a fixed text with places for the question and the retrieved chunks, used to build the augmented prompt.
- **Query-answering stage:** the stage that answers a question by retrieving relevant chunks and generating an answer from them.
- **RAG architecture:** the set of components that make up a RAG system and the connections between them.
- **Record:** an entry in a vector database, made up of an identifier, a vector, the chunk text and metadata.
- **Retriever:** a component that returns the chunks most relevant to a question, using the embedding model and the vector database.
- **Text splitter:** a component that divides a document into chunks.
- **Token:** a word or part of a word, as read by a model.

## Quick check

**1. Which two components are used by both the indexing stage and the query-answering stage?**
The embedding model and the vector database. Indexing writes chunk vectors into the database; query answering embeds the question and searches the database.

**2. What does the retriever do, and what does it store?**
It finds the chunks relevant to a question by calling the embedding model and the vector database. It stores nothing itself.

**3. Pizza is the second-closest chunk for the chocolate cake question. Why isn't it sent to the LLM?**
Its score, 0.242, is below the retriever's minimum score of 0.4.

**4. The company replaces its embedding model. What must run again?**
The indexing stage, for every document, because vectors from the old model can't be compared with vectors from the new one.

## Companion notebook

The notebook `lesson-02.ipynb` builds the RAG system of this lesson from six separate components: a loader, a splitter, an embedding model, a vector database, a retriever and a stand-in for the LLM. It connects them into an indexing pipeline and a query pipeline, and prints what each component receives and produces as the question *How long should I bake a chocolate cake?* passes through. In the exercises, the learner changes the retriever's settings and adds `Dessert_Guide.pdf` to the knowledge base without changing any other component.

## Next lesson

Lesson 3 examines the first component in detail: document loading and preprocessing. It covers loading PDFs, web pages and Markdown files, cleaning the extracted text, and organising documents with metadata.
