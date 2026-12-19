# Lesson 2: Tokenization and Embeddings

## Learning objectives

By the end of this lesson, you will be able to:

1. Tokenize a sentence with a given tokenizer and explain why the same text yields different token counts in different tokenizers and languages.
2. Describe how byte-pair encoding constructs a vocabulary.
3. Distinguish a token ID, which identifies a token, from an embedding, which represents its meaning.
4. Compute the cosine similarity of two embeddings and interpret the result.
5. Explain how token counts affect cost and context-window usage.

**Prerequisites.** Lesson 1.
**Companion notebook.** `lesson-02.ipynb`

---

## 2.1 From text to numbers

Lesson 1 described five stages by which a prompt becomes a reply. This lesson examines the first two in detail:

1. **Tokenization:** the text is divided into tokens, and each token is replaced by its integer token ID.
2. **Embedding:** each token ID is replaced by a vector of numbers that represents the token.

These two stages determine what the model receives as input. Every later stage operates only on the resulting vectors; the original text is not used again. The two stages also explain several behaviours that can otherwise appear puzzling, such as why the same request costs more in some languages than in others, and why models make errors when counting the letters in a word.

<!-- ANIMATION: <agenticed-llm-tokens-embeddings></agenticed-llm-tokens-embeddings> -->

## 2.2 Choosing the unit of text

A model works with a fixed **vocabulary**: a finite list of units, each of which it can recognise and produce. The choice of unit involves a trade-off.

- **Characters.** A vocabulary of individual characters is small, but every text becomes a long sequence. "Happy birthday" becomes 14 units, including the space, and the model must combine many units to recover each word.
- **Whole words.** A vocabulary of whole words keeps sequences short, but it can never be complete. New names, misspellings, technical terms and words from other languages would all be missing.
- **Subword tokens.** Modern tokenizers use units between these two extremes. Frequent words receive their own token, and less frequent words are represented as a sequence of smaller pieces.

Many current tokenizers, including both tokenizers examined in this lesson, operate on **bytes** rather than characters. Every text is stored as a sequence of bytes, and every possible byte value is included in the vocabulary. Any text can therefore be tokenized, including emoji and scripts that were rare in the tokenizer's training data, because the tokenizer can always fall back to individual bytes.

## 2.3 Byte-pair encoding

Many current tokenizers, including those of the GPT models, construct their vocabulary with **byte-pair encoding (BPE)**. The vocabulary is learned from a large sample of text, called the training corpus, by the following procedure:

1. Begin with a vocabulary of individual bytes, and represent every word in the corpus as a sequence of these units.
2. Count how often each pair of adjacent units occurs in the corpus.
3. Merge the most frequent pair into a single new unit and add it to the vocabulary.
4. Repeat steps 2 and 3 until the vocabulary reaches the desired size.

Each merge is recorded in order. To tokenize new text, the tokenizer applies the recorded merges in the same order.

**Worked example.** Consider a small corpus of eleven words: *birthday* (4 occurrences), *bird* (3), *third* (2) and *day* (2). For simplicity, the example starts from letters rather than bytes and breaks ties between equally frequent pairs in alphabetical order. Table 2.1 shows the first eight merges.

**Table 2.1.** The first eight BPE merges on the example corpus.

| Merge | Pair merged | Occurrences | Representation of *birthday* | Representation of *third* |
|---|---|---|---|---|
| — | (start) | — | `b` `i` `r` `t` `h` `d` `a` `y` | `t` `h` `i` `r` `d` |
| 1 | `i` + `r` | 9 | `b` `ir` `t` `h` `d` `a` `y` | `t` `h` `ir` `d` |
| 2 | `b` + `ir` | 7 | `bir` `t` `h` `d` `a` `y` | `t` `h` `ir` `d` |
| 3 | `a` + `y` | 6 | `bir` `t` `h` `d` `ay` | `t` `h` `ir` `d` |
| 4 | `d` + `ay` | 6 | `bir` `t` `h` `day` | `t` `h` `ir` `d` |
| 5 | `t` + `h` | 6 | `bir` `th` `day` | `th` `ir` `d` |
| 6 | `bir` + `th` | 4 | `birth` `day` | `th` `ir` `d` |
| 7 | `birth` + `day` | 4 | `birthday` | `th` `ir` `d` |
| 8 | `bir` + `d` | 3 | `birthday` | `th` `ir` `d` |

