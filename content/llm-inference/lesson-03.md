## Lesson 3: The Prefill and Decode Phases

Lesson 2 showed that inference runs only the forward pass. A single request, however, runs that forward pass many times: once for the prompt, and then once for each further token of the response. These two uses of the same computation behave so differently that they have separate names, **prefill** and **decode**.

This lesson explains both phases and the data structure that connects them, the KV cache. It then reports how long each phase took for GPT-2 on a CPU, with the cache and without it. The companion notebook repeats the measurements.

**Reading time:** about 18 minutes

**Companion notebook:** [`labs/llm_inference_03_prefill_vs_decode.ipynb`](../../labs/llm_inference_03_prefill_vs_decode.ipynb)

### Learning objectives

After this lesson, you will be able to:

- Describe the prefill phase and the decode phase, and state what each one produces.
- Explain why prompt tokens can be processed in parallel and generated tokens cannot.
- Interpret the shape of a KV cache tensor, `(batch, num_heads, seq_len, head_dim)`.
- Define time to first token (TTFT) and time per output token (TPOT), and relate each to a phase.
- Count the token positions processed with and without a KV cache, and compare the count with a measured speedup.

### The model used in this lesson

| Property | Value |
| --- | --- |
| Model | `openai-community/gpt2` |
| Transformer layers | 12 |
| Attention heads per layer | 12 |
| Values per head (`head_dim`) | 64 |
| Prompt | `"Write a birthday wish for my friend"`, 7 tokens |
| Hardware | Google Colab CPU |

### 1. Two phases of one request

A request to a language model has a fixed structure. The model first processes the prompt, which is known in full before the computation starts. It then generates the response, which does not exist yet and must be produced one token at a time.

- The **prefill phase** is a single forward pass over all the prompt tokens. It produces the logits from which the first output token is chosen.
- The **decode phase** is a series of forward passes. Each one takes the most recently chosen token and produces the logits for the next.

| | Prefill phase | Decode phase |
| --- | --- | --- |
| Input to each pass | All prompt tokens | The newest token, when a KV cache is used |
| Number of passes | One | One for each output token after the first |
| Order of work | Positions processed in parallel | Passes run strictly in sequence |
| Grows with | Prompt length | Output length |
| The user experiences it as | The wait before the response starts | The speed at which the response appears |

### 2. The prefill phase

GPT-2 is a **Transformer**: a stack of identical layers, each containing an attention operation. **Attention** lets every position of the sequence gather information from other positions. In GPT-2, each position may use only itself and the positions before it. This restriction is called the **causal mask**.

All the prompt tokens are available at the start, so the model does not need to process them one after another. Within each layer, it computes every position at the same time as part of the same matrix operations. Hardware that performs many calculations in parallel, such as a GPU, handles this kind of work efficiently.

The prefill phase ends with logits for every prompt position. Only the logits at the last position are needed, because they score the token that follows the prompt. The phase also leaves behind a second result, the KV cache, which the decode phase depends on.

### 3. The decode phase

The decode phase is sequential by necessity. The second output token depends on the first, so its forward pass cannot start until the first token has been chosen. A response of *N* tokens therefore requires one prefill pass and *N* − 1 decode passes.

Each decode pass adds only one new token to the sequence. The prediction still depends on every earlier token, because attention gathers information from all of them. A direct implementation would pass the complete sequence through the model again at every step, as the hand-written loop in Lesson 1 did. Most of that work would repeat calculations that had already been made.

### 4. The KV cache

Inside an attention operation, each position is represented by three vectors. The **Query** vector states what a position is looking for. The **Key** vector states what a position offers for comparison with a Query. The **Value** vector holds the information that is passed on when the two match.

The new token compares its Query with the Keys of all earlier positions and combines their Values.

The Keys and Values of earlier positions never change. The weights are frozen, and the causal mask prevents earlier positions from using later tokens. The model can therefore store these vectors once and reuse them in every later pass. This store is the **KV cache**.

Each layer keeps one Key tensor and one Value tensor. Both have four dimensions, `(batch, num_heads, seq_len, head_dim)`:

| Dimension | Meaning | Layer 0 after prefill |
| --- | --- | --- |
| `batch` | Sequences processed together | 1 |
| `num_heads` | Attention heads, which compare positions independently | 12 |
| `seq_len` | Positions stored so far | 7 |
| `head_dim` | Values in each head's vector | 64 |

Only `seq_len` changes during decoding. It starts at the prompt length and grows by one with every decode pass. The cache therefore exchanges memory for computation: the longer the sequence, the more memory it holds. Module 7 examines how inference engines manage that memory.

### 5. Measuring the phases: TTFT and TPOT

Each phase has its own latency metric.

- **Time to first token (TTFT)** is the time from submitting a request to receiving the first output token. The prefill phase dominates it. In a deployed service, TTFT also includes time spent waiting in a queue and travelling over the network.
- **Time per output token (TPOT)** is the average time between consecutive tokens after the first. It measures the decode phase. Some tools call it inter-token latency.

Together they give the approximate time to receive a complete response of *N* tokens:

latency ≈ TTFT + TPOT × (*N* − 1)

The two metrics respond to different changes. A longer prompt increases TTFT. A longer response adds more decode passes, each of which takes about one TPOT. An application that processes long documents and returns short answers is limited mainly by TTFT, whereas one that writes long answers is limited mainly by TPOT.

### 6. Counting the work with and without a cache

The benefit of the cache can be estimated before anything is measured. One way is to count the token positions that pass through the model during a request. Let *P* be the prompt length and *N* the number of output tokens.

- **With the cache**, prefill processes *P* positions, and each of the *N* − 1 decode passes processes one. The total is *P* + (*N* − 1).
- **Without the cache**, each pass processes the whole sequence so far. The pass lengths are *P*, *P* + 1, and so on up to *P* + *N* − 1. The total is *N* × *P* + *N*(*N* − 1)/2.

The second total contains the square of *N*, so the repeated work grows quadratically with the output length. For the Lesson 1 example, with *P* = 7 and *N* = 15, the totals are 21 positions with the cache and 210 without it.

The race below counts token positions with these two formulas. Its pace replays the CPU timings reported in the worked example, which are measured separately from the counts.

*\[Interactive simulator goes here: `<agenticed-inf-prefill-decode>`\]*

### Worked example: timing GPT-2 on a CPU

The following values come from a single run of `openai-community/gpt2` on a CPU in Google Colab. They demonstrate the difference between the phases. They are not production benchmarks and do not describe GPU performance.

#### Step 1: Run the prefill phase

The seven prompt tokens pass through the model in one forward pass with `use_cache=True`. The pass took **473.9 ms**. In this local measurement, there is no queue and no network, so the prefill time serves as the TTFT.

#### Step 2: Inspect the KV cache

The model returns the cache in an output named `past_key_values`. It has 12 layers. The Key tensor of layer 0 has shape **`(1, 12, 7, 64)`**: one sequence, 12 heads, 7 stored positions and 64 values per head. The Value tensor has the same shape.

The class that holds the cache depends on the version of the `transformers` library. Newer versions return a `DynamicCache` object and can print a deprecation warning when code uses the older tuple format of `past_key_values`. The notebook reads the tensor through `kv.layers[0].keys.shape` and falls back to the older interfaces when that attribute is absent.

#### Step 3: Decode with the cache

Each decode pass receives one token and the cache. Decoding 15 tokens took **1649.2 ms**, an average of **109.9 ms per token**. This average is the TPOT of the run.

#### Step 4: Decode without the cache

The same 15 tokens were then decoded with `use_cache=False`. Each pass received the complete sequence and recomputed the Keys and Values of every position. Decoding took **5158.7 ms**, an average of **343.9 ms per token**.

#### Step 5: Compare the results

| Measurement (single CPU run) | With KV cache | Without KV cache |
| --- | --- | --- |
| Prefill, 7 tokens (TTFT) | 473.9 ms | Not measured separately |
| Decode, 15 tokens | 1649.2 ms | 5158.7 ms |
| Average per token (TPOT) | 109.9 ms | 343.9 ms |
| Decode speedup | 3.1× | 1× (reference) |

Decoding with the cache was about **3.1 times faster** (5158.7 / 1649.2 ≈ 3.13). The generated text does not depend on the cache. The cache changes how the result is computed, not what the result is.

### Interpreting the measurements

