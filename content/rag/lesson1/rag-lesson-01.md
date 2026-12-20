# Lesson 1: Introduction to Retrieval-Augmented Generation

## Learning objectives

By the end of this lesson, you will be able to:

1. Explain why a large language model cannot reliably answer questions about a specific document on its own.
2. Define Retrieval-Augmented Generation (RAG) and describe its three stages: retrieval, augmentation and generation.
3. Describe the indexing workflow and the query workflow of a RAG system, and the role of each step.
4. Explain the roles of chunking, embeddings, vector databases and similarity search.
5. Trace a single question through a RAG system from submission to final answer.
6. Identify situations in which RAG is appropriate, and describe its main limitations.

**Prerequisites.** A general understanding of what a large language model is. Embeddings are introduced in this lesson.
**Companion notebook.** `lesson-01.ipynb`

---

## 1.1 The problem: questions about specific documents

A large language model (LLM) generates text using patterns learned from its training data. This training gives it broad general knowledge, but it does not give it knowledge of every document an organisation holds.

Consider a food company that publishes a PDF recipe guide containing ingredients, preparation steps and baking instructions. A customer asks the company's chatbot:

> How long should I bake a chocolate cake, according to the recipe guide?

An LLM used on its own can only answer from its training data. It may give a reasonable general recommendation, but it cannot know what this particular guide specifies. The result may be an answer that sounds plausible but is not supported by the document.

This limitation has two causes:

- **No access to the document.** An LLM can use the contents of a document only if those contents are included in its input.
- **Fixed knowledge.** An LLM's built-in knowledge is fixed when training ends. It is not updated when a document is created or changed.

Retrieval-Augmented Generation addresses both causes.

## 1.2 What is Retrieval-Augmented Generation?

**Retrieval-Augmented Generation (RAG)** is a technique that retrieves relevant information from an external knowledge source and supplies it to an LLM, so that the model generates its answer from that information rather than from its training data alone.

The name describes the three stages of the process, summarised in Table 1.1.

**Table 1.1.** The three stages of RAG.

| Stage | Operation | In the worked example |
|---|---|---|
| Retrieval | The system searches the knowledge source for information relevant to the question. | The chocolate cake section of the recipe guide is found. |
| Augmentation | The retrieved information is combined with the question and instructions to form an **augmented prompt**. | The prompt contains the question, the cake section and an instruction to answer from it. |
| Generation | The LLM generates an answer from the augmented prompt. | The model states the baking time given in the guide. |

An answer produced in this way is **grounded**: it is based on the retrieved source material rather than on the model's general knowledge.

## 1.3 The architecture of a RAG system

A RAG system consists of two workflows that share a common store of data:

1. **The indexing workflow** prepares documents so that they can be searched. It runs before any questions are asked, and again whenever a document changes.
2. **The query workflow** answers questions. It runs each time a user submits a question.

The **vector database** connects the two workflows: the indexing workflow writes to it, and the query workflow searches it.

<!-- ANIMATION: <agenticed-rag-pipeline></agenticed-rag-pipeline> -->

**Figure 1.1.** The two workflows of a RAG system.

```
INDEXING WORKFLOW (before questions are asked)

  Document → Text extraction → Cleaning → Chunking → Embedding → Vector database
                                                                        │
QUERY WORKFLOW (for every question)                                     │
                                                                        ▼
  Question → Query embedding → Similarity search → Retrieved chunks → Augmented prompt → LLM → Answer
```

### 1.3.1 The indexing workflow

The indexing workflow converts a document into a form that can be searched by meaning. It consists of five steps.

1. **Text extraction.** The system extracts the text from the source file, for example a PDF.
2. **Cleaning.** Extraction errors, redundant whitespace and formatting artefacts are removed, so that later steps operate on clean text.
3. **Chunking.** The text is divided into smaller sections called **chunks**. Searching chunks rather than whole documents allows the system to retrieve only the passages relevant to a question, and keeps the augmented prompt within the model's context window. The number and size of chunks depend on the chunking strategy, which is examined in a later lesson.
4. **Embedding.** Each chunk is passed through an **embedding model**, which converts it into an **embedding**: a vector of numbers that represents the meaning of the text. Texts with similar meanings have embeddings that lie close together, even when they use different words.
5. **Storage.** Each embedding is stored in a **vector database** together with the original chunk text and **metadata**, such as the document name and the position of the chunk within it.

