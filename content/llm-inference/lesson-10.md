## Lesson 10: Benchmarking and Optimizing Inference

An inference engine offers many settings, and each one can improve one property while making another worse. A decision therefore requires measurements that can be repeated and compared. It also requires an explanation of the result, because an optimization helps only when it addresses the actual limit.

This lesson covers both parts. The first half describes how to measure latency and throughput correctly. The second half uses the **roofline model** to determine whether memory or computation limits a workload, and connects each limit to the optimizations from earlier modules. The companion notebook measures GPT-2 on the notebook's own CPU.

**Reading time:** about 23 minutes

**Companion notebook:** [`labs/llm_inference_10_benchmarking.ipynb`](../../labs/llm_inference_10_benchmarking.ipynb)

### Learning objectives

After this lesson, you will be able to:

- Define the main latency and throughput metrics and choose suitable ones for an application.
- Design a benchmark with warm-up, repeated runs and realistic load.
- Interpret percentiles and explain why the average can be misleading.
- Calculate the arithmetic intensity of a workload and locate it on a roofline.
- Select an optimization that addresses the measured limit, including speculative decoding.

### The model used in this lesson

| Property | Value |
| --- | --- |
| Model for the calculations | `meta-llama/Llama-3.1-8B` |
| Parameters | 8,030,261,248 |
| KV cache per token in FP16 | 131,072 bytes |
| GPU for the calculations | NVIDIA A100 with 80 GB (SXM) |
| Published peak computation in FP16 | 312 × 10<sup>12</sup> operations per second |
| Published peak memory bandwidth | 2,039 GB per second |
| Model in the notebook | `openai-community/gpt2` |

The GPU values are the peak values published by the manufacturer. All times calculated from them are **theoretical lower limits, not measurements**. A real system is slower.

### 1. What to measure

Module 3 introduced two latency metrics. **Time to first token (TTFT)** covers the queue and prefill, and **inter-token latency (ITL)** describes the pace of decoding. Two further metrics complete the description:

- **End-to-end latency** is the time from the request to the last token. It is approximately TTFT + (output tokens − 1) × ITL.
- **Throughput** is the total number of tokens, or requests, that the server completes per second.

Throughput alone can hide poor service. A server can process many tokens while individual users wait too long. **Goodput** counts only the requests that meet their latency targets, so it describes useful capacity.

| Application | Most relevant metric |
| --- | --- |
| Interactive chat | TTFT and ITL |
| Code completion | End-to-end latency for short outputs |
| Overnight document processing | Throughput and cost |

### 2. How to measure

- **Exclude the warm-up.** The first requests include one-time work such as memory allocation and compilation. They are run and discarded.
- **Use realistic lengths.** Prompt and output lengths determine the balance of prefill and decode. They should follow the distribution of the real application.
- **Repeat the test.** A single run cannot show the variation between runs.
- **Record the configuration.** Model, precision, engine version, hardware and load must be reported with the result.
- **Increase the load step by step.** A server that is fast for one user may be slow for fifty.

The load can be generated in two ways. A **closed-loop** test keeps a fixed number of users, and each one sends the next request after receiving an answer. An **open-loop** test sends requests at a fixed rate, regardless of how quickly the server answers. The open-loop method shows how queues grow when the server is overloaded, which a closed-loop test can hide.

### 3. Percentiles instead of averages

Latency measurements usually contain a few very slow requests. A **percentile** describes the distribution better than an average: the 90th percentile, written **p90**, is the value that 90% of the measurements do not exceed. The median is the **p50**.

Consider ten illustrative TTFT values in milliseconds: 182, 190, 195, 198, 201, 204, 210, 223, 260 and 740. The average is 260.3 ms, although nine of the ten requests were as fast or faster. The p50 is 201 ms, the p90 is 260 ms and the p99 is 740 ms. The average describes neither the typical request nor the slowest one.

Service targets are therefore usually defined for the p95 or p99. A reliable p99 needs many measurements, because only one request in a hundred lies above it.

### 4. Load, latency and concurrency

Three quantities of a stable system are connected by **Little's law**:

> average number of active requests = arrival rate × average time in the system

A server that receives 5 requests per second, each of which takes 4 seconds, has on average 20 active requests. With 8,192 cached tokens per request, Llama 3.1 8B then needs 20 × 1.07 = 21.5 GB of KV cache. The law connects the load with the memory calculation from Module 5.