After seven merges, the most frequent word, *birthday*, is a single token. The least frequent word, *third*, is still represented by three pieces, because no merge has yet been frequent enough to join them. A real tokenizer performs the same procedure on a corpus of billions of words and stops after tens or hundreds of thousands of merges. The companion notebook implements this procedure and reproduces Table 2.1.

## 2.4 Worked example: tokenizing the birthday greeting

Different tokenizers learn different vocabularies from different corpora. Table 2.2 compares two tokenizers released by OpenAI: the **GPT-2** tokenizer, which has a vocabulary of 50,257 tokens, and **o200k_base**, the tokenizer used by GPT-4o, which has a vocabulary of approximately 200,000 tokens.

**Table 2.2.** Token counts in two tokenizers. In the token lists, a leading space belongs to the token that follows it.

| Text | GPT-2 | o200k_base |
|---|---|---|
| Happy birthday, Grandma! | 6: `Happy` ` birthday` `,` ` Grand` `ma` `!` | 5: `Happy` ` birthday` `,` ` Grandma` `!` |
| unbelievably | 4: `un` `bel` `iev` `ably` | 3: `un` `bel` `ievably` |
| HAPPY BIRTHDAY | 7 | 5 |
| 🎂 | 3 | 2 |
| 2026 | 2: `20` `26` | 2: `202` `6` |

The table illustrates four properties of tokenization.

- **Spaces and capitalisation produce different tokens.** In o200k_base, ` Grandma` with a leading space is a single token, whereas `Grandma` without a space is divided into `Grand` + `ma`. The GPT-2 tokenizer divides both forms. Text in capital letters requires more tokens than the same text in lower case, because capitalised forms occur less often in the training corpus.
- **Larger vocabularies produce fewer tokens.** With four times as many tokens, o200k_base contains longer units, so the same text generally requires fewer tokens.
- **Emoji are divided into byte-level pieces.** The cake emoji is stored as 4 bytes. Neither tokenizer has a single token for it, so it is represented by byte-level pieces that have no meaning individually.
- **Numbers are divided irregularly.** The year 2026 is divided into `20` + `26` by one tokenizer and into `202` + `6` by the other. Because digits are grouped inconsistently, the model does not process numbers digit by digit, which is one reason arithmetic is unreliable.

The same mechanism explains a well-known error. In the question "How many r's are in strawberry?", the word ` strawberry` is a single token in both tokenizers. The model receives one token ID, not ten letters, so it has no direct access to the individual letters it is asked to count.

## 2.5 Token counts across languages

The proportion of each language in the training corpus affects how efficiently a tokenizer represents that language. Table 2.3 shows the same greeting in three languages.

**Table 2.3.** "Happy birthday, Grandma!" in three languages.

| Language | Text | GPT-2 | o200k_base |
|---|---|---|---|
| English | Happy birthday, Grandma! | 6 | 5 |
| Spanish | ¡Feliz cumpleaños, abuela! | 15 | 8 |
| Hindi | जन्मदिन मुबारक हो, दादी! | 38 | 11 |

The GPT-2 tokenizer was trained mainly on English web text. It divides the Spanish word ` cumpleaños` into six pieces (` c` `ump` `le` `a` `ñ` `os`), whereas o200k_base represents it as a single token. The difference is larger for Hindi. Each Devanagari character occupies 3 bytes, and the GPT-2 vocabulary contains few multi-byte units for the script, so the 24-character Hindi greeting requires 38 tokens. o200k_base includes many more units from languages other than English, which is one reason its vocabulary is four times larger.

## 2.6 Why token counts matter

Token counts have three practical consequences.

- **Cost.** Commercial model providers charge per token, not per word. Because the same content requires different numbers of tokens in different languages, the same request can cost different amounts.
- **Context-window usage.** Every model has a **context window**: a maximum number of tokens that it can process at once, covering both the input and the generated output. GPT-2's context window is 1,024 tokens. A text that requires more tokens fills the window sooner. Lesson 7 examines context windows in detail.
- **Sensitivity to form.** Because the model receives tokens rather than letters, tasks that depend on individual characters, such as counting letters or reversing a word, are more error-prone than tasks that depend on meaning.

## 2.7 Token IDs

