# Lesson 1: Introduction to Large Language Models

## Learning objectives

By the end of this lesson, you will be able to:

1. Define a large language model in one sentence.
2. List, in order, the stages by which a prompt becomes a reply: tokenization, embedding, processing by transformer layers, next-token prediction and the generation loop.
3. Identify tasks to which LLMs are well suited and describe their main limitations: hallucination, a fixed training cut-off, unreliable arithmetic and the absence of memory between separate conversations.

**Prerequisites.** None.
**Companion notebook.** `lesson-01.ipynb`

---

## 1.1 What is a large language model?

A **large language model (LLM)** is a neural network, trained on a large body of text, that estimates the probability of each possible next token given the tokens that precede it.

Each part of the name describes one property of the system:

- **Language.** The model takes text as input and produces text as output.
- **Model.** Its behaviour is learned from examples rather than written as explicit rules. No programmer specifies what a birthday message should contain; the model acquires such patterns from the text on which it is trained.
- **Large.** The model is trained on a very large collection of text, including books, websites, articles and source code, and it stores what it has learned in a very large number of adjustable values called **parameters**. GPT-2 Small, the model used in this lesson's notebook, has approximately 124 million parameters; current models have billions.

A distinction should be drawn between models and the applications built on them. ChatGPT, Claude and Gemini are assistant applications, each built on one or more LLMs. GPT-2 and Llama are models: their weights have been published, so they can be downloaded and run directly.

## 1.2 Next-token prediction

An LLM performs a single core task: **given a sequence of text, it estimates which token is likely to come next.** A **token** is a unit of text, typically a word, part of a word or a punctuation mark. Tokens are examined in detail in Lesson 2.

The model does not produce one answer. It produces a **probability distribution**: a probability for every token in its vocabulary, with all the probabilities summing to 1. The predictive text feature of a phone keyboard performs a much simpler version of the same task; after "See you", it may suggest "soon" or "tomorrow". An LLM differs in the scale of its training and the length of the context it takes into account. Applied repeatedly, next-token prediction is sufficient to produce an email, a summary or an explanation of a scientific concept.

## 1.3 Worked example: from prompt to reply

This section follows a single prompt through the five stages of the generation process:

> Write a short birthday message for my grandma

Suppose an assistant returns the following reply:

> Happy birthday, Grandma! Thank you for all the love, the stories and the cookies. I'm so lucky to have you. Have a wonderful day!

The reply appears to reflect an understanding of grandmothers, birthdays and the meaning of "short". The following stages show how it is in fact produced by repeated next-token prediction.

<!-- ANIMATION: <agenticed-llm-how-it-works></agenticed-llm-how-it-works> -->

**Figure 1.1.** The generation process.

```
prompt → tokens → token IDs → embeddings → transformer layers → next-token probabilities → selected token
  ▲                                                                                              │
  └──────────────────────── the selected token is appended to the input ─────────────────────────┘
```

### Stage 1: Tokenization

A model cannot operate on characters directly. The **tokenizer** first divides the text into tokens. Using the GPT-2 tokenizer, the prompt is divided into 8 tokens:

`Write` · ` a` · ` short` · ` birthday` · ` message` · ` for` · ` my` · ` grandma`

Two properties of this division are worth noting. First, most tokens include the space that precedes the word, so `' birthday'` and `'birthday'` are different tokens. Second, words are not always kept whole: without a leading space, "grandma" is divided into `grand` + `ma`. The tokenizer used by GPT-4o divides this prompt in the same way, although different tokenizers do not always agree.

### Stage 2: Token IDs and embeddings

Each token in the vocabulary has a fixed integer **token ID**. In the GPT-2 tokenizer, `' birthday'` has the ID 10955. The ID only identifies the token; it carries no information about the token's meaning.

Each ID is therefore replaced by an **embedding**: a vector of numbers, learned during training, that represents the token. In GPT-2 Small, each embedding contains 768 numbers. Tokens with related meanings, such as "grandma" and "grandmother", have embeddings that lie close together. Lesson 2 examines both steps in detail.

### Stage 3: Processing by the transformer layers

The embeddings then pass through a stack of **transformer blocks**. GPT-2 Small has 12; larger models have several dozen or more. Each block updates every token's vector using information from other tokens in the sequence.

The mechanism that allows this exchange of information is called **attention**. In models of this kind, each token can attend only to itself and to the tokens that precede it. In the example prompt, the vector for `' message'` takes into account the preceding token `' short'`, and the vector for `' grandma'`, at the final position, takes into account the entire request. The design built around this mechanism is called the **transformer**. Lessons 3 and 4 describe it in detail.

### Stage 4: Predicting the next token

After the final block, the model produces a score, called a **logit**, for every token in its vocabulary: 50,257 tokens in the case of GPT-2, and approximately 200,000 for the tokenizer used by GPT-4o. The **softmax** function converts these scores into probabilities. For the first token of the reply, the distribution might resemble Table 1.1.

**Table 1.1.** Probabilities for the first token of the reply (illustrative values).

| Next token | Probability |
|---|---|
| Happy | 48% |
| Dear | 27% |
| To | 9% |
| Wishing | 6% |
| All other tokens | 10% |

*The values in Table 1.1 are illustrative. Real values depend on the model; the companion notebook computes real probabilities with GPT-2 Small.*

### Stage 5: The generation loop