### 5. The roofline model

Every pass performs two kinds of work: moving bytes from GPU memory and calculating with them. The slower of the two determines the time. The **arithmetic intensity** describes the balance between them:

> arithmetic intensity *I* = floating-point operations / bytes read from memory

The highest rate that a processor can reach is the smaller of two limits:

> attainable rate = min(peak computation, *I* × memory bandwidth)

Drawn as a graph, these limits form a sloped line that ends in a horizontal line, like the outline of a roof. The two lines meet at the **ridge point**, which is peak computation / memory bandwidth. For the A100 it is 312 × 10<sup>12</sup> / 2,039 × 10<sup>9</sup> = **153 operations per byte**.

- To the left of the ridge point, a workload is **memory-bound**. Faster arithmetic does not help, because the processor waits for data.
- To the right, it is **compute-bound**. Faster memory does not help, because the data already arrives quickly enough.

### 6. Where LLM inference lies

The calculation uses two approximations. Each parameter needs about two operations per token, one multiplication and one addition. Each pass reads all weights once and the KV cache of every active sequence once.

For one decode pass with batch size *B*, the intensity is therefore 2 × parameters × *B* / (weight bytes + *B* × KV cache bytes). A batch reads the weights only once, so the intensity rises with the batch size. During prefill, one pass processes the entire prompt, and the intensity is high even for a single request.

This explains the difference between the two phases that Module 3 introduced. **Decoding with a small batch is memory-bound, and prefill of a long prompt is compute-bound.**

### 7. From the limit to the optimization

| Limit | Optimizations that address it | Module |
| --- | --- | --- |
| Memory bandwidth during decoding | Larger batches; fewer bytes per weight | 8, 6 |
| Computation during prefill | Prefix caching; shorter prompts | 9 |
| Memory capacity | Quantization; block-based KV cache; more GPUs | 6, 7, 9 |
| Waiting in the queue | More replicas; limits on admission | 11 |
| One token per decode pass | Speculative decoding | This module |

**Speculative decoding** addresses the last row. A small **draft model** proposes several tokens, and the large **target model** checks all of them in one pass. Accepted tokens are kept, and the first rejected one is replaced by a token from the target model. The method of acceptance preserves the output distribution of the target model.

The benefit depends on the **acceptance rate** *α*, the probability that a proposed token is accepted. With *k* proposed tokens and a constant rate, the expected number of tokens per target pass is:

> expected tokens = (1 − *α*<sup>*k*+1</sup>) / (1 − *α*)

| Acceptance rate *α*, with *k* = 4 | 0.5 | 0.7 | 0.8 | 0.9 |
| --- | --- | --- | --- | --- |
| Expected tokens per target pass | 1.94 | 2.77 | 3.36 | 4.10 |

The speed-up is smaller than these values, because the draft model also needs time. Speculative decoding helps most when the GPU is memory-bound, that is, with small batches. With large batches, the additional checking competes with other requests for computation.

### Worked example: Llama 3.1 8B on a roofline

The canvas below places a workload on the roofline. The position is calculated from the formulas of sections 5 and 6 and moves when the batch size, precision or phase changes.

*\[Interactive canvas goes here: `<agenticed-inf-roofline>`\]*

#### Step 1: Calculate one decode pass

The batch size is 1, the precision is FP16 and the sequence has 1,024 cached tokens. The pass performs 2 × 8.03 × 10<sup>9</sup> = 16.06 × 10<sup>9</sup> operations. It reads 16.06 GB of weights and 0.13 GB of KV cache, together 16.19 GB.

#### Step 2: Find the intensity and the limit

The intensity is 16.06 / 16.19 = **0.99 operations per byte**. This is far below the ridge point of 153, so the pass is memory-bound.

#### Step 3: Calculate the best possible time

Reading 16.19 GB at 2,039 GB per second takes at least **7.94 ms**. A single user can therefore receive at most 1 / 0.00794 = **126 tokens per second**. The calculations alone would need only 0.05 ms, so the arithmetic units are idle for more than 99% of the time.

#### Step 4: Increase the batch size

| Batch size | Operations per byte | Lower limit per pass | Upper limit for all users | Limit |
| --- | --- | --- | --- | --- |
| 1 | 0.99 | 7.94 ms | 126 tokens/s | Memory |
| 8 | 7.50 | 8.40 ms | 952 tokens/s | Memory |
| 64 | 41.70 | 12.09 ms | 5,294 tokens/s | Memory |
| 256 | 81.54 | 24.73 ms | 10,353 tokens/s | Memory |