Each token in a vocabulary has a fixed integer **token ID**. In o200k_base, the token ` birthday` has the ID 17715; in the GPT-2 tokenizer, the same token has the ID 10955. Token IDs are assigned by the tokenizer and serve only to identify tokens. They carry no information about meaning: in o200k_base, the neighbouring IDs 17716 and 17717 are ` punt` and ` prove`, which are unrelated to ` birthday`. Numerical closeness between IDs therefore implies nothing about the tokens they identify.

## 2.8 Embeddings

To represent meaning, the model replaces each token ID with an **embedding**: a vector of numbers learned during training. The embeddings are stored in an **embedding table** with one row for every token in the vocabulary. The token ID selects a row, and that row is the token's embedding. In GPT-2 Small, the table has 50,257 rows of 768 numbers; larger models use several thousand numbers per token.

An embedding can be understood as the coordinates of a point in a space with as many dimensions as the embedding has numbers. Training adjusts these coordinates so that tokens which occur in similar contexts, and therefore tend to have related meanings, are placed close to one another. At the start of training, the embeddings are random; their arrangement is a result of training, not of manual design. An individual number in an embedding has no fixed interpretation. Meaning is carried by the position of the vector relative to other vectors.

**Figure 2.1.** The two stages applied to one token of the worked example (o200k_base).

```
" birthday"  ──tokenizer──▶  token ID 17715  ──embedding table, row 17715──▶  [ 0.12, −0.48, 0.07, … ]
   text                          label                                         vector (values illustrative)
```

## 2.9 Measuring similarity

The similarity of two embeddings is usually measured by **cosine similarity**, which compares the directions in which two vectors point:

$$\text{cosine similarity}(\mathbf{a}, \mathbf{b}) = \frac{\mathbf{a} \cdot \mathbf{b}}{\lVert \mathbf{a} \rVert \, \lVert \mathbf{b} \rVert}$$

The numerator is the dot product: the sum of the products of corresponding elements. The denominator is the product of the two vectors' lengths. The result lies between −1 and 1: 1 when the vectors point in the same direction, 0 when they are perpendicular, and −1 when they point in opposite directions.

**Worked example.** Consider three two-dimensional vectors: **a** = (2, 1), **b** = (1, 2) and **c** = (−1, 2).

- For **a** and **b**, the dot product is 2 × 1 + 1 × 2 = 4, and each vector has length √5. The cosine similarity is 4 / (√5 × √5) = 4 / 5 = **0.8**.
- For **a** and **c**, the dot product is 2 × (−1) + 1 × 2 = 0, so the cosine similarity is **0**: the vectors are perpendicular.

The same calculation applies to embeddings with hundreds of dimensions. Table 2.4 shows cosine similarities between **sentence embeddings** produced by all-MiniLM-L6-v2, a small embedding model that represents each sentence as a vector of 384 numbers.

**Table 2.4.** Cosine similarities of sentence embeddings (all-MiniLM-L6-v2).

| Sentence A | Sentence B | Similarity |
|---|---|---|
| A kitten is sleeping on the warm windowsill. | The cat is napping in the sun. | 0.56 |
| Students must hand in homework by Friday. | Assignments are due at the end of the week. | 0.55 |
| Students must hand in homework by Friday. | The stock market fell sharply today. | 0.07 |
| A kitten is sleeping on the warm windowsill. | The stock market fell sharply today. | 0.00 |

The first two pairs share almost no words, yet their similarity is far higher than that of the unrelated pairs, because the embeddings represent meaning rather than spelling.

Two cautions apply to interpreting these values. First, cosine similarity is meaningful mainly in comparison. A sentence compared with itself scores 1, but close paraphrases do not approach that value: in this lesson's examples, they score about 0.55, and unrelated sentences score near 0 or slightly below it. A threshold such as "similar above 0.5" therefore holds only for a particular model and cannot be transferred to another. Second, scores from different embedding models cannot be compared with one another.

<!-- 3D MODEL: <agenticed-llm-meaning-space></agenticed-llm-meaning-space> -->

**Figure 2.2.** The sixteen sentence embeddings from which Table 2.4 is drawn, in an interactive 3D model. Sentences that are similar lie close together. Selecting a sentence shows its cosine similarity to each of the other fifteen. The positions are an approximation, produced by multidimensional scaling of 1 − cosine similarity; the scores are exact, computed from all 384 numbers.

