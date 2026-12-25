## Lesson 5: GPU Memory Requirements

A model that does not fit in the memory of a GPU cannot run on it, regardless of how fast that GPU is. Memory is therefore the first quantity to calculate when planning a deployment. The calculation needs only multiplication and a few published properties of the model.

This lesson derives the memory formulas for weights and for the KV cache. It applies them first to GPT-2, where every value can be checked on a laptop, and then to a model with 8 billion parameters. The companion notebook compares the formulas with the size of the actual tensors.

**Reading time:** about 18 minutes

**Companion notebook:** [`labs/llm_inference_05_gpu_memory.ipynb`](../../labs/llm_inference_05_gpu_memory.ipynb)

### Learning objectives

After this lesson, you will be able to:

- Name the three groups of data that occupy GPU memory during inference.
- Calculate the size of a model's weights from its parameter count and precision.
- Calculate the size of a KV cache from the model configuration, batch size and context length.
- Estimate the largest batch size that fits on a given GPU.
- Predict which component dominates memory for short and for long contexts.

### The models used in this lesson

| Property | GPT-2 | Llama 3.1 8B |
| --- | --- | --- |
| Identifier | `openai-community/gpt2` | `meta-llama/Llama-3.1-8B` |
| Parameters | 124,439,808 | 8,030,261,248 |
| Layers | 12 | 32 |
| Key and Value heads per layer | 12 | 8 |
| Values per head (`head_dim`) | 64 | 128 |
| Maximum context length | 1,024 tokens | 131,072 tokens |

The GPT-2 values were verified in earlier lessons. The Llama 3.1 8B values come from its published configuration, and this lesson uses them only for arithmetic. Throughout the lesson, 1 MB is 10<sup>6</sup> bytes and 1 GB is 10<sup>9</sup> bytes.

### 1. What occupies GPU memory

Lesson 2 showed that inference omits gradients and optimizer state. Three groups of data remain:

- **Weights** are loaded once, when the server starts. Their size does not depend on the requests.
- **The KV cache** stores Keys and Values for every position of every active sequence. It grows with the number of requests and with their length.
- **Activations and overhead** include the temporary outputs of each layer, the memory reserved by the GPU software, and space lost to allocation. Their size depends on the inference engine.

The first two can be calculated exactly. The third is usually estimated as a margin. An error in either of the first two estimates has serious consequences, because a program that requests more memory than is available stops with an **out-of-memory (OOM) error**.

### 2. The memory of the weights

The size of the weights is the product of two numbers:

> weight memory = number of parameters × bytes per parameter

The bytes per parameter depend on the **precision**, which is the number format used to store each value. **FP32** uses 32 bits, or 4 bytes. **FP16** uses 2 bytes, **INT8** uses 1 byte and **INT4** uses half a byte. Module 6 explains how a model is converted to the smaller formats and what it loses.

| Model | FP32 | FP16 | INT8 | INT4 |
| --- | --- | --- | --- | --- |
| GPT-2 | 497.8 MB | 248.9 MB | 124.4 MB | 62.2 MB |
| Llama 3.1 8B | 32.12 GB | 16.06 GB | 8.03 GB | 4.02 GB |

These are lower limits. Quantized formats also store small amounts of additional data, such as scale factors. FP16 is a common choice for serving, which gives a useful rule: a model needs about 2 GB for every billion parameters.

### 3. The memory of the KV cache

Lesson 3 showed that each layer stores one Key tensor and one Value tensor of shape `(batch, num_heads, seq_len, head_dim)`. Multiplying these dimensions gives the number of stored values:

> KV cache memory = 2 × layers × KV heads × head_dim × seq_len × batch × bytes per value

The factor of 2 accounts for the Key and the Value. The first four factors are fixed by the model, so it is convenient to combine them with the bytes per value into a single number, the **KV cache per token**.

For GPT-2 in FP32, this is 2 × 12 × 12 × 64 × 4 = **73,728 bytes**. For Llama 3.1 8B in FP16, it is 2 × 32 × 8 × 128 × 2 = **131,072 bytes**. Every token of every active request occupies this amount until the request ends.

The formula refers to KV heads rather than attention heads because the two numbers can differ. Llama 3.1 8B has 32 Query heads but only 8 Key and Value heads, and each KV head is shared by four Query heads. This design is called **grouped-query attention**, and it reduces the KV cache of this model to a quarter of its original size.

### 4. Activations and overhead

Activations are small during decoding, because each pass processes one position per sequence. During prefill they are larger. The logits are a clear example: scoring all seven positions of the example prompt with GPT-2 produces 7 × 50,257 values, or 1.4 MB in FP32. For a prompt of 8,192 tokens and a vocabulary of 128,256, the same tensor would occupy 4.2 GB.

Inference engines avoid this by computing logits only for the last position. This is possible because only the last position is needed to choose the next token. The remaining overhead includes the GPU driver's own memory, compiled programs and buffers for matrix operations.

The size of this group varies between engines, so this lesson uses a margin of 10% of the weights and KV cache. The margin is an illustrative planning value, not a measurement. A real deployment should measure the memory in use under load.

### 5. Fitting a model on a GPU

A configuration fits when the three groups together stay within the capacity of the GPU:

> 1.1 × (weights + KV cache) ≤ GPU memory

The weights are fixed, so the KV cache is what limits the number of requests. Rearranging the formula gives the largest batch size:

> batch ≤ (GPU memory / 1.1 − weights) / (KV cache per token × context length)

This expression explains a common surprise. A model can load successfully, answer one short request, and then fail when several users send long prompts. Loading tests only the weights. The KV cache appears later, as the requests arrive.

### Worked example: from GPT-2 to an 8-billion-parameter model

