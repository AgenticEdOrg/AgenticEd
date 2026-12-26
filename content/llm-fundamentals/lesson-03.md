# Lesson 3: Neural Networks and the Transformer Architecture

## Learning objectives

By the end of this lesson, you will be able to:

1. Describe what a single neural network layer computes, without formal derivation.
2. Name the components of a decoder-only transformer in the order in which data passes through them: token embedding, positional information, a stack of transformer blocks, and the output projection to vocabulary scores.
3. Explain why parallel processing made the transformer more scalable than earlier recurrent architectures.

**Prerequisites.** Lessons 1 and 2.
**Companion notebook.** `lesson-03.ipynb`

---

## 3.1 From embeddings to predictions

Lesson 2 ended with a list of vectors: one embedding for each token of the prompt. This lesson describes the computation that turns those vectors into a prediction of the next token. That computation is performed by a **neural network**, and in a modern LLM the network has a particular structure called the **transformer**.

The lesson proceeds from the smallest part to the whole. It begins with a single layer of a neural network, combines two layers into a feed-forward network, and then assembles the complete transformer. The running example, *"Write a short birthday message for my grandma"*, is followed through GPT-2 Small, the model introduced in Lesson 1.

<!-- ANIMATION: <agenticed-llm-transformer></agenticed-llm-transformer> -->

## 3.2 What a neural network layer computes

A **neural network** is a sequence of layers. Each **layer** receives a vector of numbers and produces another vector of numbers. A layer consists of units called **neurons**, and each neuron produces one number of the output.

A neuron performs two steps:

1. **Weighted sum.** It multiplies each input by a **weight**, adds the products together, and adds one further number called a **bias**. The weight determines how strongly that input influences the neuron, and in which direction.
2. **Activation.** It passes the sum through a fixed non-linear function called the **activation function**.

The weights and biases are the layer's parameters. They are learned during training, which Lesson 5 describes; when the trained model is used, they do not change.

**Worked example.** Consider a layer with three neurons that receives the input **x** = (1, 2). Its activation function is the **rectified linear unit (ReLU)**, which leaves positive numbers unchanged and replaces negative numbers with 0. Table 3.1 shows the calculation.

**Table 3.1.** A layer of three neurons applied to the input (1, 2).

| Neuron | Weights | Bias | Weighted sum | After ReLU |
|---|---|---|---|---|
| 1 | 1, −1 | 0 | 1 × 1 + (−1) × 2 + 0 = −1 | 0 |
| 2 | 0.5, 0.5 | −0.5 | 0.5 × 1 + 0.5 × 2 − 0.5 = 1 | 1 |
| 3 | −1, 1 | 0.5 | (−1) × 1 + 1 × 2 + 0.5 = 1.5 | 1.5 |

The layer has transformed a vector of two numbers, (1, 2), into a vector of three numbers, (0, 1, 1.5). It has 9 parameters: 6 weights and 3 biases.

**Why the activation function is necessary.** A weighted sum of weighted sums is itself a weighted sum. Without an activation function, any number of layers could therefore be replaced by a single layer, and adding layers would add no capability. The activation function breaks this equivalence, which allows a network of several layers to represent relationships that no single layer can.

GPT-2 uses the **Gaussian error linear unit (GELU)**, a smooth function that behaves similarly to ReLU. For the three sums in Table 3.1, −1, 1 and 1.5, GELU gives −0.159, 0.841 and 1.400.

## 3.3 The feed-forward network

The transformer uses layers in pairs. A **feed-forward network** consists of two layers: the first expands the vector to a larger number of dimensions and applies the activation function, and the second projects the result back to the original number of dimensions.

**Worked example, continued.** The first layer expanded (1, 2) to (0, 1, 1.5). A second layer with two neurons and no activation function returns the vector to two dimensions:

- Neuron 1, with weights (1, 1, 0) and bias 0.5: 1 × 0 + 1 × 1 + 0 × 1.5 + 0.5 = **1.5**
- Neuron 2, with weights (0, −1, 2) and bias 0: 0 × 0 + (−1) × 1 + 2 × 1.5 + 0 = **2**

The feed-forward network has transformed (1, 2) into (1.5, 2). The output has the same number of dimensions as the input.

In GPT-2 Small, the feed-forward network has the same form on a larger scale: it expands each vector from 768 to 3,072 numbers, applies GELU, and projects the result back to 768 numbers.

## 3.4 The decoder-only transformer

The transformer was introduced by Vaswani et al. in 2017 for machine translation. The original design has two parts: an *encoder*, which reads the source sentence, and a *decoder*, which writes the translation. Most current LLMs, including the GPT and Llama families, use only the second part and are therefore called **decoder-only transformers**.

Data passes through a decoder-only transformer in the following order:

1. **Token embedding.** Each token ID selects its embedding from the embedding table, as described in Lesson 2.
2. **Positional information.** Information about each token's position in the sequence is added (Section 3.5).
3. **A stack of transformer blocks.** Each block updates every token's vector (Section 3.6). All blocks have the same structure, but each has its own learned weights.
4. **Output projection to vocabulary scores.** After a final layer normalisation, each vector is converted into one score, or logit, for every token in the vocabulary.

**Figure 3.1.** The decoder-only transformer, with the dimensions of GPT-2 Small.

```
token IDs
    │
    ▼
token embedding           each ID → 768 numbers
    │
    + ◀── positional information
    │
    ▼
┌──────────────────────────────────────┐
│  transformer block                   │
│    layer norm → self-attention → add │   × 12
│    layer norm → feed-forward  → add  │
└──────────────────────────────────────┘
    │
    ▼
final layer norm
    │
    ▼
output projection         768 numbers → 50,257 scores
```

## 3.5 Positional information

The token embedding depends only on the token, not on where it appears. In addition, self-attention by itself treats the tokens that precede a position as an unordered collection. Without further information, a single block would produce the same result at the last position for "short birthday message" as for "birthday short message".

Transformers therefore add **positional information**. GPT-2 uses learned **position embeddings**: a second table with one row of 768 numbers for each position from 0 to 1,023. The vector that enters the first block is the sum of two rows:

> input vector = token embedding + position embedding

For the token ` birthday`, which is the fourth token of the prompt and therefore occupies position 3, the input vector is row 10955 of the token embedding table plus row 3 of the position embedding table. If the same token appeared at a different position, its token embedding would be the same but its input vector would differ. The size of the position table, 1,024 rows, is also the size of GPT-2's context window.

The original transformer used fixed sine and cosine functions instead of a learned table. Many recent models, including the Llama family, use a third method, rotary position embedding, which applies positional information inside the attention layers.

## 3.6 Inside a transformer block

A **transformer block** contains two main components, which perform complementary tasks:

- **Self-attention** exchanges information *between* tokens. Each token's vector is updated with information from the token itself and the tokens that precede it. Lesson 4 examines this mechanism in detail.
- The **feed-forward network** processes *each token separately*. The same network, with the same weights, is applied to every token's vector. No information passes between tokens at this step.

Each component is accompanied by two supporting operations.

**Layer normalisation** rescales a vector so that its values have a mean of 0 and a variance of 1, and then applies a learned scale and shift to each dimension. It keeps the values within a stable range as they pass through many layers. For example, the vector (2, 4, 6, 8) has a mean of 5 and a standard deviation of 2.236. Before the learned scale and shift, normalisation gives (−1.342, −0.447, 0.447, 1.342). The vector (20, 40, 60, 80) gives exactly the same result: normalisation removes the difference in overall size and retains the pattern.

A **residual connection** adds the input of a component to its output:

> output = input + component(input)

