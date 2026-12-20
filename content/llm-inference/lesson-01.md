## Lesson 1: Introduction to LLM Inference

A large language model (LLM) passes through two distinct phases. During **training**, its parameters are adjusted to fit a large body of text. During **inference**, the trained model is run to produce text from a prompt. This course is about the second phase. It covers what the model computes for each request, and why that computation determines the speed, memory use and cost of a deployed system.

This lesson follows one prompt through one small, openly available model, GPT-2, and reports the tokens, token IDs and probabilities it actually produces. Every number in the worked example comes from running the model. The companion notebook reproduces each step so that you can check the numbers yourself.

**Reading time:** about 15 minutes

**Companion notebook:** [`labs/llm_inference_01_introduction.ipynb`](../../labs/llm_inference_01_introduction.ipynb)

### Learning objectives

After this lesson, you will be able to:

- Distinguish training from inference, and explain why a model's weights stay frozen during inference.
- Describe how byte-level BPE tokenization converts a prompt into token IDs, and explain why a leading space is part of a token.
- Explain what the prefill forward pass produces, and why only the logits at the last position are used to choose the next token.
- Convert logits into a softmax probability distribution and read the most likely candidates for the next token.
- Trace autoregressive decoding step by step, and contrast greedy decoding with temperature sampling.
- Name the two stopping criteria, the EOS token and `max_new_tokens`, and identify which one ended a given run.

### The model used in this lesson

| Property | Value |
| --- | --- |
| Model | `openai-community/gpt2` (the smallest GPT-2 model) |
| Parameters | about 124 million |
| Tokenization | byte-level BPE |
| Vocabulary size | 50,257 tokens |
| EOS token | `<\|endoftext\|>`, token ID 50256 |
| Type | base model, not trained to follow instructions |

GPT-2 is a **base model**: it was trained only to continue text, not to follow instructions. Given the prompt *"Write a birthday wish for my friend"*, it does not write a birthday wish. It continues the sentence as it would continue any other document. Chat assistants are built from models that receive additional training to follow instructions, but at inference time they run the same procedure described in this lesson.

### 1. Training and inference

A model's knowledge is stored in its **parameters** (also called **weights**): numerical values that determine how the model transforms its input. GPT-2 has about 124 million of them. Training sets these values. The model repeatedly predicts the next token of its training text, measures its error, and adjusts every parameter slightly to reduce that error.

Inference uses the parameters without changing them. The weights are **frozen**: processing a prompt reads them but never updates them, and the same weights serve every request. Inference therefore cannot teach the model anything. Applications that "remember" earlier conversations store that text outside the model and include it in later prompts.

| | Training | Inference |
| --- | --- | --- |
| Purpose | Set the parameters | Produce output from a prompt |
| Parameters | Updated at every step | Frozen (read only) |
| When it runs | Before the model is released | Each time a prompt is submitted |
| Frequency | Once, or once per new model version | Continuously, for every request |
| Result | A trained model | Generated text |

Training is expensive but happens once per model. Inference is cheaper per request but never stops: every request from every user requires it. For a widely used model, the cost and latency of inference therefore dominate day-to-day operation. The rest of this course is concerned with reducing them.

### 2. Tokenization and token IDs

A neural network operates on numbers, not characters. Before the model sees a prompt, a **tokenizer** splits the text into **tokens** and replaces each token with its **token ID**, an integer index into a fixed **vocabulary**. GPT-2's vocabulary has 50,257 entries, so every token ID lies between 0 and 50,256.

GPT-2 uses **byte-level BPE tokenization** (byte-pair encoding). The vocabulary begins with the 256 possible byte values and adds larger units built by repeatedly merging the pairs of symbols that occur most often in the training text. As a result, common words become single tokens, rare words are split into several tokens, and any input string can be encoded, because every byte has a token of its own.

GPT-2's tokenizer attaches a space to the word that follows it. The tokens for this prompt are `' a'`, `' birthday'` and `' friend'`, each including its leading space; only `'Write'`, at the start of the text, has none. Storing the space inside the token means the text can be reconstructed exactly from its token IDs without spending a separate token on each space. It also means that the same word is encoded differently at the start of a text and after a space.

For English text, OpenAI estimates that 100 tokens correspond to about 75 words. The ratio depends on the tokenizer and on the language.

### 3. The prefill forward pass, logits and softmax

A **forward pass** runs the token IDs through the model once, from the input layer to the output layer. The first forward pass of a request processes all the prompt tokens in parallel and is called the **prefill forward pass**. Module 3 examines how this phase differs from the token-by-token phase that follows it.

