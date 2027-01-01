# Lesson 4: Self-Attention and Multi-Head Attention

## Learning objectives

By the end of this lesson, you will be able to:

1. Explain the purpose of self-attention with reference to a concrete sentence.
2. Compute scaled dot-product attention step by step for a small example: query–key scores, scaling, softmax and the weighted sum of values.
3. Explain the purpose of the causal mask in a decoder-only model.
4. Explain why multiple attention heads are used.

**Prerequisites.** Lesson 3.
**Companion notebook.** `lesson-04.ipynb`

---

## 4.1 Why tokens must exchange information

Lesson 3 described the two main components of a transformer block. The feed-forward network processes each token separately; self-attention is the only component that moves information from one token to another. This lesson explains how it does so.

Consider the following sentence:

> The trophy didn't fit in the suitcase because it was too big.

The word "it" has little meaning by itself. Its meaning depends on other words in the sentence, and two of them are candidates: "trophy" and "suitcase". A reader concludes that the trophy is too big. If the last word were "small", the same reader would conclude that the suitcase is too small. Sentences of this kind are known as *Winograd schemas*, and they have been used to test whether a computer system can interpret a pronoun correctly.

The token embedding of ` it` contains none of this information, because Lesson 2 showed that a token has the same embedding in every sentence. To be useful, the vector for ` it` must be updated with information from the tokens around it. **Self-attention** performs this update. For each token, it determines how relevant each available token is, and then combines information from those tokens in proportion to their relevance. The prefix *self* indicates that the tokens attend to other tokens of the same sequence.

GPT-2 divides the sentence, without its final full stop, into 13 tokens, at positions 0 to 12. Table 4.1 lists them. The lesson traces the calculation for ` it`, at position 9.

**Table 4.1.** The tokens of the example sentence in GPT-2.

| Position | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Token | `The` | ` trophy` | ` didn` | `'t` | ` fit` | ` in` | ` the` | ` suitcase` | ` because` | ` it` | ` was` | ` too` | ` big` |

<!-- ANIMATION: <agenticed-llm-attention></agenticed-llm-attention> -->

## 4.2 Query, key and value

Self-attention computes three vectors from the vector of each token:

- The **query** represents what the token is looking for.
- The **key** represents what the token offers to others, for the purpose of comparison.
- The **value** represents the information that the token passes on when another token attends to it.

A library search offers a useful comparison. A reader arrives with a request (the query), compares it with the catalogue entry of each book (the key), and then reads the contents of the books that match (the value). The comparison has a limit: a library search returns a few books, whereas attention combines the values of all available tokens, each in a different proportion.

Each of the three vectors is produced by multiplying the token's vector by a matrix of learned weights, and the same three matrices are used for every token. In GPT-2, a bias is also added. The descriptions above are therefore an interpretation of the calculation, not instructions given to the model: during training, the model learns whichever weights help it to predict the next token.

## 4.3 Scaled dot-product attention, step by step

The output for one token is computed in four steps. The example below uses small vectors chosen for illustration, and only five of the tokens, so that every number can be checked by hand.

The query of ` it` is **q** = (2, 0, 1, 1). Table 4.2 gives the key and the value of each token.

**Table 4.2.** Keys and values for the worked example.

| Token | Key | Value |
|---|---|---|
| ` trophy` | (1, 1, 2, 0) | (4, 0) |
| ` fit` | (0, 2, 1, 1) | (0, 2) |
| ` suitcase` | (2, 1, 0, 0) | (0, 4) |
| ` because` | (0, 1, 0, 0) | (1, 1) |
| ` it` | (1, 0, 0, 0) | (2, 2) |

**Step 1: compute the scores.** The **dot product** of two vectors is obtained by multiplying their corresponding numbers and adding the results. The score of each token is the dot product of the query with that token's key. A larger score indicates a closer match. For ` trophy`:

> 2 × 1 + 0 × 1 + 1 × 2 + 1 × 0 = 4

**Step 2: scale the scores.** Each score is divided by the square root of the number of dimensions of the key, written √d_k. Here d_k = 4, so each score is divided by 2. The score for ` trophy` becomes 4 ÷ 2 = 2.

