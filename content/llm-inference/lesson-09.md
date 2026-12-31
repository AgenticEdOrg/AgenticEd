## Lesson 9: Inference Engines: vLLM and SGLang

The previous modules described separate methods: prefill and decode, sampling, quantization, block-based KV caches and continuous batching. An **inference engine** is the software that combines them. It loads a model, accepts requests, schedules them on the GPU and returns the generated tokens.

This lesson examines the parts of an engine and two widely used open-source examples, **vLLM** and **SGLang**. It then studies one method in detail: reusing the KV cache of a shared prefix between requests. The companion notebook reproduces this method with GPT-2 and counts the tokens that no longer need to be computed.

**Reading time:** about 21 minutes

**Companion notebook:** [`labs/llm_inference_09_engines_prefix_caching.ipynb`](../../labs/llm_inference_09_engines_prefix_caching.ipynb)

### Learning objectives

After this lesson, you will be able to:

- Name the main components of an inference engine and describe what each one does.
- Compare vLLM and SGLang by their design and by the workloads that suit them.
- Explain prefix caching with block hashes and with a prefix tree.
- Calculate how the order of requests changes the number of computed tokens.
- Distinguish tensor parallelism from pipeline parallelism.

### The model used in this lesson

| Property | Value |
| --- | --- |
| Model in the notebook | `openai-community/gpt2` |
| KV cache per token in FP32 | 73,728 bytes |
| Requests in the worked example | 6, with 112 tokens each |
| Cache capacity in the worked example | 144 tokens |

### 1. What an inference engine does

A simple program can load a model and generate text, as the companion notebooks have shown. A server has further requirements. It must handle many users at once, use the GPU fully, stay within the memory limit and continue to work when a request fails.

| Component | Responsibility | Module |
| --- | --- | --- |
| API server | Receives requests and streams tokens back to the client | 2 |
| Tokenizer | Converts text to token IDs and back | 1 |
| Scheduler | Selects the requests for the next pass and handles preemption | 8 |
| KV cache manager | Assigns, shares and releases cache blocks | 7 |
| Model executor | Runs the forward pass on one or more GPUs | 3 |
| Sampler | Chooses the next token from the logits | 4 |

The scheduler and the KV cache manager work closely together. A request can join the batch only if the cache manager can provide the blocks that it needs.

### 2. vLLM

**vLLM** began as a research project at the University of California, Berkeley, and introduced PagedAttention. It provides continuous batching, chunked prefill, quantized models, prefix caching and execution on several GPUs. It supports a wide range of models and hardware, which makes it a common first choice for general serving.

The following command starts a server:

```bash
vllm serve openai-community/gpt2 --max-model-len 1024
```

### 3. SGLang

**SGLang** was designed for programs that call a model several times, such as agents, multi-step reasoning and structured extraction. These programs often send requests with the same beginning. Its runtime introduced **RadixAttention**, which organizes the KV cache as a prefix tree and reuses it automatically.

SGLang also accelerates **structured output**, such as text that must be valid JSON. It converts the required format into a finite-state machine, which lists the tokens allowed at each position. When only one continuation is possible, the engine can add several tokens without a separate pass for each.

```bash
sglang serve --model-path openai-community/gpt2
```

### 4. A common interface

Both engines provide an HTTP interface that is compatible with the OpenAI API. A client sends the same request to either engine, so an application can change engines without changing its code.

```bash
curl http://localhost:8000/v1/completions \
  -H "Content-Type: application/json" \
  -d '{"model": "openai-community/gpt2", "prompt": "The capital of France is", "max_tokens": 5}'
```

The address in the example is the default of vLLM. The compatible interface covers the common parameters, such as `temperature`, `top_p` and `max_tokens`. Parameters that exist in only one engine are extensions and reduce portability.

### 5. Prefix caching

Many requests share their first tokens. A service may add the same system prompt to every request, and several users may ask questions about the same document. For identical token sequences, the Keys and Values are also identical, because each position depends only on the tokens before it.