The model's output is a set of **logits**: one real-valued score for every token in the vocabulary, at every position of the input. A higher logit means the model favours that token more strongly as the next token. Logits are not probabilities. They can be negative, and they do not sum to one. The logits at position *i* score candidates for the token at position *i* + 1, so the next token of the response depends only on the logits at the last position.

The **softmax** function converts a vector of logits *z* into a **softmax probability distribution** over the vocabulary:

*p*<sub>*i*</sub> = exp(*z*<sub>*i*</sub>) / Σ<sub>*j*</sub> exp(*z*<sub>*j*</sub>)

Each probability lies between 0 and 1, and the 50,257 probabilities sum to 1. Softmax preserves the order of the logits: the token with the highest logit also has the highest probability.

### 4. Autoregressive decoding

The model predicts one token per forward pass. To produce longer text, it uses **autoregressive decoding**: choose one token from the distribution, append it to the input, and run the model again on the extended sequence. Each generated token becomes part of the input for the next step. Text is therefore produced strictly from left to right, and a later token cannot change an earlier one.

The rule for choosing a token from the distribution is the **decoding strategy**. This lesson compares two:

- **Greedy decoding** always selects the token with the highest probability, the `argmax` of the distribution. It is deterministic: the same model, prompt and software produce the same output every time.
- **Temperature sampling** divides every logit by a temperature *T* before applying softmax, then draws the next token at random from the resulting distribution: *p*<sub>*i*</sub> = exp(*z*<sub>*i*</sub> / *T*) / Σ<sub>*j*</sub> exp(*z*<sub>*j*</sub> / *T*). A temperature below 1 concentrates probability on the highest-scoring tokens; a temperature above 1 spreads it more evenly. Dividing by *T* does not change the order of the tokens. Any token with a nonzero probability can be drawn, including one that is not the most likely.

Sampling is random, but it can be made repeatable. Setting a **random seed** fixes the sequence of random numbers, so the same seed, settings and software reproduce the same output. Library implementations may also apply further filters during sampling, such as top-k or top-p; Module 4 covers them.

### 5. Stopping criteria

Autoregressive decoding needs a rule for when to stop. Two stopping criteria are standard:

- **EOS token.** The model generates its end-of-sequence token. For GPT-2 this is `<|endoftext|>`, token ID 50256, which marked the boundary between documents in its training data. The EOS token is a signal to stop and is not shown in the output text.
- **`max_new_tokens`.** The caller sets an upper limit on the number of generated tokens. Generation stops when the limit is reached, even in the middle of a sentence.

Generation ends at whichever criterion is met first. A run that ends with an incomplete sentence was stopped by `max_new_tokens`.

### Worked example: one prompt through GPT-2

The following trace uses the prompt *"Write a birthday wish for my friend"* with `openai-community/gpt2`. All values below were produced by running the model and are reproduced in the companion notebook. The animation steps through the same six stages.

*\[Interactive animation goes here: `<agenticed-inf-prompt-processing>`\]*

#### Step 1: The prompt

The application submits the prompt as plain text: `"Write a birthday wish for my friend"`.

#### Step 2: Tokenization

Byte-level BPE tokenization splits the prompt into seven tokens. The tensor of token IDs, `input_ids`, has shape `(1, 7)`: one sequence of seven tokens.

| Position | Token ID | Token |
| --- | --- | --- |
| 1 | 16594 | `'Write'` |
| 2 | 257 | `' a'` |
| 3 | 10955 | `' birthday'` |
| 4 | 4601 | `' wish'` |
| 5 | 329 | `' for'` |
| 6 | 616 | `' my'` |
| 7 | 1545 | `' friend'` |

Every token after the first carries its leading space, as described in section 2.

#### Step 3: The prefill forward pass

The model processes all seven token IDs in a single prefill forward pass. The output logits have shape `(1, 7, 50257)`: for each of the seven positions, one logit for each of the 50,257 vocabulary tokens. Only the last row, at the position of `' friend'`, is needed to choose the next token. Throughout this process, the model's weights remain frozen.

#### Step 4: Logits to probabilities

Applying softmax to the last row of logits gives a probability for every token in the vocabulary. The five most likely next tokens are:

| Rank | Token | Token ID | Probability |
| --- | --- | --- | --- |
| 1 | `'.'` | 13 | 11.46% |
| 2 | `','` | 11 | 10.46% |
| 3 | `' and'` | 290 | 5.95% |
| 4 | `' who'` | 508 | 3.11% |
| 5 | `'!'` | 0 | 2.36% |