**Step 3: apply softmax.** The **softmax** function converts the scaled scores into positive numbers that add up to 1. It raises *e* (approximately 2.718) to the power of each scaled score, and then divides each result by their total. The results are the **attention weights**.

**Table 4.3.** From scores to attention weights for the query of ` it`.

| Token | Score | Scaled score | *e* to that power | Attention weight |
|---|---|---|---|---|
| ` trophy` | 4 | 2 | 7.389 | 0.348 |
| ` fit` | 2 | 1 | 2.718 | 0.128 |
| ` suitcase` | 4 | 2 | 7.389 | 0.348 |
| ` because` | 0 | 0 | 1.000 | 0.047 |
| ` it` | 2 | 1 | 2.718 | 0.128 |
| **Total** | | | **21.215** | **1** |

*The weights are rounded, so the printed values add up to 0.999.*

**Step 4: compute the weighted sum of the values.** Each value is multiplied by the attention weight of its token, and the results are added:

> 0.348 × (4, 0) + 0.128 × (0, 2) + 0.348 × (0, 4) + 0.047 × (1, 1) + 0.128 × (2, 2) = **(1.70, 1.95)**

The output contains a large contribution from ` trophy` and from ` suitcase`, a smaller one from ` fit` and from ` it` itself, and very little from ` because`. The vector for ` it` has acquired information about both nouns to which it could refer.

The four steps are usually written as a single formula, in which the queries, keys and values of all tokens are collected into the matrices Q, K and V:

> Attention(Q, K, V) = softmax(QKᵀ / √d_k) V

Because this is a small number of matrix multiplications, the calculation is performed for all tokens at the same time, as described in Lesson 3.

**Why the scores are scaled.** A dot product adds one term for each dimension, so scores tend to become larger in magnitude as the number of dimensions grows. When the differences between scores are large, softmax assigns nearly all of the weight to a single token, and the model becomes difficult to train. Division by √d_k counteracts this effect. Even in the small example, omitting the scaling would increase the weight of ` trophy` and of ` suitcase` from 0.348 to 0.437, and reduce that of ` because` from 0.047 to 0.008.

**Figure 4.1.** Attention for one token.

```
query of " it" ──┐
                 ├──▶ scores ──▶ ÷ √d_k ──▶ softmax ──▶ attention weights ──┐
keys of tokens ──┘                                                          ├──▶ weighted sum ──▶ output for " it"
values of tokens ───────────────────────────────────────────────────────────┘
```

## 4.4 The causal mask

The example included no token after ` it`. This was deliberate. A decoder-only model is trained to predict the next token at every position. If the vector at position 9 could use information from position 10, the answer would be visible in the input, and the model would learn to copy it instead of learning to predict it. During generation, the later tokens do not yet exist.

The **causal mask** prevents a token from attending to any token after it. Before softmax is applied, the score of every later token is replaced with negative infinity. Because *e* raised to negative infinity is 0, those tokens receive a weight of exactly 0, and the remaining weights still add up to 1.

**Figure 4.2.** The causal mask for the first five tokens. Each row is the token that attends; each column is a token that may be attended to.

```
              The   trophy   didn    't    fit
The            ✓      ·       ·      ·      ·
trophy         ✓      ✓       ·      ·      ·
didn           ✓      ✓       ✓      ·      ·
't             ✓      ✓       ✓      ✓      ·
fit            ✓      ✓       ✓      ✓      ✓
```

**A consequence for the example.** The word that settles the meaning of "it" is the last one, ` big`, and it appears after ` it`. When GPT-2 computes the vector at position 9, it has no access to ` big`. It therefore cannot determine at that position whether ` it` refers to the trophy or to the suitcase; the most that it can do is collect information about both. Only from position 12 onward can the model combine ` big` with the two nouns.

This can be tested. If ` big` is replaced with ` small`, every attention weight in GPT-2 Small at positions 0 to 11 remains exactly the same. Only the weights at position 12 change. The companion notebook performs this test.