In the worked example of Section 3.3, the input was (1, 2) and the feed-forward network produced (1.5, 2). With a residual connection, the result is (1, 2) + (1.5, 2) = **(2.5, 4)**. The component does not replace the vector; it contributes a change to it. This has two benefits: information from earlier layers is preserved, and training remains effective in networks with many layers, because each addition provides a direct path from the output back to earlier layers. A residual connection also requires each component to return a vector of the same size as its input, which is why the feed-forward network projects its result back to 768 numbers.

**Figure 3.2.** One transformer block in GPT-2.

```
      ┌──────── residual connection ─────────┐     ┌─────────── residual connection ────────────┐
      │                                      ▼     │                                            ▼
x ────┴──▶ layer norm ──▶ self-attention ──▶ + ────┴──▶ layer norm ──▶ feed-forward network ──▶ + ──▶ output
```

GPT-2 normalises the *input* of each component, an arrangement called **pre-normalisation**. The original transformer normalised after each addition. Current models differ in further details; the Llama family, for example, uses a simpler normalisation (RMSNorm) and a different activation function (SwiGLU), but the overall structure is the same.

## 3.7 Worked example: the birthday prompt in GPT-2 Small

The prompt *"Write a short birthday message for my grandma"* contains 8 tokens. Table 3.2 follows the prompt through GPT-2 Small. The first number of each shape is the number of tokens and the second is the number of values per token.

**Table 3.2.** The shape of the data at each stage.

| Stage | Operation | Shape of the result |
|---|---|---|
| Token IDs | 16594, 257, 1790, 10955, 3275, 329, 616, 49890 | 8 |
| Token embedding | Each ID selects a row of the token table | 8 × 768 |
| Positional information | Rows 0 to 7 of the position table are added | 8 × 768 |
| Blocks 1 to 12 | Each block adds two changes to every vector | 8 × 768 after every block |
| Final layer norm | Each vector is normalised | 8 × 768 |
| Output projection | Each vector becomes one score per vocabulary token | 8 × 50,257 |

Two observations follow from the table.

- **The shape is constant; the contents are not.** Every block receives 8 vectors of 768 numbers and returns 8 vectors of 768 numbers. Because the input and output have the same shape, blocks can be stacked to any depth: GPT-2 Small has 12, and GPT-2 XL, the largest version, has 48. What changes is the information in the vectors. The vector at the last position begins as a representation of ` grandma` at position 7. After 12 blocks, it has incorporated information from the whole request and is used to predict the token that follows.
- **Scores are produced at every position.** The model produces 50,257 scores for each of the 8 positions. To generate the next token, only the scores at the last position are used.

## 3.8 Where the parameters are

GPT-2 Small has 124,439,808 parameters. Table 3.3 shows how they are distributed.

**Table 3.3.** The parameters of GPT-2 Small by component.

| Component | Calculation | Parameters | Share |
|---|---|---|---|
| Token embedding | 50,257 × 768 | 38,597,376 | 31.0% |
| Position embedding | 1,024 × 768 | 786,432 | 0.6% |
| Self-attention, 12 blocks | 12 × 2,362,368 | 28,348,416 | 22.8% |
| Feed-forward networks, 12 blocks | 12 × 4,722,432 | 56,669,184 | 45.5% |
| Layer normalisation | 25 × 1,536 | 38,400 | under 0.1% |
| Output projection | Reuses the token embedding table | 0 | 0% |
| **Total** | | **124,439,808** | **100%** |

The feed-forward networks hold the largest share: nearly half of all parameters. The count for one of them follows from Section 3.2, where each neuron has one weight per input and one bias:

- First layer: 768 × 3,072 weights + 3,072 biases = 2,362,368
- Second layer: 3,072 × 768 weights + 768 biases = 2,360,064
- Total: 4,722,432

The output projection adds no parameters because GPT-2 uses the same table twice, an arrangement called **weight tying**: once to convert token IDs into vectors, and once to convert the final vectors into scores.