Together these five tokens account for about 33% of the probability. The remaining 67% is spread across the other 50,252 tokens. No single continuation dominates: the model treats many next tokens as plausible. Greedy decoding selects the highest-probability token, `'.'`.

#### Step 5: Autoregressive decoding

The chosen token is appended to the input, and the model runs again on the sequence of eight tokens. The table traces all 15 greedy decoding steps. The input length grows by one token per step, and the generated text is shown with `\n` marking a newline.

| Step | Input length (tokens) | Token chosen | Generated text so far |
| --- | --- | --- | --- |
| 1 | 7 | `'.'` | `.` |
| 2 | 8 | `'\n'` | `.\n` |
| 3 | 9 | `'\n'` | `.\n\n` |
| 4 | 10 | `'I'` | `.\n\nI` |
| 5 | 11 | `"'m"` | `.\n\nI'm` |
| 6 | 12 | `' not'` | `.\n\nI'm not` |
| 7 | 13 | `' sure'` | `.\n\nI'm not sure` |
| 8 | 14 | `' if'` | `.\n\nI'm not sure if` |
| 9 | 15 | `' I'` | `.\n\nI'm not sure if I` |
| 10 | 16 | `"'m"` | `.\n\nI'm not sure if I'm` |
| 11 | 17 | `' going'` | `.\n\nI'm not sure if I'm going` |
| 12 | 18 | `' to'` | `.\n\nI'm not sure if I'm going to` |
| 13 | 19 | `' be'` | `.\n\nI'm not sure if I'm going to be` |
| 14 | 20 | `' able'` | `.\n\nI'm not sure if I'm going to be able` |
| 15 | 21 | `' to'` | `.\n\nI'm not sure if I'm going to be able to` |

The full text after 15 steps is:

```text
Write a birthday wish for my friend.

I'm not sure if I'm going to be able to
```

The output is not a birthday wish. As a base model, GPT-2 treats the prompt as the opening sentence of a document and continues it with the most probable text, which here reads like the start of a personal post.

#### Step 6: Stopping

The run used `max_new_tokens=15`. The model did not generate the EOS token (ID 50256) within those 15 steps, so generation stopped at the limit, in the middle of a sentence. The generated token IDs are then decoded back into text.

Producing 15 tokens required 15 forward passes. The prefill forward pass produced the first token, and each of the other 14 tokens required one further pass. This cost, one forward pass per generated token, is the central constraint of LLM inference and the subject of Modules 3 and 7.

#### Changing one input: temperature sampling

The second run keeps the model and prompt and changes the decoding strategy, from greedy decoding to temperature sampling with `temperature=0.8`. It sets `max_new_tokens=20` and the random seed `torch.manual_seed(42)`:

```text
Write a birthday wish for my friend!

He is my hero!

Thank you to my friends and family for accepting my
```

| | Greedy decoding | Temperature sampling |
| --- | --- | --- |
| Settings | `argmax`, `max_new_tokens=15` | `do_sample=True`, `temperature=0.8`, `max_new_tokens=20`, seed 42 |
| First generated token | `'.'` (11.46%) | `'!'` (2.36% at *T* = 1) |
| Repeatable | Always | Only with the same seed, settings and software |
| Stopped by | `max_new_tokens` | `max_new_tokens` |

The first token differs because the two strategies use the same distribution in different ways. Greedy decoding always takes `'.'`, the most likely token. Sampling draws a token at random in proportion to its probability. A temperature of 0.8 makes the distribution somewhat sharper than at *T* = 1, but `'!'` still has a nonzero probability, and with seed 42 the random draw selects it. Every later token is conditioned on that choice, so the two continuations diverge from the first step. This run also ends mid-phrase, which shows that `max_new_tokens` stopped it before the model generated an EOS token.

A different seed, temperature or library version can produce a different continuation. For this reason, applications that need reproducible output either use greedy decoding or record the seed and all sampling settings.

### Why inference matters

Training happens once per model; inference happens for every request. The performance of a deployed model is therefore determined mostly by inference, along three dimensions:

- **Latency:** the time until the first token appears, and the time between subsequent tokens.
- **Cost:** each generated token requires a forward pass through all the model's parameters, so cost grows with the number of tokens. Many providers price their services per token for this reason.
- **Throughput:** the number of requests, or tokens, a system can serve per second when many users submit prompts at the same time.

