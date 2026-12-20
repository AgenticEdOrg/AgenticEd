# Lesson 5: Embeddings and Vector Databases

## Learning objectives

By the end of this lesson, you will be able to:

1. Explain what a text embedding is and what it represents.
2. Explain how semantic similarity is represented and measured as numbers.
3. Generate embeddings with an embedding model.
4. Explain the role of a vector database in a RAG system.
5. Describe FAISS and Chroma, store and search embeddings with each, and compare them.

**Prerequisites.** Lessons 1 to 4. This lesson embeds the chunks prepared in Lessons 3 and 4.
**Companion notebook.** `lesson-05.ipynb`

---

## 5.1 From text to numbers

Lesson 4 produced chunks of text. A computer cannot compare the *meaning* of two texts directly, but it can compare numbers. An **embedding** is a representation of a text as a vector: a fixed-length list of numbers, produced by an **embedding model**, that captures the text's meaning.

The embedding model used throughout this course, all-MiniLM-L6-v2, always produces **384 numbers**, whether the text is a short question or a whole recipe. For the question *How long should I bake a chocolate cake?* the first eight are:

> 0.054, 0.028, 0.025, 0.016, −0.049, 0.012, −0.076, −0.054, …

No single number has a meaning of its own: there is no "cake" number or "time" number. The meaning lies in the **position** of the whole vector, compared with the positions of other vectors. A useful picture is a map with 384 directions instead of two, on which every text is a point, and texts with similar meanings are close together.

An embedding model learns these positions during training, by reading very large amounts of text and learning to place texts that are used in similar ways close together. This is why it can recognise that "cocoa sponge" and "chocolate cake" are related, although they share no words.

## 5.2 Semantic similarity as numbers

**Semantic similarity** is similarity of meaning. With embeddings, it becomes a calculation: the closer two vectors are, the more similar the meanings of their texts.

Table 5.1 compares the question with five other sentences, using all-MiniLM-L6-v2. The values come from the companion notebook.

**Table 5.1.** Similarity to *How long should I bake a chocolate cake?*

| Sentence | Cosine similarity | Why |
|---|---|---|
| How many minutes does the chocolate cake need in the oven? | 0.844 | Same meaning, many shared words |
| What is the baking time for a cocoa sponge? | 0.646 | Same meaning, almost no shared words |
| Is chocolate cake bad for dogs? | 0.560 | Shares "chocolate cake", different question |
| Where can I buy a chocolate bar? | 0.385 | Shares one word, different meaning |
| How do I change a car tyre? | 0.041 | Unrelated |

The cocoa sponge sentence shares almost no words with the question, yet it scores higher than the dog sentence, which shares "chocolate cake". The embedding follows meaning more than shared words. It is not perfect: the dog sentence still scores fairly high, because it is about the same food.

### 5.2.1 Measuring closeness

Three measures are commonly used:

- **Cosine similarity** measures how closely two vectors point in the same direction, from −1 (opposite) through 0 (unrelated) to 1 (the same direction). It was introduced in Lesson 1.
- **Dot product** multiplies matching numbers and adds the results.
- **Euclidean distance** is the straight-line distance between the two points. Unlike the other two, **smaller means closer**.

Many embedding models, including all-MiniLM-L6-v2, scale every vector to a length of 1, a step called **normalisation**. For normalised vectors the dot product equals the cosine similarity, and all three measures rank results in the same order. Some databases report **cosine distance** instead, which is 1 minus the cosine similarity: a similarity of 0.767 is a cosine distance of 0.233. When reading results, always check whether higher or lower means closer.

## 5.3 Generating embeddings

An embedding model is called at two moments in a RAG system (Lesson 2):

- **At indexing time**, once for every chunk. The chunks can be embedded in batches, which is much faster than one at a time.
- **At query time**, once for every question, using the **same model**.

In Python, with the sentence-transformers library, both are one line:

```python
from sentence_transformers import SentenceTransformer
model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")
chunk_vectors = model.encode(chunk_texts)     # one vector per chunk: shape (number of chunks, 384)
question_vector = model.encode(question)      # shape (384,)
```

Three properties of the model matter when choosing or using one:

- **Dimensions.** The number of values per vector: 384 here. Larger models often produce 768 or more, which can capture meaning more finely but takes more storage.
- **Token limit.** The longest text the model reads: 256 tokens here. Lesson 4 made sure every chunk fits.
- **Consistency.** Vectors from different models cannot be compared. Changing the model means re-embedding every chunk.

**Storage.** Each number is stored as a 4-byte value, so a 384-number vector takes 1,536 bytes. The company's 7 chunks need 10,752 bytes. A million chunks would need about 1.5 GB for the vectors alone, which is one reason specialised storage is needed.