**Prefix caching** keeps the KV cache of completed requests and reuses the matching part. The engine then computes prefill only for the remaining tokens, which shortens the time to first token. The two engines organize the cache differently.

| | vLLM: block hashes | SGLang: prefix tree |
| --- | --- | --- |
| Structure | A table that maps the hash of a block to its location | A radix tree whose paths represent token sequences |
| Key of an entry | The tokens of the block and the hash of all blocks before it | The path from the root of the tree |
| Unit of reuse | Complete blocks | Matching token sequences on a path |
| Removal | Least recently used blocks that no request is using | Least recently used leaves of the tree |

A **radix tree** stores sequences so that a common beginning appears only once. When the cache is full, both designs apply the **least recently used (LRU)** rule: the entry that has been unused for the longest time is removed first.

Only the beginning of a prompt can be reused. If the first token differs, every following Key and Value also differs. Prompts should therefore begin with the content that stays the same and end with the content that changes.

### 6. Using several GPUs

A model whose weights exceed the memory of one GPU must be divided. There are two basic methods, and large deployments combine them.

- **Tensor parallelism** divides the matrices inside each layer. All GPUs work on the same layer at the same time and exchange partial results in every layer, so they need a fast connection.
- **Pipeline parallelism** divides the model by layers. The first GPU processes the first group of layers and sends the activations to the next. Less data is exchanged, but one request does not become faster, because its layers still run one after another.

Llama 3.1 70B shows why this matters. Its weights occupy 141.1 GB in FP16, so a single GPU with 80 GB cannot hold them.

With tensor parallelism on two such GPUs, each holds 70.6 GB of weights. After the 10% margin from Module 5, the pair has only 4.3 GB left for the KV cache, or about 13,000 tokens for all users together. Four GPUs leave about 150 GB, or 457,000 tokens.

### 7. Choosing an engine

| Situation | Suitable starting point |
| --- | --- |
| General chat or completion service with many model types | vLLM |
| Agents, many calls per task, long shared prefixes | SGLang, or vLLM with prefix caching |
| Strict output formats | Either; compare both on the actual format |
| A single user on a laptop | A local runtime such as llama.cpp |

Both projects develop quickly and adopt each other's ideas, so published comparisons become outdated. The reliable method is to test both engines with the intended model, hardware and requests. Module 10 describes how to run such a test.

### Worked example: the order of six requests

The puzzle below sends six requests to an engine with a prefix tree. The learner chooses the order, and the tree shows which parts are reused, computed or removed.

*\[Interactive puzzle goes here: `<agenticed-inf-prefix-tree>`\]*

Every request consists of a system prompt with 32 tokens, one of two documents with 64 tokens, and a question with 16 tokens. Three requests concern document A and three concern document B. The numbers of tokens are illustrative.

#### Step 1: Calculate the work without prefix caching

Each request has 32 + 64 + 16 = 112 tokens, and the engine computes 6 × 112 = **672 tokens** during prefill.

#### Step 2: Group the requests by document

The cache holds 144 tokens. The order is A1, A2, A3, B1, B2, B3.

| Request | Reused | Computed | Reason |
| --- | --- | --- | --- |
| A1 | 0 | 112 | The cache is empty |
| A2 | 96 | 16 | System prompt and document A are cached |
| A3 | 96 | 16 | The same prefix |
| B1 | 32 | 80 | Only the system prompt matches |
| B2 | 96 | 16 | System prompt and document B are cached |
| B3 | 96 | 16 | The same prefix |

The engine computes **256 tokens** and reuses 416. The **cache hit rate**, the share of prompt tokens found in the cache, is 416 / 672 = 61.9%.

#### Step 3: Alternate the documents

The order is now A1, B1, A2, B2, A3, B3. The cache cannot hold both documents together with the current question: 32 + 64 + 64 = 160 tokens already exceed 144. Each request therefore removes the document that the next one needs. The first request computes 112 tokens, and each of the other five computes 80.