## 3.9 Why the transformer scaled

Before 2017, language models were commonly built from **recurrent neural networks (RNNs)**. An RNN reads a sequence one token at a time. At each step, it combines the current token with a **hidden state** that summarises everything read so far, and passes the updated state to the next step. The calculation for the eighth token cannot begin until the calculation for the seventh is complete.

A transformer has no such dependency between positions. Within a block, all token vectors are processed at the same time, as a single set of matrix multiplications.

**Table 3.4.** Steps that must be performed one after another.

| | 8 tokens | 1,024 tokens |
|---|---|---|
| One recurrent layer | 8 | 1,024 |
| One transformer block | 1 | 1 |
| GPT-2 Small, 12 blocks | 12 | 12 |

*Each block is counted as one step. The number of sequential steps in a transformer depends on the number of blocks, not on the length of the text.*

This difference had two consequences.

- **Training became much faster.** Graphics processing units (GPUs) perform many calculations simultaneously. A recurrent network leaves much of this capacity unused while it waits for earlier positions; a transformer can use it fully. The larger of the two translation models in the original paper was trained in 3.5 days on eight GPUs. Faster training made it practical to use far larger models and datasets, which led to today's LLMs.
- **Distant tokens became directly accessible.** In an RNN, information from the first token must pass through every intermediate step to reach the last. In a transformer, self-attention connects any token to any earlier token within a single block.

Parallel processing has a cost and a limit. The cost is that self-attention relates every token to every earlier token, so the amount of calculation in attention grows with the square of the sequence length. The limit is that parallelism applies to text that already exists, such as a training document or a prompt. When a model generates a reply, each new token depends on the previous one, so tokens are still produced one at a time, as described in Lesson 1.

<!-- 3D MODEL: <agenticed-llm-transformer-3d></agenticed-llm-transformer-3d> -->

**Figure 3.3.** GPT-2 Small as an interactive 3D model. The eight tokens of the prompt pass through the 12 blocks together. Opening a block shows its two layer normalisations, self-attention, the feed-forward network and the residual connections. Selecting a part shows what it receives, what it produces and how many parameters it has. Shapes and parameter counts are exact; the shades of the vectors and the heights of the output scores are illustrative.

## Summary

- A neural network layer computes a weighted sum of its inputs for each neuron, adds a bias, and applies an activation function. The activation function is what makes several layers more capable than one.
- A feed-forward network consists of two layers: one expands the vector, and the other projects it back to its original size.
- In a decoder-only transformer, data passes through the token embedding, positional information, a stack of transformer blocks, and the output projection to vocabulary scores.
- In each block, self-attention exchanges information between tokens and the feed-forward network processes each token separately. Layer normalisation keeps values in a stable range, and residual connections add each component's result to its input.
- Every block preserves the shape of the data. In GPT-2 Small, the prompt remains 8 vectors of 768 numbers through all 12 blocks.
- A transformer processes all positions of a text in parallel, whereas a recurrent network must process them in order. This made training on very large datasets practical.

## Key terms

- **Neural network:** a sequence of layers, each of which transforms an input vector into an output vector by means of learned parameters.
- **Neuron:** a unit that computes a weighted sum of its inputs, adds a bias and applies an activation function.
- **Weight:** a learned number that determines how strongly an input influences a neuron.
- **Bias:** a learned number added to a neuron's weighted sum.
- **Activation function:** a non-linear function applied to a neuron's weighted sum, such as ReLU or GELU.
- **Feed-forward network:** two layers applied to each token separately; the first expands the vector and the second projects it back.
- **Transformer:** the neural network architecture used by modern LLMs, composed of stacked blocks that each contain an attention layer and a feed-forward network.
- **Decoder-only transformer:** a transformer that consists only of the decoder part of the original design, in which each token can use only itself and the tokens before it.
- **Transformer block:** the repeated unit of a transformer, containing self-attention, a feed-forward network, layer normalisation and residual connections.
- **Position embedding:** a learned vector that represents a position in the sequence and is added to the token embedding.
- **Layer normalisation:** an operation that rescales a vector to a mean of 0 and a variance of 1, followed by a learned scale and shift.
- **Residual connection:** the addition of a component's input to its output.
- **Output projection:** the final step, which converts each vector into one score for every token in the vocabulary.
- **Recurrent neural network (RNN):** a neural network that processes a sequence one position at a time and carries a hidden state from each step to the next.