### 1.3.2 The query workflow

The query workflow uses the stored data to answer a question. It also consists of five steps.

1. **Query embedding.** The question is converted into an embedding using the **same embedding model** that was used during indexing. Embeddings produced by different models are not comparable, so the same model must be used in both workflows.
2. **Similarity search.** The vector database compares the query embedding with the stored chunk embeddings, typically using **cosine similarity**, and identifies the closest matches. Because the comparison is based on meaning, a chunk can be found even if it shares few words with the question.
3. **Retrieval.** The text of the most similar chunks, usually a small fixed number of them, is retrieved from the database.
4. **Augmentation.** The retrieved chunks are combined with the question and an instruction to form the augmented prompt.
5. **Generation.** The LLM generates an answer from the augmented prompt, and the answer is returned to the user.

Only the retrieved chunks are sent to the LLM, not the entire document. This keeps the prompt short and focuses the model on the relevant information.

## 1.4 Worked example

This section follows one question through a RAG system built on a single document, `Food_Recipe_Guide.pdf`, which contains recipes for pizza, burgers, pasta and chocolate cake. The guide and its contents are fictional and are used for illustration only.

**Indexing.** An administrator uploads the guide. The system extracts and cleans its text and divides it into chunks. One chunk contains the chocolate cake recipe, including its baking instructions. Each chunk is embedded and stored in the vector database with its text and metadata.

**Query embedding.** A user asks:

> How long should I bake a chocolate cake?

The question is converted into an embedding with the same embedding model.

**Similarity search and retrieval.** The query embedding is closest to the embedding of the chocolate cake chunk, because both concern baking a chocolate cake. That chunk is retrieved.

**Augmentation.** The system constructs the augmented prompt shown in Figure 1.2.

**Figure 1.2.** An augmented prompt.

```text
Answer the question using only the context below. If the context does not
contain the answer, say that the information is not available.

Context:
[Food_Recipe_Guide.pdf, chocolate cake section]
... Bake at 180°C for 30–35 minutes, until a skewer inserted into the
centre comes out clean ...

Question:
How long should I bake a chocolate cake?
```

The instruction to answer only from the context, and to say when the context is insufficient, reduces the likelihood that the model will fall back on its general knowledge.

**Generation.** The LLM generates the answer:

> According to the Food Recipe Guide, the chocolate cake should be baked at 180°C for 30–35 minutes.

The answer is grounded in the retrieved chunk and can be traced to its source through the stored metadata.

Figure 1.3 brings the whole worked example together in one model. Turn it, zoom in on any component, and select a component to see what it receives and what it produces. The moving dots follow the data through both workflows.

<!-- 3D MODEL: <agenticed-rag-3d-model></agenticed-rag-3d-model> -->

**Figure 1.3.** The worked example as an interactive 3D model.

## 1.5 Comparison of the two workflows

**Table 1.2.** The indexing and query workflows compared.

| | Indexing workflow | Query workflow |
|---|---|---|
| **When it runs** | Before questions are asked, and whenever a document changes | Each time a question is submitted |
| **Input** | Documents | A question |
| **Main steps** | Extract, clean, chunk, embed, store | Embed, search, retrieve, augment, generate |
| **Output** | Embeddings, chunk text and metadata in the vector database | A grounded answer |
| **Uses the LLM** | No | Yes, in the generation step |

Because the two workflows are separate, the knowledge available to a RAG system can be updated without changing the LLM. When a document changes, only its chunks are re-processed and their embeddings replaced in the vector database; the model does not need to be retrained.

## 1.6 When to use RAG

RAG is appropriate when answers must be based on a specific body of information that the model has not seen or that changes over time, for example:

- internal documents such as policies, manuals and product guides;
- information that is updated frequently, such as prices, schedules or stock levels;
- answers that must cite their source.

RAG is unnecessary when a question can be answered from general knowledge, such as a request to explain a widely known concept, or when the task does not depend on particular facts, such as rewriting a paragraph in a different tone.

## 1.7 Limitations of RAG