The remaining modules address these dimensions in order:

| Question | Module |
| --- | --- |
| How do the training and inference computations differ? | Module 2: Training and Inference |
| Why does processing the prompt differ from generating the response? | Module 3: The Prefill and Decode Phases |
| How do decoding strategies choose each token? | Module 4: Autoregressive Decoding and Sampling |
| How much GPU memory does a model need? | Module 5: GPU Memory Requirements |
| How can a model be stored with fewer bits per parameter? | Module 6: Quantization |
| How does a model avoid recomputing earlier tokens? | Module 7: KV Caching and PagedAttention |
| How can one system serve many requests at once? | Module 8: Static and Continuous Batching |
| Which software runs models in production? | Module 9: Inference Engines: vLLM and SGLang |
| How are speed and efficiency measured and improved? | Module 10: Benchmarking and Optimizing Inference |
| How is a model deployed for real users? | Module 11: Model Serving and Deployment |

### Recap

- **Training** sets a model's parameters; **inference** uses them, frozen, to produce text from a prompt.
- **Byte-level BPE tokenization** converts text into **token IDs**. In GPT-2, a leading space is part of the token that follows it.
- The **prefill forward pass** processes all prompt tokens at once and produces **logits** of shape (batch, positions, vocabulary), here `(1, 7, 50257)`. The last position's logits score the next token.
- **Softmax** turns logits into a probability distribution. **Greedy decoding** takes the most likely token; **temperature sampling** draws one at random.
- **Autoregressive decoding** appends each chosen token and runs the model again, until the **EOS token** or **`max_new_tokens`** stops it.

### Key terms

| Term | Definition |
| --- | --- |
| LLM (large language model) | A neural network trained on large amounts of text to predict the next token |
| Training | The process that sets a model's parameters by reducing its prediction error on training data |
| Inference | Running a trained model, with frozen weights, to produce output from a prompt |
| Parameters (weights) | The numerical values that define a model's computation; GPT-2 has about 124 million |
| Frozen weights | Parameters that are read but not updated, as during inference |
| Prompt | The input text submitted to the model |
| Token | A unit of text in the model's vocabulary: a word, part of a word, a byte or a symbol |
| Byte-level BPE tokenization | Tokenization that starts from the 256 byte values and merges frequent pairs into larger tokens |
| Vocabulary | The fixed set of tokens a model can read and produce; 50,257 for GPT-2 |
| Token ID | The integer index of a token in the vocabulary |
| Forward pass | One run of the input through every layer of the model |
| Prefill forward pass | The first forward pass of a request, which processes all prompt tokens in parallel |
| Logits | The model's raw, unnormalized score for every vocabulary token at each position |
| Softmax probability distribution | The probabilities obtained by applying softmax to logits; they are non-negative and sum to 1 |
| Autoregressive decoding | Generating text one token at a time, feeding each chosen token back as input |
| Greedy decoding | Choosing the highest-probability token (`argmax`) at every step |
| Temperature sampling | Dividing logits by a temperature, applying softmax and drawing the next token at random |
| Random seed | A value that fixes the random-number sequence, making sampled output repeatable |
| EOS token | The end-of-sequence token; for GPT-2, `<\|endoftext\|>` with ID 50256 |
| `max_new_tokens` | The caller's upper limit on the number of tokens generated |

## Sources

- [What are tokens and how to count them? (OpenAI Help Center)](https://help.openai.com/en/articles/4936856-what-are-tokens-and-how-to-count-them): the estimate that 100 tokens correspond to about 75 English words.
- [openai-community/gpt2 model card (Hugging Face)](https://huggingface.co/openai-community/gpt2): model size (124 million parameters), byte-level BPE tokenizer, vocabulary of 50,257 tokens, and training as a base model.
- Radford et al., [*Language Models are Unsupervised Multitask Learners*](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) (OpenAI, 2019): the GPT-2 paper, including its byte-level BPE vocabulary.
- Sennrich, Haddow and Birch, [*Neural Machine Translation of Rare Words with Subword Units*](https://arxiv.org/abs/1508.07909) (2016): the byte-pair encoding method for tokenization.
- [Generation strategies (Hugging Face Transformers documentation)](https://huggingface.co/docs/transformers/generation_strategies): greedy decoding and sampling with `generate()`.
- Worked-example values: `openai-community/gpt2`, run in Google Colab and reproduced in `labs/llm_inference_01_introduction.ipynb`.
