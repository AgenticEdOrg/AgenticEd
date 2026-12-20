# LLM Fundamentals: Course Outline

## About this course

Large language models (LLMs) generate text by repeatedly predicting the next token in a sequence. This course explains how that process works, from the moment a prompt is submitted to the moment a complete reply is returned. It covers how text is converted into numerical form, how the transformer architecture processes that representation, how models are trained, and how a reply is generated one token at a time. The course concludes with the practical use of open-weight models.

The course emphasises conceptual understanding over mathematical derivation. Where a calculation is essential, such as cosine similarity or the attention computation, it is introduced step by step with a worked example.

### Intended audience and prerequisites

The course is intended for learners who use LLM-based tools and want to understand how they work. Learners should be able to read and run basic Python code. Familiarity with vectors and matrix multiplication is helpful from Module 3 onward; the required ideas are introduced where they are used.

### Course learning outcomes

On completing the course, learners will be able to:

1. Describe the complete path from an input prompt to a generated reply, naming each stage and the representation it produces.
2. Explain how tokenization and embeddings convert text into numerical vectors, and how this affects cost, context limits and model behaviour.
3. Describe the structure of a transformer and the role of self-attention within it.
4. Explain how a model is pre-trained by next-token prediction and adapted into an assistant through post-training.
5. Explain how decoding and sampling settings determine the text a model produces.
6. Select, run and evaluate a small open-weight model, taking its size and licence into account.

### Structure of each module

Each module consists of a lesson and a companion Jupyter notebook. Every lesson follows the same structure:

1. **Learning objectives:** what the learner will be able to do after the module.
2. **Concept:** the idea, introduced in a logical order.
3. **Worked example:** the concept applied step by step to the course's running example.
4. **Diagram:** a figure for each step that benefits from a visual explanation.
5. **Summary and key terms.**
6. **Review questions.**

The companion notebook uses the same example and terminology as the lesson. It explains what each important code cell does and what the learner should observe, shows the effect of changing one input, and ends with a short independent exercise.

### Running example

A single prompt is followed throughout the course: *"Write a short birthday message for my grandma."* Each module examines one stage of how a model processes this prompt and produces a reply, so that the stages can be connected into one complete picture by the end of the course.

---

## Module 1: Introduction to Large Language Models

**Overview.** This module defines a large language model and gives an overview of the full generation process. An LLM is a neural network, trained on a large body of text, that estimates the probability of each possible next token given the tokens that precede it. Applying this single operation repeatedly allows the model to produce extended text. The same mechanism also explains the model's principal limitations: because the model produces the most probable continuation, it can generate fluent text that is factually incorrect.

**Learning objectives.** Learners will be able to:
- Define a large language model in one sentence.
- List, in order, the stages by which a prompt becomes a reply: tokenization, embedding, processing by transformer layers, next-token prediction and the generation loop.
- Identify tasks to which LLMs are well suited and describe their main limitations: hallucination, a fixed training cut-off, unreliable arithmetic and the absence of memory between separate conversations.

**Key concepts.** Language model; token; next-token prediction; probability distribution; hallucination; training cut-off.

**Worked example.** The birthday prompt is traced through each stage at a high level, ending with the probability distribution over candidate first tokens of the reply.

**Diagram.** The end-to-end pipeline: prompt → tokens → embeddings → transformer layers → next-token probabilities → selected token, with a loop back to the input.

**Companion notebook.** Load GPT-2 Small, tokenize a prefix of the birthday message, display the probabilities of the most likely next tokens, and generate a short continuation one token at a time.

**Prerequisites.** None.

---

## Module 2: Tokenization and Embeddings

**Overview.** Before a model can process text, the text must be converted into numbers. A tokenizer divides text into tokens, which may be whole words, parts of words or individual bytes, and assigns each token an integer ID. Most current tokenizers learn their vocabulary with byte-pair encoding (BPE). Each token ID is then mapped to an embedding: a vector of several hundred to several thousand numbers whose position reflects aspects of the token's meaning. The module also explains why token counts determine cost and context usage, and why counts differ between languages.

**Learning objectives.** Learners will be able to:
- Tokenize a sentence with a given tokenizer and explain why the same text yields different token counts in different tokenizers and languages.
- Describe how byte-pair encoding constructs a vocabulary.
- Distinguish a token ID, which identifies a token, from an embedding, which represents its meaning.
- Compute the cosine similarity of two embeddings and interpret the result.
- Explain how token counts affect cost and context-window usage.

**Key concepts.** Tokenizer; vocabulary; byte-pair encoding; token ID; embedding; embedding dimension; cosine similarity; token embeddings and sentence embeddings.