## Review questions

1. A neuron has weights (2, −1) and bias 1, and uses ReLU. What is its output for the input (1, 4)?
2. Why would a network of ten layers without activation functions be no more capable than a network of one layer?
3. Name the components of a decoder-only transformer in the order in which data passes through them.
4. Which component of a block allows the vector for ` grandma` to incorporate information from ` birthday`: self-attention or the feed-forward network? Explain your answer.
5. A block receives 20 vectors of 768 numbers. What is the shape of its output, and why does this matter?
6. A recurrent layer and a 12-block transformer each process a document of 1,000 tokens. How many steps must each perform one after another?

### Answers

1. The weighted sum is 2 × 1 + (−1) × 4 + 1 = −1. ReLU replaces negative numbers with 0, so the output is 0.
2. A weighted sum of weighted sums is itself a weighted sum. Without activation functions, the ten layers could be replaced by a single layer that gives the same result.
3. Token embedding, positional information, a stack of transformer blocks, and the output projection to vocabulary scores. A final layer normalisation precedes the output projection.
4. Self-attention. It exchanges information between tokens, and ` birthday` precedes ` grandma`, so its information is available. The feed-forward network processes each token separately.
5. The output is also 20 vectors of 768 numbers. Because the input and output have the same shape, the output of one block can serve as the input of the next, and residual connections can add the two together.
6. The recurrent layer must perform 1,000 steps, one for each token. The transformer performs 12, one for each block, because all positions are processed in parallel within a block.

## Companion notebook

The notebook `lesson-03.ipynb` implements the layer and the feed-forward network of Sections 3.2 and 3.3 in NumPy, demonstrates why activation functions are necessary, and then examines GPT-2 Small. It prints the model's architecture, reproduces Tables 3.2 and 3.3, computes one of GPT-2's own feed-forward networks by hand, confirms the residual connections, and compares position-by-position with parallel processing. It concludes with an exercise.

## Next lesson

Lesson 4 examines self-attention: how each token determines which of the preceding tokens are relevant to it, and how much weight each should receive.

## Sources

- Vaswani et al., [*Attention Is All You Need*](https://arxiv.org/abs/1706.03762) (2017): the transformer, its feed-forward networks, positional encodings and training times, and the comparison with recurrent layers.
- Radford et al., [*Language Models are Unsupervised Multitask Learners*](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) (OpenAI, 2019): GPT-2, including the position of its layer normalisation and its context size.
- Ba, Kiros and Hinton, [*Layer Normalization*](https://arxiv.org/abs/1607.06450) (2016): layer normalisation.
- He et al., [*Deep Residual Learning for Image Recognition*](https://arxiv.org/abs/1512.03385) (2015): residual connections.
- Hendrycks and Gimpel, [*Gaussian Error Linear Units (GELUs)*](https://arxiv.org/abs/1606.08415) (2016): the GELU activation function.
- Touvron et al., [*LLaMA: Open and Efficient Foundation Language Models*](https://arxiv.org/abs/2302.13971) (2023): pre-normalisation with RMSNorm, SwiGLU and rotary position embedding.
- [openai-community/gpt2 model card (Hugging Face)](https://huggingface.co/openai-community/gpt2): GPT-2 Small. Parameter counts and shapes are calculated from its published configuration and reproduced in `lesson-03.ipynb`.