The total is 112 + 5 × 80 = **512 tokens**, with a hit rate of 160 / 672 = 23.8%. The requests and the cache are the same as in step 2, but the engine does twice as much prefill work.

### Changing one input: the cache capacity

The next table keeps the alternating order and changes only the capacity.

| Capacity | Computed tokens | Hit rate |
| --- | --- | --- |
| 144 tokens | 512 | 23.8% |
| 256 tokens | 256 | 61.9% |

With 256 tokens, the complete tree fits: 32 + 2 × 64 + 6 × 16 = 256. Nothing is removed, and the order no longer matters. When memory is limited, a scheduler can obtain part of this benefit by choosing the order itself. SGLang does this by preferring waiting requests with the longest cached prefix, which is called **cache-aware scheduling**.

### Consequences for deployment

- **Place stable content first.** A date or a user name at the start of a system prompt prevents reuse of everything after it.
- **Measure the hit rate.** Engines report it as a metric. A low value shows that prompts differ early or that the cache is too small.
- **Separate customers where necessary.** Reuse can reveal through shorter response times that a prefix was used before. vLLM provides a cache salt, a value that isolates the cache of each customer.
- **Fix the version.** Default settings change between releases, so record the version of the engine together with its configuration.

An engine offers many settings, and each one affects latency, throughput or memory. Module 10 explains how to measure these effects and how to decide what to change.

### Recap

- An **inference engine** combines an API server, a scheduler, a KV cache manager, a model executor and a sampler.
- **vLLM** introduced PagedAttention and suits general serving. **SGLang** introduced RadixAttention and suits programs with many related calls.
- **Prefix caching** reuses Keys and Values for identical beginnings. In the worked example, it reduces prefill from 672 to 256 tokens.
- With limited capacity, the order of requests matters: alternating documents doubles the work to 512 tokens.
- **Tensor parallelism** divides each layer across GPUs, and **pipeline parallelism** assigns different layers to different GPUs.

### Key terms

| Term | Definition |
| --- | --- |
| Inference engine | Software that loads a model and serves many requests efficiently |
| vLLM | An open-source inference engine that introduced PagedAttention |
| SGLang | An open-source inference engine that introduced RadixAttention |
| Prefix caching | Reusing the KV cache of tokens that several prompts share at the beginning |
| RadixAttention | A method that stores the KV cache of many requests in a radix tree |
| Radix tree | A tree that stores sequences so that shared beginnings appear only once |
| Least recently used (LRU) | A removal rule that discards the entry unused for the longest time |
| Cache hit rate | The share of prompt tokens found in the cache |
| Cache-aware scheduling | Choosing the order of requests to increase reuse of the cache |
| Structured output | Generated text that must follow a defined format, such as JSON |
| Tensor parallelism | Dividing the matrices inside each layer across several GPUs |
| Pipeline parallelism | Assigning different layers of a model to different GPUs |

## Sources

- Kwon et al., [*Efficient Memory Management for Large Language Model Serving with PagedAttention*](https://arxiv.org/abs/2309.06180) (2023): the design of vLLM.
- Zheng et al., [*SGLang: Efficient Execution of Structured Language Model Programs*](https://arxiv.org/abs/2312.07104) (2023): RadixAttention, cache-aware scheduling and structured output.
- [Automatic prefix caching (vLLM documentation)](https://docs.vllm.ai/en/latest/design/prefix_caching.html): block hashes, full blocks and cache salts.
- [Parallelism and scaling (vLLM documentation)](https://docs.vllm.ai/en/latest/serving/parallelism_scaling.html): tensor and pipeline parallelism.
- [OpenAI-compatible server (vLLM documentation)](https://docs.vllm.ai/en/latest/serving/openai_compatible_server.html): the interface and its extensions.
- [SGLang documentation](https://docs.sglang.io/): features and server commands.
- Worked-example values: calculated by hand for illustrative prompt lengths and reproduced in `labs/llm_inference_09_engines_prefix_caching.ipynb`.