**Worked example.** The sentence "Happy birthday, Grandma!" is tokenized with the GPT-2 tokenizer (6 tokens) and the o200k_base tokenizer used by GPT-4o (5 tokens). The same greeting in Spanish and Hindi is then tokenized for comparison, and the similarity of sentence pairs with related and unrelated meanings is measured.

**Diagram.** Text → tokens → token IDs → embedding vectors, followed by a two-dimensional projection of embeddings in which related words lie close together.

**Companion notebook.** Compare GPT-2 and o200k_base tokenization with the `tiktoken` library; examine how capitalisation, leading spaces, numbers, emoji and non-English text are split; compute sentence embeddings with the all-MiniLM-L6-v2 model and compare cosine similarities.

**Prerequisites.** Module 1.

---

## Module 3: Neural Networks and the Transformer Architecture

**Overview.** This module describes the computation that takes place after embedding. A neural network consists of layers, each of which transforms an input vector into an output vector by means of learned weights and a non-linear function. The transformer, introduced by Vaswani et al. in 2017, arranges these operations into repeated blocks, each containing a self-attention layer and a feed-forward network, connected by residual connections and layer normalisation. Because the transformer processes all positions of a sequence in parallel rather than one at a time, it can be trained efficiently on very large datasets, which made today's LLMs practical.

**Learning objectives.** Learners will be able to:
- Describe what a single neural network layer computes, without formal derivation.
- Name the components of a decoder-only transformer in the order in which data passes through them: token embedding, positional information, a stack of transformer blocks, and the output projection to vocabulary scores.
- Explain why parallel processing made the transformer more scalable than earlier recurrent architectures.

**Key concepts.** Neuron; layer; weights; activation function; feed-forward network; transformer block; residual connection; layer normalisation; positional encoding; decoder-only transformer.

**Worked example.** The embeddings of the birthday prompt are followed through the 12 transformer blocks of GPT-2 Small, noting that each block preserves the vector dimension (768) while updating its contents.

**Diagram.** A decoder-only transformer, showing the stack of blocks and the internal structure of a single block.

**Companion notebook.** Implement a single feed-forward layer in NumPy; load GPT-2 Small, print its architecture, and inspect the shape of the hidden states after each block.

**Prerequisites.** Modules 1 and 2.

---

## Module 4: Self-Attention and Multi-Head Attention

**Overview.** Self-attention allows the representation of each token to incorporate information from other tokens in the sequence. For each token, the model computes a query, a key and a value vector. The similarity between one token's query and each other token's key determines how much weight that token assigns to their values. In a decoder-only LLM, attention is causal: each token can attend only to itself and the tokens before it. Multi-head attention performs several attention computations in parallel, which allows different heads to capture different relationships between tokens.

**Learning objectives.** Learners will be able to:
- Explain the purpose of self-attention with reference to a concrete sentence.
- Compute scaled dot-product attention step by step for a small example: query–key scores, scaling, softmax and the weighted sum of values.
- Explain the purpose of the causal mask in a decoder-only model.
- Explain why multiple attention heads are used.

**Key concepts.** Self-attention; query, key and value; dot product; scaling; softmax; attention weights; causal mask; multi-head attention.

**Worked example.** In the sentence "The trophy didn't fit in the suitcase because it was too big", the attention computation is traced for the token "it", showing how attention weights over the earlier tokens are calculated.

**Diagram.** The attention computation for one token, and an attention-weight heatmap for the example sentence.

**Companion notebook.** Implement scaled dot-product attention with a causal mask in NumPy using small vectors; extract the attention weights of GPT-2 Small for the example sentence and examine which earlier tokens each head weights most heavily from the position of "it".

**Prerequisites.** Module 3.

---

## Module 5: Training Large Language Models

**Overview.** During pre-training, a model is shown large quantities of text and repeatedly predicts the next token. A loss function, usually cross-entropy, measures the difference between the predicted distribution and the actual next token. Gradient descent then adjusts the model's weights to reduce this loss. Pre-training produces a model that continues text but does not reliably follow instructions. Post-training adapts it into an assistant through supervised fine-tuning on instruction–response examples, usually followed by preference-based methods such as reinforcement learning from human feedback (RLHF).

**Learning objectives.** Learners will be able to:
- Describe pre-training as next-token prediction over a large text corpus.
- Explain what a loss function measures and how gradient descent uses it to update weights.
- Distinguish pre-training from post-training, and supervised fine-tuning from preference-based tuning.
- Explain why a pre-trained base model and an instruction-tuned model respond differently to the same prompt.

**Key concepts.** Training corpus; pre-training; loss; cross-entropy; gradient descent; learning rate; epoch; base model; supervised fine-tuning; RLHF; instruction-tuned model.