One token is selected from the distribution (in this example, `Happy`) and appended to the input. The entire process is then repeated on the extended sequence to select the next token, `' birthday'`, then `','`, then `' Grand'` and `'ma'`; the GPT-2 tokenizer divides " Grandma" into two tokens. The reply is produced one token at a time until the model selects a special **end-of-sequence token**, or until a length limit is reached.

This loop is the reason chat applications display replies incrementally: each token is shown as soon as it has been generated.

## 1.4 Summary of the stages

**Table 1.2.** The five stages applied to the worked example.

| Stage | Operation | In the worked example |
|---|---|---|
| 1. Tokenization | The text is divided into tokens. | 8 tokens, from `Write` to `' grandma'` |
| 2. Embedding | Each token ID is replaced by a vector. | `' birthday'` → ID 10955 → 768 numbers |
| 3. Transformer layers | Each token's vector is updated using the preceding tokens. | The final position takes the whole request into account. |
| 4. Prediction | Every vocabulary token receives a probability. | `Happy` is the most probable first token. |
| 5. Generation loop | A token is selected and appended, and the process repeats. | `Happy` → `' birthday'` → `','` → `' Grand'` → `'ma'` → … |

None of the stages consults an external source. The model does not search the internet or verify facts; every token it produces is derived from patterns learned during training. This property is central to the limitations described in the next section.

## 1.5 Capabilities and limitations

Because an LLM has learned patterns from a very large body of text, it performs well at:

- **Writing and rewriting:** messages, summaries, emails and stories.
- **Explanation:** restating a difficult idea in simpler terms, or in another language.
- **Following instructions on form:** length, tone, structure and format.

The same mechanism imposes four principal limitations:

- **Hallucination.** The model produces probable text, not verified text. When it lacks the relevant information, it still produces a fluent answer, which may be false. Asked to summarise a book that does not exist, it may produce a confident and detailed summary.
- **A fixed training cut-off.** The model's knowledge is limited to its training data. Events after that point are unknown to it unless an application supplies the information.
- **Unreliable calculation and counting.** The model produces what a correct answer typically looks like rather than performing the calculation. Long arithmetic and counting letters within words are common sources of error.
- **No memory between conversations.** Within a conversation, the model receives all earlier messages as part of its input. A new conversation starts without them. Some applications provide a memory feature, but that information is stored and supplied by the application, not by the model.

These limitations do not prevent LLMs from being useful, but they mean that important facts, especially names, numbers and dates, should be verified against reliable sources.

## Summary

- A large language model is a neural network that estimates the probability of each possible next token, given the preceding tokens.
- A reply is produced in five stages: tokenization, embedding, processing by transformer layers, next-token prediction and the generation loop.
- Text is generated one token at a time, which is why chat applications display replies incrementally.
- LLMs perform well at writing, explanation and following instructions on form, but they can hallucinate, have a fixed training cut-off, calculate unreliably and retain no memory between conversations.

## Key terms

- **Large language model (LLM):** a neural network, trained on a large body of text, that estimates the probability of the next token given the preceding tokens.
- **Parameter:** an adjustable value within a model, learned during training.
- **Token:** a unit of text processed by a model, such as a word, part of a word or a punctuation mark.
- **Tokenizer:** the component that divides text into tokens and assigns each token its ID.
- **Token ID:** the integer that identifies a token in the vocabulary.
- **Embedding:** a vector of numbers that represents a token.
- **Attention:** the mechanism by which each token's representation incorporates information from other tokens.
- **Transformer:** the neural network architecture used by modern LLMs, composed of stacked blocks that each contain an attention layer and a feed-forward network.
- **Logit:** the score a model assigns to a candidate next token before conversion into a probability.
- **Softmax:** the function that converts a list of scores into probabilities that sum to 1.
- **Hallucination:** output that is fluent and plausible but factually incorrect.

## Review questions

1. State the single core task that a large language model performs.
2. Name, in order, the five stages by which a prompt becomes a reply.
3. Why do chat applications display a reply a few words at a time?
4. In the prompt "Write a short birthday message for my grandma", can the token `' short'` attend to the token `' message'`? Explain your answer.
5. An LLM gives a confident answer that includes a specific name and date. Should the answer be accepted without checking? Explain your answer with reference to how the model produces text.

### Answers

1. Given a sequence of text, it estimates the probability of each possible next token.
2. Tokenization, embedding, processing by transformer layers, next-token prediction, and the generation loop.
3. The model generates the reply one token at a time, and each token is displayed as soon as it is produced.
4. No. In models of this kind, each token can attend only to itself and to the tokens that precede it. `' message'` comes after `' short'`, so `' message'` can attend to `' short'`, but not the reverse.
5. No. The model produces the most probable text, not verified text, so it can produce specific details that appear correct but are false. Names, numbers and dates should be verified against a reliable source.

## Companion notebook

The notebook `lesson-01.ipynb` applies each stage of this lesson to GPT-2 Small. It tokenizes the prompt, retrieves the embedding of `' birthday'`, follows the vectors through the 12 transformer blocks, computes the real next-token probabilities for a birthday message, and implements the generation loop. It concludes with an exercise.

## Next lesson

Lesson 2 examines the first two stages in detail: how a tokenizer constructs its vocabulary, why some languages require more tokens than others, and how an embedding represents meaning.