The tower below stacks the three groups inside the memory limit of a GPU. The weights and KV cache use the exact formulas from sections 2 and 3. The top slab is the illustrative margin of 10%.

*\[Interactive tower goes here: `<agenticed-inf-vram-tower>`\]*

#### Step 1: Calculate the weights of GPT-2

GPT-2 has 124,439,808 parameters. In FP32 the weights occupy 124,439,808 × 4 = 497,759,232 bytes, or **497.8 MB**.

#### Step 2: Calculate its KV cache

Each token adds 73,728 bytes. After prefill, the seven tokens of the example prompt occupy 7 × 73,728 = 516,096 bytes, or **0.52 MB**. At the maximum context length of 1,024 tokens, one sequence occupies 75,497,472 bytes, or **75.5 MB**. This is about 15% of the size of the weights.

#### Step 3: Repeat the calculation for Llama 3.1 8B

In FP16, the weights occupy 8,030,261,248 × 2 = 16,060,522,496 bytes, or **16.06 GB**. A sequence of 8,192 tokens adds 8,192 × 131,072 bytes = **1.07 GB** of KV cache.

#### Step 4: Find the largest batch on a 24 GB GPU

| Batch size | Weights | KV cache at 8,192 tokens | With 10% margin | Fits in 24 GB |
| --- | --- | --- | --- | --- |
| 1 | 16.06 GB | 1.07 GB | 18.85 GB | Yes |
| 4 | 16.06 GB | 4.29 GB | 22.39 GB | Yes |
| 5 | 16.06 GB | 5.37 GB | 23.57 GB | Yes |
| 6 | 16.06 GB | 6.44 GB | 24.75 GB | No |

The GPU can hold the KV cache of five such sequences. A sixth causes an out-of-memory error, although the weights have not changed.

### Changing one input: the context length

The next calculation keeps Llama 3.1 8B in FP16 with a batch size of 1 and changes only the context length.

| Context length | KV cache | Compared with the weights |
| --- | --- | --- |
| 1,024 tokens | 0.13 GB | 0.8% |
| 8,192 tokens | 1.07 GB | 6.7% |
| 32,768 tokens | 4.29 GB | 26.7% |
| 131,072 tokens | 17.18 GB | 107.0% |

At the maximum context length, the KV cache of a single sequence is larger than the model. For short contexts the weights dominate, and a smaller precision is the most effective way to save memory. For long contexts or large batches the KV cache dominates, and reducing the weights helps much less.

Doubling the batch size has the same effect on the KV cache as doubling the context length, because both appear as factors in the same product. Ten requests of 1,000 tokens need as much cache as one request of 10,000 tokens.

### Consequences for deployment

- **Choose the GPU from the full calculation.** The parameter count alone gives the memory needed to load the model, not to serve users.
- **Limit the context length.** Most servers accept a maximum number of tokens per request. This limit protects the memory budget.
- **Reserve a margin.** A configuration that fits with only a few megabytes to spare will fail when the pattern of requests changes.
- **Compare capacities carefully.** Manufacturers and tools differ in whether 1 GB means 10<sup>9</sup> or 2<sup>30</sup> bytes, a difference of about 7%.

The precision of the weights is the largest single factor in these calculations. Module 6 explains how quantization reduces it.

### Recap

- GPU memory holds **weights**, the **KV cache**, and activations with other overhead.
- Weight memory is the number of parameters multiplied by the bytes per parameter. GPT-2 occupies 497.8 MB in **FP32**, and Llama 3.1 8B occupies 16.06 GB in **FP16**.
- KV cache memory is 2 × layers × KV heads × `head_dim` × `seq_len` × batch × bytes per value. It is 73,728 bytes per token for GPT-2 in FP32.
- After the weights are loaded, the KV cache determines how many requests fit. On a 24 GB GPU, five sequences of 8,192 tokens fit with Llama 3.1 8B.
- Batch size and context length have the same effect on the KV cache.

### Key terms

| Term | Definition |
| --- | --- |
| GPU memory (VRAM) | The memory attached to a GPU, which must hold all data used in the computation |
| Precision | The number format used to store each value, and therefore the bytes per value |
| FP32 | A 32-bit floating-point format; 4 bytes per value |
| FP16 | A 16-bit floating-point format; 2 bytes per value |
| INT8 | An 8-bit integer format; 1 byte per value |
| INT4 | A 4-bit integer format; half a byte per value |
| KV cache per token | The bytes that one token of one sequence adds to the KV cache |
| Context length | The number of tokens in a sequence, including the prompt and the generated tokens |
| Batch size | The number of sequences processed together |
| Grouped-query attention | A design in which several Query heads share one Key and Value head, which reduces the KV cache |
| Out-of-memory (OOM) error | The failure that occurs when a program requests more memory than is available |

## Sources

- [openai-community/gpt2 model card (Hugging Face)](https://huggingface.co/openai-community/gpt2): the model used for the verified values.
- [meta-llama/Llama-3.1-8B model card (Hugging Face)](https://huggingface.co/meta-llama/Llama-3.1-8B): context length and grouped-query attention.
- Grattafiori et al., [*The Llama 3 Herd of Models*](https://arxiv.org/abs/2407.21783) (2024): layers, dimensions, heads and vocabulary size.
- Ainslie et al., [*GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints*](https://arxiv.org/abs/2305.13245) (2023): grouped-query attention.
- [Optimizing LLMs for speed and memory (Hugging Face Transformers documentation)](https://huggingface.co/docs/transformers/llm_tutorial_optimization): memory of weights and KV cache in practice.
- Worked-example values: calculated from the published configurations; the GPT-2 values are checked against the actual tensors in `labs/llm_inference_05_gpu_memory.ipynb`.