## 5.4 A map of meaning

The company's knowledge now consists of seven chunks from three sources (Lessons 3 and 4): the four recipes from the guide, the pancake web page, and two sections of the kitchen FAQ, "Fan ovens" and "Storing chocolate cake".

The 384 numbers cannot be drawn, but they can be squeezed onto a flat map with a technique called **principal component analysis (PCA)**, which keeps the two directions in which the vectors differ most. Figure 5.1 shows the result.

<!-- ANIMATION: <agenticed-rag-embeddings></agenticed-rag-embeddings> -->

**Figure 5.1.** From text to vectors, from vectors to a map, and from a map to a vector database.

On the map, the savoury recipes, pizza, pasta and burger, lie on one side. The chocolate cake recipe and the two kitchen tips about cake and ovens lie together on the other, and the three test questions land among them.

The map is only a picture. It keeps 55% of the variation between the vectors, so some distances are distorted. On the map, the baking question appears closer to the storage tip than to the cake recipe, but in the full 384 numbers the cake recipe is closer (0.767 against 0.664). Searches always use the full vectors.

## 5.5 The role of a vector database

A **vector database** stores embeddings and finds the ones nearest to a query vector. Lesson 2 described its two roles: during indexing it **adds** records, and during query answering it **searches** them. Each record holds an identifier, the vector, the chunk text and its metadata.

A vector database provides more than a list of vectors:

- **Fast search.** Comparing a question with every stored vector is called **exact** search. It is quick for thousands of vectors, but slow for millions. **Approximate nearest neighbour (ANN)** search uses an index that checks only the most promising regions of the space. It is much faster, and occasionally misses a close match. A common ANN index is **HNSW** (Hierarchical Navigable Small World), which links each vector to its neighbours.
- **Text and metadata with results**, so that the retriever can build the prompt and cite the source.
- **Filtering**, such as searching only the "kitchen tips" category.
- **Updates and deletion**, so a changed document can be re-indexed (Lesson 2, Section 2.6).
- **Persistence**, saving the data to disk so it survives a restart.

## 5.6 FAISS and Chroma

This course uses two popular, free options. Both are used in the companion notebook with the same vectors.

### 5.6.1 FAISS

**FAISS** (Facebook AI Similarity Search) is an open-source library for fast vector search. It keeps vectors in an **index** in memory. The simplest index, `IndexFlatIP`, compares the query with every vector using the dot product, which is exact. Other index types use approximate search for very large collections.

FAISS stores **only vectors**. A search returns positions and scores, and the application must keep the chunk texts and metadata itself, in the same order, to look them up.

```python
import faiss
index = faiss.IndexFlatIP(384)                    # exact search with the dot product
index.add(chunk_vectors)
scores, positions = index.search(question_vectors, 3)   # top 3 for each question
```

### 5.6.2 Chroma

**Chroma** is an open-source vector database. It stores each record's vector **together with** its text and metadata, so results come back complete. It supports filtering by metadata and can save its data to disk. It uses HNSW for approximate search.

```python
import chromadb
client = chromadb.PersistentClient(path="vector_store")     # or EphemeralClient() for memory only
collection = client.create_collection("company_docs", metadata={"hnsw:space": "cosine"})
collection.add(ids=ids, embeddings=chunk_vectors, documents=chunk_texts, metadatas=metadatas)
results = collection.query(query_embeddings=[question_vector], n_results=3, where={"category": "recipes"})
```

Chroma can also call an embedding model itself if it is given texts instead of vectors. The companion notebook passes its own vectors, so that FAISS and Chroma use exactly the same embeddings.

### 5.6.3 Comparing them

**Table 5.2.** FAISS and Chroma compared.

| | FAISS | Chroma |
|---|---|---|
| What it is | A library: an index of vectors | A database: vectors, texts and metadata |
| Stores text and metadata | No: the application keeps them | Yes |
| Filtering by metadata | Not built in | Yes |
| Saving to disk | The application saves the index file | Built in |
| Search | Exact or approximate; very fast at large scale | Approximate (HNSW) |
| Results | Similarity scores (dot product) | Distances (cosine distance, if chosen) |
| Suits | Very large collections, custom systems, research | Applications that need documents, metadata and filters with little setup |

Other options follow the same ideas. **pgvector** adds vector search to the PostgreSQL database, which suits teams that already use it. Managed services such as **Pinecone**, **Qdrant**, **Weaviate** and **Milvus** run the vector database as a service, for large or shared systems.

## 5.7 Worked example: searching the company's knowledge