The measured speedup of 3.1× is smaller than the ratio suggested by counting token positions. The two numbers describe different quantities. Each forward pass has costs that do not depend on the number of tokens, such as starting the operations of all 12 layers and computing the logits. For short sequences these fixed costs are a large share of the total, and the cache does not remove them.

The gap between the two decoding methods widens as the sequence grows. Without the cache, every additional token makes all later passes longer. With the cache, each pass continues to process a single token, although its attention step reads a longer cache.

The prefill time also needs careful reading. A first forward pass can include one-time setup work, such as allocating memory, and this run did not measure that separately. Reliable benchmarks discard warm-up runs and report the distribution of many repetitions, a method covered in Module 10.

### Changing one input: prompt length or output length

The notebook allows one length to change while the other stays fixed.

- **A longer prompt** adds positions to the prefill pass, so TTFT rises. With the cache, the number of decode passes and the positions processed in each remain the same.
- **A longer output** adds decode passes. With the cache, each one adds a single position to the total. Without it, each additional pass is longer than the one before.

This difference explains why the two phases are optimized separately. Prefill performs a large amount of parallel work in one pass, whereas decode performs a small amount of work in each of many passes. Inference engines use this distinction when they schedule requests, and some systems run the two phases on different GPUs.

### Recap

- The **prefill phase** processes all prompt tokens in one parallel forward pass and produces the first output token. The **decode phase** produces the remaining tokens one pass at a time.
- The **KV cache** stores the Key and Value vectors of earlier positions so that each decode pass processes only the newest token. Its tensors have shape `(batch, num_heads, seq_len, head_dim)`; after prefill, layer 0 of GPT-2 holds `(1, 12, 7, 64)`.
- **TTFT** measures the wait for the first token and is dominated by prefill. **TPOT** measures the average time for each later token and describes decode.
- Without a cache, the number of processed positions grows quadratically with the output length. With a cache, it grows by one per token.
- In a single CPU run in Google Colab, the cache reduced decoding of 15 tokens from 5158.7 ms to 1649.2 ms, a speedup of about 3.1×.

### Key terms

| Term | Definition |
| --- | --- |
| Prefill phase | The single forward pass that processes all prompt tokens in parallel |
| Decode phase | The sequence of forward passes that generates output tokens one at a time |
| Transformer | A neural network built from a stack of layers that contain attention operations |
| Attention | The operation that lets each position gather information from other positions |
| Causal mask | The rule that a position may use only itself and earlier positions |
| Attention head | One of several attention computations that run side by side in a layer; GPT-2 has 12 per layer |
| Query, Key and Value | The three vectors that represent each position inside an attention operation |
| KV cache | The stored Key and Value tensors of earlier positions, reused in every decode pass |
| `past_key_values` | The name of the KV cache in the Hugging Face transformers library |
| `DynamicCache` | The transformers class that holds a KV cache and extends it as the sequence grows |
| `seq_len` | The number of positions stored in the cache |
| `head_dim` | The number of values in each head's Key or Value vector; 64 for GPT-2 |
| Time to first token (TTFT) | The time from submitting a request to receiving the first output token |
| Time per output token (TPOT) | The average time between consecutive output tokens after the first |

## Sources

- Vaswani et al., [*Attention Is All You Need*](https://arxiv.org/abs/1706.03762) (2017): the Transformer, multi-head attention, and Queries, Keys and Values.
- [How caching works (Hugging Face Transformers documentation)](https://huggingface.co/docs/transformers/cache_explanation): the shape of the cache and the `DynamicCache` class.
- [Cache strategies (Hugging Face Transformers documentation)](https://huggingface.co/docs/transformers/kv_cache): using a KV cache during generation.
- [Metrics (NVIDIA NIM benchmarking documentation)](https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html): definitions of TTFT and of inter-token latency, also called TPOT.
- Zhong et al., [*DistServe: Disaggregating Prefill and Decoding for Goodput-optimized Large Language Model Serving*](https://arxiv.org/abs/2401.09670) (2024): prefill and decoding as separate phases, run on different GPUs.
- Worked-example values: `openai-community/gpt2`, single CPU run in Google Colab, reproduced in `labs/llm_inference_03_prefill_vs_decode.ipynb`.