## 4.5 Attention weights in GPT-2

The same calculation takes place in GPT-2 Small, with keys of 64 dimensions instead of 4, so the scores are divided by √64 = 8. Table 4.4 follows the query of ` it` in one part of the model: head 4 of block 5. (Section 4.6 explains what a head is.)

**Table 4.4.** The calculation for ` it` in GPT-2 Small, block 5, head 4, for the four tokens with the highest weights.

| Token | Score | Divided by 8 | Attention weight |
|---|---|---|---|
| `The` | −16.74 | −2.09 | 0.353 |
| ` suitcase` | −19.04 | −2.38 | 0.265 |
| ` trophy` | −19.10 | −2.39 | 0.263 |
| ` it` | −32.69 | −4.09 | 0.048 |

The scores are negative, which presents no difficulty: softmax depends only on the differences between them. The two nouns receive almost identical weights. This is consistent with Section 4.4, since nothing that the model has read so far distinguishes them.

The weights for all queries can be displayed together as a **heatmap**. Each row is a query, each column is a key, and a darker cell represents a larger weight. The upper right half is empty because of the causal mask.

**Figure 4.3.** Attention weights in block 5, head 4, in per cent. Each row adds up to 100, apart from rounding.

| | The | trophy | didn | 't | fit | in | the | suitcase | because | it | was | too | big |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **The** | 100 |  |  |  |  |  |  |  |  |  |  |  |  |
| **trophy** | 88 | 12 |  |  |  |  |  |  |  |  |  |  |  |
| **didn** | 9 | 89 | 2 |  |  |  |  |  |  |  |  |  |  |
| **'t** | 6 | 92 | 2 | 1 |  |  |  |  |  |  |  |  |  |
| **fit** | 3 | 95 | 1 | 0 | 0 |  |  |  |  |  |  |  |  |
| **in** | 11 | 79 | 6 | 1 | 1 | 1 |  |  |  |  |  |  |  |
| **the** | 22 | 58 | 4 | 1 | 8 | 5 | 1 |  |  |  |  |  |  |
| **suitcase** | 69 | 15 | 1 | 1 | 0 | 3 | 5 | 6 |  |  |  |  |  |
| **because** | 23 | 18 | 8 | 4 | 16 | 6 | 5 | 15 | 5 |  |  |  |  |
| **it** | **35** | **26** | **2** | **0** | **1** | **1** | **0** | **26** | **3** | **5** |  |  |  |
| **was** | 32 | 16 | 1 | 0 | 0 | 1 | 0 | 21 | 4 | 18 | 7 |  |  |
| **too** | 37 | 7 | 0 | 0 | 1 | 1 | 0 | 4 | 6 | 21 | 18 | 5 |  |
| **big** | 16 | 12 | 0 | 0 | 1 | 0 | 0 | 32 | 2 | 19 | 9 | 3 | 6 |

The row for ` it` contains the weights of Table 4.4. In the last row, ` big` assigns 32% of its weight to ` suitcase` and 12% to ` trophy`. A reader who expected the head to select the trophy will notice that it does not, a point to which Section 4.7 returns.

## 4.6 Multi-head attention

A single set of attention weights can express only one pattern of relevance for each token. A token, however, may need several kinds of information at once: the word immediately before it, the noun to which it refers, or the verb of its clause.

**Multi-head attention** addresses this by performing several attention calculations in parallel. Each calculation is called a **head**, and each head has its own learned weights for queries, keys and values. The heads can therefore learn different patterns. The process has three stages:

1. Each head projects the token's vector to its own shorter query, key and value.
2. Each head performs the calculation of Section 4.3 independently.
3. The outputs of the heads are joined end to end, and a final matrix of learned weights combines them into one vector.

In GPT-2 Small, each block has 12 heads, and each head works with vectors of 64 numbers. The joined output has 12 × 64 = 768 numbers, which is the size that the residual connection requires. Because each head works with shorter vectors, 12 heads require approximately the same amount of calculation as one head of full size.

These figures account for the parameters of self-attention in Lesson 3:

- Queries, keys and values: 768 × (3 × 768) weights + 3 × 768 biases = 1,771,776
- Final projection: 768 × 768 weights + 768 biases = 590,592
- Total for one block: 2,362,368

GPT-2 Small has 12 blocks of 12 heads, and therefore 144 heads. Table 4.5 shows six of them, all for the same query, ` it`.

**Table 4.5.** Attention weights from ` it` in six heads of GPT-2 Small.

| Block | Head | Highest weights | Pattern in this sentence |
|---|---|---|---|
| 1 | 2 | ` it` 97% | The token itself |
| 5 | 12 | ` because` 99% | The previous token |
| 6 | 2 | `The` more than 99% | The first token |
| 5 | 4 | `The` 35%, ` suitcase` 26%, ` trophy` 26% | The first token and both nouns |
| 10 | 1 | ` suitcase` 61%, `The` 15%, ` trophy` 10% | Mainly the nearest noun |
| 5 | 10 | ` fit` 30%, `The` 21%, `'t` 16% | The verb and its negation |

*Blocks and heads are numbered from 1. Software libraries usually number them from 0.*

The same heads also operate on the course's running example. In *"Write a short birthday message for my grandma"*, head 12 of block 5 again attends to the previous token: ` grandma` assigns more than 99% of its weight to ` my`. In head 9 of block 12, ` grandma` assigns 58% to ` message` and 12% to ` birthday`. This is the mechanism by which the vector at the last position comes to represent the whole request.

<!-- 3D MODEL: <agenticed-llm-attention-3d></agenticed-llm-attention-3d> -->

**Figure 4.4.** The attention weights of GPT-2 Small as an interactive 3D model. Each bar is one attention weight for the example sentence: its row is the token that attends, its column is the token attended to, and its height is the weight. Eight heads can be compared and opened. All heights are the values computed by GPT-2 Small.

## 4.7 What attention weights do and do not show

Attention weights are easy to display, and it is tempting to read them as an explanation of the model's reasoning. Three observations recommend caution.

- **Many heads attend mainly to the first token.** For the query ` it`, 105 of the 144 heads give their highest weight to `The`, although that word contributes little to the meaning. Similar behaviour has been observed in many LLMs, where the first tokens are called *attention sinks*. A likely reason is that softmax requires the weights to add up to 1: a head that finds nothing relevant must still place its weight somewhere.
- **A weight is not a decision.** The head in Table 4.4 weights both nouns equally, and no single head in Table 4.5 identifies the trophy. The model's interpretation is distributed across many heads and blocks, and the feed-forward networks also contribute to it.
- **The pattern names are descriptions.** Researchers have found heads whose weights correspond closely to grammatical relationships, such as that between a verb and its object. However, no one assigned these roles, many heads have no simple description, and a pattern seen in one sentence may not hold in another. Whether attention weights can serve as explanations at all is debated in the research literature.

Attention weights show where information was taken from. They do not show what the information was, or how the model used it.

## Summary

- Self-attention updates the vector of each token with information from other tokens in the same sequence. It is the only component of a transformer block that moves information between tokens.
- Each token's vector is projected to a query, a key and a value. The dot product of a query and a key gives a score.
- The scores are divided by √d_k and converted by softmax into attention weights that add up to 1. The output is the sum of the values, each multiplied by its weight.
- The causal mask gives every later token a weight of 0. A token can therefore use only itself and the tokens before it, both during training and during generation.
- Multi-head attention performs several attention calculations in parallel, so that different heads can learn different patterns. GPT-2 Small has 12 heads in each of its 12 blocks.
- Attention weights show where information is taken from, but they are not a complete explanation of the model's output.

## Key terms