The seven chunks were stored in both FAISS and Chroma, and searched with three questions. Table 5.3 shows the top three results. Values come from the companion notebook. The documents are fictional.

**Table 5.3.** Search results for three questions. FAISS reports cosine similarity; Chroma reports cosine distance (1 − similarity).

| Question | 1st | 2nd | 3rd |
|---|---|---|---|
| How long should I bake a chocolate cake? | Chocolate Cake: 0.767 (distance 0.233) | Storing chocolate cake: 0.664 | Fan ovens: 0.495 |
| How should I store leftover chocolate cake? | Storing chocolate cake: 0.748 | Chocolate Cake: 0.547 | Fan ovens: 0.316 |
| My oven has a fan. What temperature should the cake be? | Fan ovens: 0.816 | Chocolate Cake: 0.544 | Storing chocolate cake: 0.394 |

Every question's best match is the chunk that answers it. FAISS and Chroma return the same order, because they use the same vectors and equivalent measures. The baking question gives the same score, 0.767, as in Lessons 1 to 4, because the same model embeds the same chunk text.

With Chroma's filter set to the "kitchen tips" category, the baking question returns only the two FAQ chunks. This is useful when, for example, a question is known to be about kitchen equipment rather than recipes.

Figure 5.2 shows the same example as an interactive model, with the seven chunks and the three questions placed in a 3D map of meaning. The positions come from PCA with three dimensions, which keeps 70% of the variation.

<!-- 3D MODEL: <agenticed-rag-embeddings-3d></agenticed-rag-embeddings-3d> -->

**Figure 5.2.** Embeddings and vector databases as an interactive 3D model.

## Summary

- An embedding is a fixed-length vector, 384 numbers for all-MiniLM-L6-v2, whose position represents a text's meaning. Texts with similar meanings have nearby vectors.
- Semantic similarity is measured with cosine similarity, the dot product or Euclidean distance. For normalised vectors they rank results the same way, but check whether higher or lower means closer.
- The same embedding model embeds every chunk at indexing time and every question at query time. Its dimensions, token limit and consistency all matter.
- A vector database stores vectors with their text and metadata, and finds the nearest ones quickly, often with approximate search such as HNSW. It also supports filtering, updates and persistence.
- FAISS is a fast library that stores only vectors; Chroma is a database that also stores texts and metadata and supports filters.

## Key terms

- **Approximate nearest neighbour (ANN) search:** search that checks only the most promising part of the vector space, trading a little accuracy for speed.
- **Cosine distance:** 1 minus the cosine similarity; smaller means closer.
- **Dimensions:** the number of values in an embedding vector.
- **Dot product:** the sum of the products of matching values in two vectors; equal to cosine similarity for normalised vectors.
- **Embedding:** a vector of numbers that represents the meaning of a text.
- **Euclidean distance:** the straight-line distance between two vectors.
- **Exact search:** search that compares the query with every stored vector.
- **HNSW:** a common index for approximate nearest neighbour search, which links each vector to its neighbours.
- **Normalisation:** scaling a vector to a length of 1.
- **Principal component analysis (PCA):** a technique for showing many-dimensional data in two or three dimensions, keeping the directions of greatest variation.
- **Semantic similarity:** similarity of meaning, measured as closeness of embeddings.
- **Vector database:** a database that stores vectors, usually with text and metadata, and finds the nearest ones to a query.

## Quick check

**1. What does a single number in an embedding mean?**
Nothing on its own. The meaning is in the position of the whole vector compared with other vectors.

**2. Why does "What is the baking time for a cocoa sponge?" score higher than "Is chocolate cake bad for dogs?" for the chocolate cake question?**
Embeddings follow meaning more than shared words: the cocoa sponge sentence asks the same thing, while the dog sentence only shares the words.

**3. Chroma reports a distance of 0.233 for the cake recipe. What similarity is that?**
0.767, because cosine distance is 1 minus cosine similarity.

**4. What is the main practical difference between FAISS and Chroma?**
FAISS stores only vectors, so the application keeps the texts and metadata itself. Chroma stores vectors, texts and metadata together and can filter by metadata.

## Companion notebook

The notebook `lesson-05.ipynb` looks inside an embedding, compares the five sentences of Table 5.1, and shows that cosine similarity, dot product and distance agree for normalised vectors. It embeds the company's seven chunks and draws the map of meaning. Then it stores the chunks in FAISS and in Chroma, searches them with the three questions of Table 5.3, and uses a Chroma filter. In the exercise, the learner adds the brownie recipe to both databases and checks that both return it.

## Next lesson

Lesson 6 examines similarity search and information retrieval: top-k retrieval, metadata filtering, and how to inspect retrieval results to find relevance problems.