A batch of 8 increases the throughput limit almost eightfold and the time per pass by only 6%. For larger batches, the KV cache dominates the bytes read, and the gain becomes smaller. With this context length, the intensity approaches 119.7 and never reaches the ridge point.

### Changing one input: the prompt length in prefill

The next calculation keeps the model, precision and GPU, and examines prefill for a single request. One pass processes all prompt tokens and reads the weights once.

| Prompt tokens | Operations per byte | Lower limit | Limit |
| --- | --- | --- | --- |
| 1 | 1.0 | 7.88 ms | Memory |
| 64 | 64 | 7.88 ms | Memory |
| 1,024 | 1,024 | 52.71 ms | Computation |

Up to 153 tokens, the lower limit stays the same, because reading the weights takes longer than the calculation. Beyond that point it increases in proportion to the prompt length. The same model on the same GPU therefore changes from memory-bound to compute-bound.

### Consequences for deployment

- **Find the limit first.** An optimization for the wrong limit adds complexity without a benefit.
- **Compare measurements with the theoretical limit.** A large difference indicates overhead in software, scheduling or data transfer.
- **Change one setting at a time.** Several simultaneous changes make the result impossible to explain.
- **Test quality again after each optimization.** Quantization changes the output, and errors in configuration can change it as well.

A benchmark describes one server under controlled conditions. Module 11 places that server in a production system with changing demand and possible failures.

### Recap

- **TTFT**, **ITL**, end-to-end latency and **throughput** describe different properties. **Goodput** counts only requests that meet their targets.
- A valid benchmark excludes warm-up, repeats the test, uses realistic lengths and reports **percentiles**.
- The **roofline model** compares **arithmetic intensity** with the ridge point of the GPU, which is 153 operations per byte for the A100.
- Decoding with a small batch is **memory-bound**: at most 126 tokens per second for Llama 3.1 8B in FP16. Long prefill is **compute-bound**.
- **Speculative decoding** produces several tokens per target pass when the draft model is often correct.

### Key terms

| Term | Definition |
| --- | --- |
| End-to-end latency | The time from the arrival of a request to its last token |
| Goodput | The rate of completed requests that meet their latency targets |
| Closed-loop test | A load test with a fixed number of users who wait for each answer |
| Open-loop test | A load test that sends requests at a fixed rate |
| Percentile (p50, p90, p99) | The value that the given share of measurements does not exceed |
| Little's law | Active requests equal arrival rate multiplied by average time in the system |
| Memory bandwidth | The number of bytes that the processor can read from memory per second |
| Roofline model | A model that limits performance by computation or by memory bandwidth |
| Arithmetic intensity | The number of operations per byte read from memory |
| Ridge point | The intensity at which the memory limit and the computation limit are equal |
| Memory-bound | Limited by the speed at which data arrives from memory |
| Compute-bound | Limited by the speed of the calculations |
| Speculative decoding | Checking several tokens from a draft model in one pass of the target model |
| Acceptance rate | The probability that the target model accepts a proposed token |

## Sources

- Williams et al., [*Roofline: An Insightful Visual Performance Model for Floating-Point Programs and Multicore Architectures*](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2008/EECS-2008-134.html) (2008): the roofline model.
- Yuan et al., [*LLM Inference Unveiled: Survey and Roofline Model Insights*](https://arxiv.org/abs/2402.16363) (2024): the roofline model applied to prefill and decode.
- [NVIDIA A100 Tensor Core GPU (NVIDIA)](https://www.nvidia.com/en-us/data-center/a100/): published peak computation and memory bandwidth.
- Leviathan et al., [*Fast Inference from Transformers via Speculative Decoding*](https://arxiv.org/abs/2211.17192) (2022): the method and the formula for expected tokens.
- [LLM inference benchmarking metrics (NVIDIA NIM documentation)](https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html): definitions of TTFT, ITL and throughput.
- [meta-llama/Llama-3.1-8B model card (Hugging Face)](https://huggingface.co/meta-llama/Llama-3.1-8B): the model used in the calculations.
- Worked-example values: calculated from published configurations and peak values, and reproduced in `labs/llm_inference_10_benchmarking.ipynb`.