**Token embeddings and sentence embeddings.** Inside an LLM, every token has its own embedding, as described in Section 2.8. A separate **embedding model**, such as all-MiniLM-L6-v2, produces a single embedding for an entire sentence. Sentence embeddings are used for search by meaning and for retrieval-augmented generation (RAG), which the RAG course covers in detail.

## Summary

- A tokenizer divides text into tokens drawn from a fixed vocabulary and assigns each token an integer ID. Modern tokenizers use subword units built from bytes, so any text can be tokenized.
- Byte-pair encoding builds the vocabulary by repeatedly merging the most frequent pair of adjacent units in a training corpus. Frequent words become single tokens; rare words remain divided.
- Token counts depend on the tokenizer, the language, capitalisation and spacing. They determine cost and how much of the context window a text occupies.
- A token ID only identifies a token. An embedding, selected from the embedding table by the ID, represents the token as a vector whose position reflects meaning.
- Cosine similarity measures how closely two embeddings point in the same direction. Its values should be interpreted relative to other scores from the same model.

## Key terms

- **Vocabulary:** the fixed set of tokens that a tokenizer and model use.
- **Token:** a unit of text from the vocabulary, such as a word, part of a word or a single byte.
- **Tokenizer:** the component that divides text into tokens and assigns each token its ID.
- **Byte-pair encoding (BPE):** a method of constructing a vocabulary by repeatedly merging the most frequent pair of adjacent units in a training corpus.
- **Token ID:** the integer that identifies a token in the vocabulary; it carries no information about meaning.
- **Embedding:** a vector of numbers, learned during training, that represents a token or a sentence.
- **Embedding table:** the matrix in a model that holds one embedding for each token in the vocabulary.
- **Cosine similarity:** a measure, between −1 and 1, of how closely two vectors point in the same direction.
- **Context window:** the maximum number of tokens a model can process at once, covering both input and output.

## Review questions

1. Why do modern tokenizers use subword tokens rather than characters or whole words?
2. In the corpus of Table 2.1, why does *birthday* become a single token before *third*?
3. "¡Feliz cumpleaños, abuela!" requires 15 tokens in the GPT-2 tokenizer but 8 in o200k_base. Explain the difference.
4. The token IDs 17715 and 17716 are adjacent. What does this indicate about the meanings of the two tokens?
5. Calculate the cosine similarity of the vectors (1, 0) and (0, 1), and interpret the result.
6. Two sentences have a cosine similarity of 0.55 under all-MiniLM-L6-v2. Can this score be compared directly with a score of 0.55 from a different embedding model? Explain your answer.

### Answers

1. Characters produce very long sequences, and whole words cannot cover every possible word. Subword tokens keep frequent words whole and represent rare words with smaller pieces, and the byte-level fallback ensures that any text can be tokenized.
2. Pairs that occur in *birthday* are counted four times each, because the word occurs four times, so they reach the highest counts first. *third* occurs only twice, so its pairs are merged later or not at all.
3. The GPT-2 tokenizer was trained mainly on English text, so its vocabulary contains few units for Spanish and divides Spanish words into many small pieces. o200k_base was trained on a broader multilingual corpus and contains units such as ` cumpleaños`.
4. Nothing. Token IDs only identify tokens; the adjacent IDs 17715 and 17716 belong to the unrelated tokens ` birthday` and ` punt`.
5. The dot product is 1 × 0 + 0 × 1 = 0, so the cosine similarity is 0. The vectors are perpendicular, which for embeddings indicates no similarity in the represented meaning.
6. No. Each embedding model places its vectors differently, so scores are meaningful only relative to other scores from the same model.

## Hands-on labs

AgenticEd AI Studio provides two interactive labs for this lesson:

- **[Text to tokens](https://agenticedacademy.com/studio/conceptlab/tokenizers/):** compare how GPT-2 and o200k_base tokenize any text, including text in your own language.
- **[Meaning as vectors](https://agenticedacademy.com/studio/conceptlab/embeddings/):** select two sentences and examine their cosine similarity, nearest neighbours and position on a two-dimensional map.

## Companion notebook

The notebook `lesson-02.ipynb` compares the GPT-2 and o200k_base tokenizers on the examples in this lesson, implements byte-pair encoding and reproduces Table 2.1, computes cosine similarity by hand and with a library function, and reproduces Table 2.4 with all-MiniLM-L6-v2. It concludes with an exercise in your own language.

## Next lesson

Lesson 3 follows the embeddings into the model and describes the transformer: the neural network architecture that processes these vectors.
