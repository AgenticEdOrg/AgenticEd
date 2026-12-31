## Lesson 4: Autoregressive Decoding and Sampling

A forward pass does not produce a word. It produces 50,257 logits, one for each token in the vocabulary of GPT-2, and a separate rule turns those logits into one chosen token. This rule is the decoding strategy, and it determines whether a model repeats itself, stays on topic or writes something unexpected.

This lesson examines the rule in detail. It starts from the five most likely next tokens measured in Lesson 1 and applies temperature, top-k and top-p to them by hand. The companion notebook repeats each calculation on the full distribution.

**Reading time:** about 18 minutes

**Companion notebook:** [`labs/llm_inference_04_decoding_and_sampling.ipynb`](../../labs/llm_inference_04_decoding_and_sampling.ipynb)

### Learning objectives

After this lesson, you will be able to:

- Describe where the decoding strategy sits in the autoregressive decoding loop.
- Explain why greedy decoding is deterministic and why it can produce repetitive text.
- Calculate how a temperature changes the ratio between the probabilities of two tokens.
- Apply top-k and top-p filtering to a distribution and renormalize the result.
- State the order in which the three settings are applied, and choose suitable settings for a task.

### The model used in this lesson

| Property | Value |
| --- | --- |
| Model | `openai-community/gpt2` |
| Vocabulary size | 50,257 tokens |
| Prompt | `"Write a birthday wish for my friend"`, 7 tokens |
| Distribution studied | The next token after the prompt, at temperature 1 |
| Five most likely tokens | `'.'` 11.46%, `','` 10.46%, `' and'` 5.95%, `' who'` 3.11%, `'!'` 2.36% |
| Combined probability of the five | 33.34% |
| All other tokens | 50,252 tokens share the remaining 66.66% |

### 1. The decoding loop and the decoding strategy

Lesson 1 introduced autoregressive decoding as a loop: run the model, choose one token, append it, and run the model again. The model performs the first step and the decoding strategy performs the second. The two are independent, so the same model can be used with any strategy.

Each pass through the loop has four stages:

1. The forward pass produces the logits at the last position.
2. The decoding strategy adjusts the logits or removes some candidates.
3. Softmax converts what remains into probabilities, and one token is chosen.
4. The token is appended to the sequence, and the loop continues until a stopping criterion is met.

The second and third stages cost very little compared with the forward pass. Changing the decoding strategy therefore has almost no effect on speed. It affects only which text is produced.

### 2. Greedy decoding

Greedy decoding chooses the token with the highest probability at every step. It uses no random numbers, so the same model, prompt and software give the same output. For the prompt in this lesson, it always begins with `'.'`.

The method has two limitations. First, it considers one step at a time. A token that looks best now can lead to a continuation that is less probable overall, and greedy decoding never goes back to correct the choice.

Second, it tends to repeat itself on long outputs. Holtzman et al. (2020) found that text chosen by maximizing probability is often generic and repetitive, a problem they named **text degeneration**. Human writing does not consist only of the most probable words. It regularly includes tokens that a model considers unlikely.

Greedy decoding remains a good choice when a task has one correct answer, such as extracting a date from a document. For open-ended writing, most systems sample instead.

### 3. Temperature

**Sampling** draws the next token at random, in proportion to its probability. Temperature sampling first divides every logit by a temperature *T*:

> *p*<sub>*i*</sub>(*T*) = exp(*z*<sub>*i*</sub> / *T*) / Σ<sub>*j*</sub> exp(*z*<sub>*j*</sub> / *T*)

The effect is easiest to see by comparing two tokens. The denominator is the same for both, so it cancels, and the ratio of their probabilities depends only on the temperature:

> *p*<sub>*a*</sub>(*T*) / *p*<sub>*b*</sub>(*T*) = (*p*<sub>*a*</sub> / *p*<sub>*b*</sub>)<sup>1/*T*</sup>

At *T* = 1, the token `'.'` is 11.46 / 2.36 = 4.86 times as likely as `'!'`. At *T* = 0.5 the ratio is squared, and `'.'` becomes 23.6 times as likely. At *T* = 2 the ratio is the square root, 2.2. A low temperature makes the distribution sharper, and a high temperature makes it flatter.

The order of the tokens never changes, because raising ratios to a positive power preserves which token is larger.

As *T* approaches 0, the ratio grows without limit and sampling becomes the same as greedy decoding. A temperature of exactly 0 cannot be used in the formula, because dividing by zero is undefined. Many inference servers accept it as a request for greedy decoding.

### 4. Top-k sampling

Temperature reshapes the distribution but keeps every token possible. In the example, 50,252 tokens outside the top five share 66.66% of the probability. Each one is unlikely, but together they are drawn often, and many of them do not fit the text.

**Top-k sampling** keeps only the *k* most likely tokens and removes the rest. The removed tokens receive a probability of zero. The remaining probabilities no longer sum to 1, so each is divided by their total. This step is called **renormalization**.

With *k* = 3, the kept tokens have a combined probability of 11.46% + 10.46% + 5.95% = 27.87%. After renormalization, `'.'` has a probability of 11.46 / 27.87 = 41.12%, `','` has 37.53% and `' and'` has 21.35%.

The weakness of top-k is that *k* is fixed while the shape of the distribution is not. After the words *"The capital of France is"*, one token may hold most of the probability, and a value of 50 admits many poor candidates. After *"My favourite food is"*, hundreds of tokens are reasonable, and the same value removes good ones.

### 5. Top-p sampling

**Top-p sampling**, also called **nucleus sampling**, adapts the number of candidates to the distribution. It sorts the tokens by probability, adds them up from the largest, and keeps the smallest set whose combined probability reaches a threshold *p*. This set is the **nucleus**.

The cumulative probabilities of the five tokens show how the threshold works:

| Rank | Token | Probability | Cumulative probability |
| --- | --- | --- | --- |
| 1 | `'.'` | 11.46% | 11.46% |
| 2 | `','` | 10.46% | 21.92% |
| 3 | `' and'` | 5.95% | 27.87% |
| 4 | `' who'` | 3.11% | 30.98% |
| 5 | `'!'` | 2.36% | 33.34% |

With *p* = 0.3, the first three tokens reach only 27.87%, so the fourth is included and the nucleus has four tokens. After renormalization they have probabilities of 36.99%, 33.76%, 19.21% and 10.04%. A more typical setting such as *p* = 0.9 keeps far more than five tokens here, because the distribution is broad.

When the model is confident, the same threshold keeps very few tokens. If one token already holds 95% of the probability, a value of *p* = 0.9 keeps only that token. The number of candidates follows the certainty of the model.

### 6. Combining the settings

The three settings can be used together, and their order matters. The Hugging Face Transformers library applies them in this sequence:

1. **Temperature** rescales the logits.
2. **Top-k** keeps the *k* highest-scoring tokens.
3. **Top-p** keeps the nucleus of the distribution that remains.
4. Softmax renormalizes the result, and one token is drawn.

Because temperature comes first, it changes how many tokens top-p keeps. A low temperature concentrates probability on the leading tokens, so the threshold is reached sooner. Temperature does not change which tokens top-k keeps, because it does not change their order.

The table lists common starting points. They are conventions rather than rules, and the right values depend on the model and the task.

| Task | Typical settings | Reason |
| --- | --- | --- |
| Extraction, classification, structured output | Greedy decoding | One answer is correct and results should be repeatable |
| Factual question answering, summaries | Temperature 0.2–0.5 | Small variation in wording, little drift in content |
| Conversation | Temperature 0.7–1.0 with top-p 0.9–0.95 | Natural variety without the least likely tokens |
| Brainstorming, fiction | Temperature 1.0 or slightly higher with top-p 0.95 | Wider choice of continuations |

### Worked example: choosing the next token by hand

The following steps apply each setting to the five measured probabilities. The wheel shows the same distribution, and each draw samples the first output token again. The numbers are exact whenever only the five listed tokens can be drawn. When the other 50,252 tokens remain in play and the temperature is not 1, the wheel shows an estimate and says so.

*\[Interactive wheel goes here: `<agenticed-inf-sampling-lab>`\]*

#### Step 1: Start from the measured distribution

At *T* = 1 with no filter, any of the 50,257 tokens can be drawn. The five leading tokens cover 33.34% of the wheel. The probability that a draw falls outside them is 66.66%, so about two draws in three give a token that is not in the table.

#### Step 2: Keep five tokens with top-k

Setting *k* = 5 removes the other 50,252 tokens. Each remaining probability is divided by 0.3334:

| Token | Before | After renormalization |
| --- | --- | --- |
| `'.'` | 11.46% | 34.37% |
| `','` | 10.46% | 31.37% |
| `' and'` | 5.95% | 17.85% |
| `' who'` | 3.11% | 9.33% |
| `'!'` | 2.36% | 7.08% |

#### Step 3: Change the temperature

With *k* = 5 fixed, each probability is raised to the power 1/*T* and the results are renormalized. No other tokens are involved, so these values are exact.

| Token | *T* = 0.5 | *T* = 1 | *T* = 2 |
| --- | --- | --- | --- |
| `'.'` | 45.07% | 34.37% | 27.39% |
| `','` | 37.55% | 31.37% | 26.17% |
| `' and'` | 12.15% | 17.85% | 19.74% |
| `' who'` | 3.32% | 9.33% | 14.27% |
| `'!'` | 1.91% | 7.08% | 12.43% |

The order of the tokens is the same in every column. The gap between the first and the last token shrinks as the temperature rises.

#### Step 4: Draw a token

A computer draws from a distribution by choosing a random number between 0 and 1 and finding the token whose interval contains it. With *k* = 5 and *T* = 1, the interval from 0 to 0.3437 belongs to `'.'` and the interval from 0.3437 to 0.6574 belongs to `','`. A random number of 0.5 therefore selects `','`.

The chosen token is appended to the prompt, and the model runs again. The next distribution is entirely different, because it depends on the token that was just drawn.

### Changing one input: the random seed

A **random seed** fixes the sequence of random numbers, so the same seed gives the same draws. Lesson 1 used `torch.manual_seed(42)` with a temperature of 0.8 and obtained a continuation that began with `'!'`. The notebook keeps every setting the same and changes only the seed.

Each seed can produce a different first token, and every later token then depends on that choice. Two outputs from the same prompt can therefore differ completely after the first few words. Neither is an error. Both are samples from the distribution that the model computed.

Repeatability also has limits. The seed fixes the random numbers, but not the arithmetic. A different library version, a different GPU or a different batch size can change the logits slightly, and one changed token changes everything after it.

### Consequences for applications

- **Evaluation:** a single sampled output says little about a system. Tests should use greedy decoding or evaluate several samples.
- **Reproducibility:** an application should record the temperature, top-k, top-p, seed and model version with each output that may be examined later.
- **Accuracy:** a low temperature makes output more consistent, not more correct. If the most probable answer is wrong, greedy decoding returns the wrong answer every time.
- **Defaults:** libraries and hosted services apply their own default values. An application should set the values it depends on.

The decoding strategy decides which token comes next. It does not change the amount of memory that the forward pass needs. Module 5 calculates that amount.

### Recap

- The **decoding strategy** turns logits into one chosen token. It is independent of the model and has almost no effect on speed.
- **Greedy decoding** takes the most likely token. It is repeatable but can lead to repetitive text on long outputs.
- **Temperature** raises the ratio between two probabilities to the power 1/*T*. It changes how sharp the distribution is, and never the order of the tokens.
- **Top-k** keeps a fixed number of tokens. **Top-p** keeps the smallest set whose combined probability reaches a threshold, so its size adapts to the distribution.
- The remaining probabilities are **renormalized** before a token is drawn. For GPT-2 with *k* = 5, `'.'` rises from 11.46% to 34.37%.

### Key terms

| Term | Definition |
| --- | --- |
| Decoding strategy | The rule that chooses the next token from the logits |
| Text degeneration | Generic or repetitive output that results from always choosing highly probable tokens |
| Sampling | Drawing the next token at random, in proportion to its probability |
| Temperature | The value that divides the logits before softmax; below 1 sharpens the distribution, above 1 flattens it |
| Top-k sampling | Sampling from only the k most likely tokens |
| Top-p sampling | Sampling from the smallest set of tokens whose combined probability reaches p |
| Nucleus | The set of tokens that top-p sampling keeps |
| Renormalization | Dividing the remaining probabilities by their total so that they sum to 1 |
| Cumulative probability | The running total of probabilities, added from the most likely token downward |
| Random seed | A value that fixes the sequence of random numbers and makes the draws repeatable |

## Sources

- Holtzman et al., [*The Curious Case of Neural Text Degeneration*](https://arxiv.org/abs/1904.09751) (2020): repetition under maximization, and nucleus sampling.
- Fan, Lewis and Dauphin, [*Hierarchical Neural Story Generation*](https://arxiv.org/abs/1805.04833) (2018): top-k sampling.
- [Generation strategies (Hugging Face Transformers documentation)](https://huggingface.co/docs/transformers/generation_strategies): greedy decoding and sampling with `generate()`.
- [Utilities for generation (Hugging Face Transformers documentation)](https://huggingface.co/docs/transformers/internal/generation_utils): the temperature, top-k and top-p logits processors.
- Worked-example values: the five probabilities measured in Lesson 1 with `openai-community/gpt2`; all other values are calculated from them and reproduced in `labs/llm_inference_04_decoding_and_sampling.ipynb`.