- **Self-attention:** the component of a transformer block that updates each token's vector with a weighted combination of information from the tokens of the same sequence.
- **Query:** the vector that represents what a token is looking for.
- **Key:** the vector with which a token's relevance to a query is assessed.
- **Value:** the vector that contains the information a token passes on.
- **Dot product:** the sum of the products of the corresponding numbers of two vectors.
- **Scaling:** the division of attention scores by the square root of the number of dimensions of the key.
- **Softmax:** a function that converts a list of numbers into positive numbers that add up to 1.
- **Attention weight:** the proportion in which the value of one token contributes to the output for another.
- **Causal mask:** the rule that sets the attention weight of every later token to 0.
- **Multi-head attention:** several attention calculations performed in parallel, each with its own learned weights, whose outputs are combined.
- **Head:** one of the parallel calculations in multi-head attention.

## Review questions

1. Why can the feed-forward network not determine what "it" refers to, even in principle, without self-attention?
2. A query is (1, 2) and a key is (3, 1). Calculate the score and the scaled score.
3. Two tokens have scaled scores of 0 and 0. What are their attention weights? What do the weights become if a third token with a scaled score of 0 is added?
4. In the example sentence, which tokens can ` suitcase` attend to?
5. Why does replacing ` big` with ` small` leave the attention weights of ` it` unchanged?
6. GPT-2 Medium uses vectors of 1,024 numbers and 16 heads. How many numbers does each head work with, and by what number are its scores divided?
7. Why are several heads used instead of one?

### Answers

1. The feed-forward network processes each token separately. Without self-attention, the vector for ` it` would contain no information about ` trophy` or ` suitcase`.
2. The score is 1 × 3 + 2 × 1 = 5. The key has 2 dimensions, so the scaled score is 5 ÷ √2, or approximately 3.54.
3. Equal scores produce equal weights: 0.5 and 0.5. With a third token of the same score, each weight becomes one third. The weights always add up to 1.
4. Itself and the seven tokens before it, at positions 0 to 6. The causal mask excludes positions 8 to 12.
5. ` big` appears after ` it`, so the causal mask gives it a weight of 0 in every block. No information from the last word can reach position 9.
6. Each head works with 1,024 ÷ 16 = 64 numbers. The scores are divided by √64 = 8, as in GPT-2 Small.
7. One set of weights can express only one pattern of relevance for each token. Several heads, each with its own learned weights, can attend to different tokens for different purposes at the same time.

## Companion notebook

The notebook `lesson-04.ipynb` implements the worked example of Section 4.3 and the causal mask of Section 4.4 in NumPy. It then extracts the attention weights of GPT-2 Small for the example sentence, reproduces one head by hand, draws the heatmap of Figure 4.3, and examines which earlier tokens each head weights most heavily from the position of ` it`. It also tests what happens when ` big` is replaced with ` small`, and concludes with an exercise.

## Next lesson

Lesson 5 explains how the weights of the model, including those that produce queries, keys and values, are learned: first by predicting the next token in a large body of text, and then by further training that turns the model into an assistant.

## Sources

- Vaswani et al., [*Attention Is All You Need*](https://arxiv.org/abs/1706.03762) (2017): scaled dot-product attention, the reason for scaling, masking and multi-head attention.
- Radford et al., [*Language Models are Unsupervised Multitask Learners*](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) (OpenAI, 2019): GPT-2.
- Levesque, Davis and Morgenstern, [*The Winograd Schema Challenge*](https://cs.nyu.edu/~ed1/papers/WSKR2012.pdf) (2012): the type of sentence to which the example belongs.
- Clark et al., [*What Does BERT Look At? An Analysis of BERT's Attention*](https://aclanthology.org/W19-4828/) (2019): attention heads that correspond to grammatical relationships.
- Xiao et al., [*Efficient Streaming Language Models with Attention Sinks*](https://arxiv.org/abs/2309.17453) (2023): attention to the first tokens.
- Jain and Wallace, [*Attention is not Explanation*](https://aclanthology.org/N19-1357/) (2019), and Wiegreffe and Pinter, [*Attention is not not Explanation*](https://arxiv.org/abs/1908.04626) (2019): the debate about attention weights as explanations.
- [openai-community/gpt2 model card (Hugging Face)](https://huggingface.co/openai-community/gpt2): GPT-2 Small. All GPT-2 values in this lesson were computed with this model; those for the example sentence are reproduced in `lesson-04.ipynb`.
