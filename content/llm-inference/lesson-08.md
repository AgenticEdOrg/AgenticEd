## Lesson 8: Static and Continuous Batching

A GPU that serves one request at a time leaves most of its computing capacity unused during decoding. Each decode pass calculates a single position but still reads all the weights from memory. Processing several requests in the same pass spreads that cost over all of them, which is the purpose of **batching**.

Batching raises a new question, because requests differ in length and arrive at different times. This lesson compares two answers. Static batching keeps the same group of requests until the longest one ends, and continuous batching changes the group after every pass. The companion notebook calculates both schedules and runs a real batch with GPT-2.

**Reading time:** about 19 minutes

**Companion notebook:** [`labs/llm_inference_08_batching.ipynb`](../../labs/llm_inference_08_batching.ipynb)

### Learning objectives

After this lesson, you will be able to:

- Explain why batching increases throughput during decoding.
- Prepare a batch of prompts with different lengths by using padding and an attention mask.
- Draw the schedule of a static batch and identify its idle slots.
- Calculate utilization, throughput and completion times for static and continuous batching.
- Describe how prefill and decode compete for the same GPU.

### The model used in this lesson

| Property | Value |
| --- | --- |
| Model | `openai-community/gpt2` |
| KV cache per layer | Keys and Values of shape `(batch, 12, seq_len, 64)` |
| Batch slots in the worked example | 4 |
| Requests in the worked example | 8 |

### 1. Why batching increases throughput

A decode pass contains two kinds of work: reading the weights from GPU memory and calculating with them. For a single request the calculation is small, so the pass spends most of its time waiting for memory. Module 10 calculates this effect for a specific GPU.

With a batch, the weights are read once and used for every sequence. The time per pass therefore increases slowly at first, while the number of tokens per pass increases in proportion to the batch size. **Throughput** is the number of tokens generated for all users per second, and it rises.

The benefit has limits. Every additional sequence needs its own KV cache, so the batch size is bounded by memory. Very large batches also make each pass slower, which increases the inter-token latency of every user.

### 2. Padding prompts of different lengths

A batch is processed as one tensor, so all its rows must have the same length. **Padding** adds a special token to the shorter prompts until they match the longest. The **attention mask** contains 1 for real tokens and 0 for padding, and the model ignores every position marked 0.

| Prompt | Tokens after left padding | Attention mask |
| --- | --- | --- |
| *Hello* | `[PAD] [PAD] [PAD] Hello` | `0 0 0 1` |
| *The capital of France* | `The capital of France` | `1 1 1 1` |

For generation, the padding must be on the left. The model predicts the next token from the last position in each row, and this position must hold a real token. With padding on the right, the shorter prompt would continue from a padding token.

Padding uses memory and computation without producing output. Many inference engines avoid it by storing the sequences of a batch one after another and recording where each begins.

### 3. Static batching

In **static batching**, the server collects a fixed number of requests, processes them together and returns the results when all have finished. The method is simple, and it suits offline jobs in which all inputs are known in advance.

Its weakness is the difference in output length. A request that ends after 2 tokens keeps its slot until the longest request in the batch ends. During this time the slot is idle, and new requests must wait although the GPU has capacity.

### 4. Continuous batching

**Continuous batching** makes the decision after every decode pass instead of once per batch. When a sequence ends, the scheduler returns its result, releases its KV cache and gives the slot to the next waiting request. This approach is also called **iteration-level scheduling**, because one decode pass is one iteration.

The method was introduced by the Orca system, and it is now standard in inference engines. It depends on flexible memory management: a request that joins at any moment needs space for its KV cache at that moment. The block-based allocation from Module 7 provides it.

### 5. Prefill inside a running batch

A request that joins the batch must first pass through prefill. A long prompt contains much more work than one decode pass. If the engine processes it in one piece, all other users wait, and their inter-token latency shows a sudden pause.

**Chunked prefill** divides the prompt into pieces and processes one piece together with each decode pass. The active requests continue to receive tokens. The cost is a slightly longer time to first token for the new request, because its prefill is spread over several passes.

### Worked example: eight requests and four slots

The scheduler below processes the same eight requests with either method. Each row is a GPU slot and each column is one decode pass, called a step in this example.

*\[Interactive scheduler goes here: `<agenticed-inf-slot-scheduler>`\]*

To keep the arithmetic clear, all requests are waiting at the start, every active request generates one token per step, and prefill is not counted. The output lengths are illustrative:

| Request | A | B | C | D | E | F | G | H |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Output tokens | 2 | 8 | 3 | 5 | 4 | 2 | 6 | 3 |

#### Step 1: Schedule the static batches

The first batch contains A, B, C and D and ends when B is complete, after 8 steps. The second contains E, F, G and H and lasts 6 steps. The total is 8 + 6 = **14 steps**.

#### Step 2: Calculate the static utilization

**Slot utilization** is the share of slot-steps that produce a token. The schedule contains 14 × 4 = 56 slot-steps and generates 33 tokens, so utilization is 33 / 56 = **58.9%**. The remaining 23 slot-steps are idle.

#### Step 3: Schedule the same requests continuously

Request A ends after step 2, and E takes its slot at step 3. C ends after step 3, so F starts at step 4. When D and F end after step 5, G and H start at step 6. The last request ends after **11 steps**.

#### Step 4: Compare the results

| Measure | Static | Continuous |
| --- | --- | --- |
| Total steps | 14 | 11 |
| Slot utilization | 58.9% | 75.0% |
| Tokens per step | 2.36 | 3.00 |
| Average completion step | 11.0 | 6.0 |

In the static schedule, results are returned when the batch ends, so all four requests of the first batch complete at step 8. The continuous schedule returns each result as soon as it is ready. The same work finishes in 21% fewer steps, and the average request completes 45% earlier.

### Changing one input: equal output lengths

Suppose that all eight requests generate 4 tokens. The two methods then produce the same schedule: two groups of four requests, 8 steps and 100% utilization.

| Output lengths | Static steps | Continuous steps |
| --- | --- | --- |
| 2, 8, 3, 5, 4, 2, 6, 3 | 14 | 11 |
| 4, 4, 4, 4, 4, 4, 4, 4 | 8 | 8 |

Continuous batching gains nothing here, because no slot becomes free before the others. Its advantage comes from variation in the output lengths and arrival times. Real conversations vary widely, so the advantage in production is usually considerable.

### Consequences for deployment

- **Use continuous batching for interactive services.** Users arrive at different times and receive answers of different lengths.
- **Static batching remains suitable for offline work** with similar output lengths, where individual completion times do not matter.
- **Set the maximum batch size deliberately.** A larger value raises throughput and memory use, and it also raises the inter-token latency.
- **Check the effect of long prompts.** If active users see pauses when long prompts arrive, chunked prefill or a lower limit on prefill tokens per pass can help.

Batching, block-based memory and scheduling must work together. Module 9 examines the inference engines that combine them.

### Recap

- **Batching** uses each reading of the weights for several sequences and therefore increases throughput.
- Prompts of different lengths need **left padding** and an **attention mask**.
- **Static batching** keeps slots idle until the longest request in the batch ends.
- **Continuous batching** refills a slot after any decode pass. In the worked example, it reduces the schedule from 14 steps to 11 and raises utilization from 58.9% to 75.0%.
- **Chunked prefill** prevents long prompts from interrupting the active requests.

### Key terms

| Term | Definition |
| --- | --- |
| Batching | Processing several sequences in the same forward pass |
| Throughput | The number of tokens generated for all users per unit of time |
| Slot | A place in the batch that holds one active sequence |
| Padding | Special tokens added so that all rows of a batch have the same length |
| Attention mask | A tensor that marks real tokens with 1 and padding with 0 |
| Static batching | A method in which a batch stays together until its longest request ends |
| Continuous batching | A method in which requests join and leave the batch after any decode pass |
| Iteration-level scheduling | Making scheduling decisions after every decode pass |
| Slot utilization | The share of slot-steps that produce a token |
| Chunked prefill | Dividing the prefill of a long prompt over several passes |

## Sources

- Yu et al., [*Orca: A Distributed Serving System for Transformer-Based Generative Models*](https://www.usenix.org/conference/osdi22/presentation/yu) (2022): iteration-level scheduling.
- Agrawal et al., [*Taming Throughput-Latency Tradeoff in LLM Inference with Sarathi-Serve*](https://arxiv.org/abs/2403.02310) (2024): chunked prefill and its effect on active requests.
- Kwon et al., [*Efficient Memory Management for Large Language Model Serving with PagedAttention*](https://arxiv.org/abs/2309.06180) (2023): memory management for changing batches.
- [Continuous batching from first principles (Hugging Face)](https://huggingface.co/blog/continuous_batching): padding, attention masks and dynamic scheduling.
- Worked-example values: calculated by hand for illustrative output lengths and reproduced in `labs/llm_inference_08_batching.ipynb`.