**Worked example.** The loss is calculated for the prediction of the token following "Happy birthday," given the model's probability distribution, and the effect of one weight update on that probability is shown.

**Diagram.** The training loop: input text → prediction → loss → weight update, together with the sequence from pre-training to post-training.

**Companion notebook.** Train a small character-level language model on a short text and plot its loss over training steps; compute the cross-entropy loss of GPT-2 Small on a sample sentence.

**Prerequisites.** Modules 1 to 4.

---

## Module 6: Next-Token Prediction and Text Generation

**Overview.** The final layer of the model produces a score, or logit, for every token in the vocabulary. The softmax function converts these scores into a probability distribution. A decoding strategy then selects one token, which is appended to the sequence, and the process repeats until the model produces an end-of-sequence token or reaches a length limit. Because each token is produced in turn, applications can display the reply as it is generated, a technique known as streaming.

**Learning objectives.** Learners will be able to:
- Convert a vector of logits into probabilities with the softmax function.
- Describe the autoregressive generation loop and the conditions under which it stops.
- Apply greedy decoding to select the next token.
- Explain why generated replies appear incrementally in chat applications.

**Key concepts.** Logit; softmax; probability distribution; autoregressive generation; greedy decoding; end-of-sequence token; maximum length; streaming.

**Worked example.** The reply to the birthday prompt is generated token by token, showing at each step the most probable candidate tokens and the token selected.

**Diagram.** The generation loop, from logits through softmax and selection, with the selected token appended to the input.

**Companion notebook.** Implement the generation loop manually with GPT-2 Small, printing the top candidate tokens and their probabilities at each step, and compare the result with the library's built-in generation function.

**Prerequisites.** Modules 1 to 5.

---

## Module 7: Sampling Methods and Context Windows

**Overview.** Greedy decoding always selects the most probable token, which tends to produce repetitive text. Sampling methods instead select tokens at random according to their probabilities. Temperature rescales the logits before softmax: lower values concentrate probability on the most likely tokens, while higher values spread it more evenly. Top-k sampling restricts the choice to the k most probable tokens, and top-p (nucleus) sampling restricts it to the smallest set of tokens whose cumulative probability reaches p. The module also covers the context window: the maximum number of tokens a model can process at once, covering both the input and the generated output. Text outside the window cannot be used by the model, so applications must shorten or summarise earlier content when a conversation exceeds the limit.

**Learning objectives.** Learners will be able to:
- Explain the effect of temperature, top-k and top-p on the next-token distribution.
- Choose appropriate sampling settings for factual and creative tasks, and justify the choice.
- Define a context window and calculate whether a given input fits within it.
- Describe the strategies applications use when a conversation exceeds the context window.

**Key concepts.** Deterministic and stochastic decoding; temperature; top-k sampling; top-p (nucleus) sampling; random seed; context window; truncation; summarisation.

**Worked example.** The probability distribution for the first token of the birthday reply is shown at several temperatures and with top-k and top-p filtering applied, followed by several generated replies for each setting.

**Diagram.** A single next-token distribution under different temperatures, and the context window represented as a fixed-length span over a growing conversation.

**Companion notebook.** Apply temperature, top-k and top-p to a GPT-2 Small distribution and compare the resulting replies; count the tokens in a long document and compare the total with GPT-2's context length of 1,024 tokens.

**Prerequisites.** Module 6.

---

## Module 8: Working with Open-Weight Models

**Overview.** Some developers publish the trained weights of their models. These open-weight models, including the Llama, Mistral, Qwen and Gemma families, can be downloaded and run on local or private hardware, which keeps data under the user's control and allows the model to be adapted. Each model is released under its own licence, and these licences differ in what they permit. The module covers how to locate and compare models, estimate their hardware requirements from the number of parameters and the numerical precision, and run a small model locally.

**Learning objectives.** Learners will be able to:
- Locate and compare open-weight models on the Hugging Face Hub using model cards.
- Estimate the memory required to load a model's weights from its parameter count and precision, including the effect of quantization.
- Run a small instruction-tuned model locally and generate a reply.
- Read a model licence and determine whether it permits a stated use.

**Key concepts.** Open-weight model; model card; parameter count; precision; quantization; base and instruction-tuned variants; licence.

**Worked example.** The birthday prompt is submitted to a small open-weight instruction-tuned model, after its memory requirement has been estimated and its licence checked.

**Diagram.** The relationship between parameter count, numerical precision and the memory required to load a model.

**Companion notebook.** Load a small instruction-tuned open-weight model with the Hugging Face `transformers` library, generate a reply to the birthday prompt, and compare its memory footprint at different precisions.

**Prerequisites.** Modules 1 to 7.