RAG improves the reliability of answers about specific documents, but it does not guarantee correctness. Four sources of error remain:

- **Retrieval errors.** If the search returns irrelevant chunks, or misses the chunk that contains the answer, the model may produce an incomplete or incorrect answer.
- **Source errors.** A RAG system is only as reliable as its documents. Incorrect or outdated content will be reproduced in its answers.
- **Generation errors.** Even with the correct context, the model may misinterpret it or add information that the context does not support.
- **Preparation errors.** Poor extraction, cleaning or chunking can split, corrupt or omit information, making it difficult or impossible to retrieve.

Later lessons examine techniques for reducing each of these errors.

## Summary

- An LLM used on its own cannot reliably answer questions about documents it has not seen, and its knowledge is fixed at the end of training.
- RAG retrieves relevant information from an external source, adds it to the prompt and has the LLM generate an answer grounded in that information.
- A RAG system has two workflows. The indexing workflow extracts, cleans, chunks, embeds and stores document content. The query workflow embeds the question, searches for similar chunks, retrieves them, augments the prompt and generates the answer.
- The same embedding model must be used in both workflows so that query and chunk embeddings can be compared.
- The knowledge of a RAG system can be updated by re-indexing documents, without retraining the model.
- RAG does not eliminate errors: retrieval, source content, generation and document preparation can each cause incorrect answers.

## Key terms

- **Augmented prompt:** a prompt that combines the user's question, retrieved context and instructions.
- **Chunk:** a section of a document, created so that relevant passages can be retrieved individually.
- **Cosine similarity:** a measure of how closely two embeddings point in the same direction, commonly used to compare a query with stored chunks.
- **Embedding:** a vector of numbers that represents the meaning of a piece of text.
- **Embedding model:** a model that converts text into embeddings.
- **Grounded answer:** an answer based on information supplied to the model from a source, rather than on its general knowledge.
- **Indexing workflow:** the process that extracts, cleans, chunks, embeds and stores documents before questions are asked.
- **Metadata:** information stored alongside each chunk, such as the document name and the chunk's position.
- **Query workflow:** the process that answers a question by retrieving relevant chunks and generating a grounded answer.
- **Retrieval-Augmented Generation (RAG):** a technique that retrieves relevant information from an external source and supplies it to an LLM to generate an answer.
- **Similarity search:** the identification of stored embeddings that are closest to a query embedding.
- **Vector database:** a database designed to store embeddings and to search them by similarity.

## Review questions

1. Give two reasons why an LLM used on its own may answer incorrectly when asked about a company's internal document.
2. Name the three stages of RAG and state what happens in each.
3. Which workflow runs before any questions are asked, and what does it store?
4. Why must the same embedding model be used during indexing and during querying?
5. A recipe guide is updated with a new baking time. What must be done so that the RAG system gives the new time, and does the LLM need to be retrained?
6. A RAG system retrieves the correct chunk, but its answer contains a detail that does not appear in the document. Which limitation does this illustrate?

### Answers

1. The model has no access to the document unless its contents are included in the input, and its built-in knowledge is fixed at the end of training.
2. Retrieval: relevant chunks are found in the knowledge source. Augmentation: the chunks are combined with the question and instructions to form an augmented prompt. Generation: the LLM produces an answer from the augmented prompt.
3. The indexing workflow. It stores each chunk's embedding, its original text and its metadata in the vector database.
4. Embeddings from different models are not comparable. Using the same model places the question and the chunks in the same embedding space, so their similarity can be measured.
5. The changed content must be re-indexed: its chunks are re-processed and their embeddings replaced in the vector database. The LLM does not need to be retrained.
6. A generation error: the model added information that the retrieved context does not support.

## Companion notebook

The notebook `lesson-01.ipynb` builds a minimal RAG system for the worked example. It divides a short recipe guide into chunks, embeds them, retrieves the chunk most similar to the question "How long should I bake a chocolate cake?", and constructs the augmented prompt. It concludes with an exercise in which the learner changes the question and observes which chunk is retrieved.

## Next lesson

Lesson 2 examines document chunking strategies: how chunk size, overlap and splitting method affect what is retrieved, and how they influence the quality of the answers a RAG system generates.
