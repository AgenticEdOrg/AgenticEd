## Lesson 7: KV Caching and PagedAttention

Lesson 3 showed that a KV cache removes most of the repeated work during decoding. Lesson 5 showed that the same cache can become the largest consumer of GPU memory. A server therefore has to decide where the cache of each request is placed, how much space it receives and when that space is released.

Early serving systems reserved one continuous region per request, sized for the longest possible output. Most of that memory was never used. This lesson measures the waste and explains **PagedAttention**, the method that largely removes it. The companion notebook implements a small block allocator and checks it with the real KV cache of GPT-2.

**Reading time:** about 20 minutes

**Companion notebook:** [`labs/llm_inference_07_kv_cache_paged_attention.ipynb`](../../labs/llm_inference_07_kv_cache_paged_attention.ipynb)

### Learning objectives

After this lesson, you will be able to:

- Describe how the KV cache of a request grows and when it is released.
- Distinguish internal fragmentation from external fragmentation.
- Explain how a block table maps logical blocks to physical blocks.
- Calculate the number of blocks and the unused positions for a given sequence.
- Describe block sharing, copy-on-write and preemption.

### The model used in this lesson

| Property | Value |
| --- | --- |
| Model | `openai-community/gpt2` |
| KV cache per token in FP32 | 73,728 bytes |
| Maximum context length | 1,024 tokens |
| Prompt | *Write a birthday wish for my friend* (7 tokens) |
| Generated tokens in the worked example | 15 |
| Block size | 16 tokens |

### 1. The life of a KV cache

The cache of a request passes through three stages. Prefill writes one Key and one Value per layer for every prompt token. Each decode pass then adds one position. When the request ends, its cache is no longer needed and the memory can be reused.

The final length is not known in advance, because the model decides when to produce the end-of-sequence token. An engine that manages memory must therefore plan for a quantity that it cannot predict. This uncertainty is the source of the problem described next.

### 2. Contiguous allocation and its waste

**Contiguous allocation** stores the cache of each request in one unbroken region of memory. Because a tensor cannot grow into space that another request occupies, the region must be reserved for the longest possible sequence when the request arrives. This wastes memory in two ways.

**Internal fragmentation** is unused space inside a reservation. A request that reserves 1,024 positions and uses 21 leaves 1,003 positions empty. No other request can use them.

**External fragmentation** is unused space between reservations. When requests of different sizes end, they leave gaps. The total free space may be sufficient for a new request, yet the request must wait if no single gap is large enough.

The authors of PagedAttention measured this waste in earlier serving systems. In their experiments, only 20.4% to 38.2% of the KV cache memory held actual token states.

### 3. Blocks and the block table

PagedAttention applies an idea from operating systems. An operating system divides memory into pages of a fixed size, so a program can use pages that are scattered across physical memory. PagedAttention divides the KV cache into **blocks**, each of which holds the Keys and Values of a fixed number of tokens.

Each request has a **block table**. The table maps **logical blocks**, numbered in the order of the tokens, to **physical blocks**, which are positions in GPU memory. Consecutive logical blocks do not need to be neighbours in memory.

| Logical block | Token positions | Physical block |
| --- | --- | --- |
| 0 | 0–15 | 7 |
| 1 | 16–31 | 2 |

The attention calculation reads the table to find the Keys and Values it needs. The result is mathematically the same as with one continuous tensor, because only the storage location changes.

### 4. Allocation on demand

Fixed blocks change both types of waste. External fragmentation disappears, because every free block fits every request. Internal fragmentation remains only in the last block of each sequence, so it is always smaller than one block.

The engine keeps a list of free blocks and assigns a new one only when the current block is full. The number of blocks for a sequence is:

> blocks = ⌈ cached tokens / block size ⌉

The symbols ⌈ ⌉ mean rounding up to the next whole number. A request no longer reserves space for tokens that it may never generate, so more requests fit in the same memory.

### 5. Sharing blocks

The block table makes another saving possible. Two requests with the same beginning, such as the same system prompt, have identical Keys and Values for those tokens. Both tables can point to the same physical blocks, and the engine keeps a **reference count** that records how many sequences use each block.

A shared block must not be changed by one of its users. When a sequence needs to write into a block with a reference count above one, the engine first copies the block and updates the table of that sequence. This method is called **copy-on-write**. Module 9 uses the same idea to reuse the KV cache between separate requests.

### 6. When the blocks run out

Allocation on demand has a consequence. The engine accepts requests without knowing their final length, so the free blocks can run out while several requests are still generating. The engine must then pause at least one request and release its blocks, which is called **preemption**.

| Recovery method | Description | Cost |
| --- | --- | --- |
| Swapping | Copies the blocks to CPU memory and restores them later | Data transfer between GPU and CPU |
| Recomputation | Discards the blocks and runs prefill again over the prompt and the tokens generated so far | Additional computation |

Preemption keeps the server running, but the affected user sees a pause. Frequent preemption is a sign that the server accepts more requests than its memory supports.

### Worked example: 21 cached tokens in 16-token blocks

The lab below runs both allocation methods on the same arrivals. Memory is a pool of 24 blocks, and each request occupies a fixed number of blocks. Finishing two requests leaves gaps, and the next large request then shows the difference between the methods.

*\[Interactive lab goes here: `<agenticed-inf-block-table>`\]*

#### Step 1: Count the cached tokens

The prompt has 7 tokens, and 15 tokens are generated. The final generated token is not passed through the model again, so its Keys and Values are never calculated. The cache therefore holds 7 + 14 = **21 positions**, or 21 × 73,728 = 1,548,288 bytes.

#### Step 2: Calculate the blocks

One block holds 16 × 73,728 = 1,179,648 bytes. The sequence needs ⌈21 / 16⌉ = **2 blocks**, which hold 32 positions. Eleven positions in the second block are unused.

#### Step 3: Compare with a full reservation

| Method | Positions reserved | Positions used | Memory reserved | Share used |
| --- | --- | --- | --- | --- |
| Contiguous, maximum length | 1,024 | 21 | 75.50 MB | 2.1% |
| Blocks of 16 tokens | 32 | 21 | 2.36 MB | 65.6% |

#### Step 4: Count the requests that fit in 1 GB

A budget of 1 GB holds ⌊10<sup>9</sup> / 75,497,472⌋ = **13** full reservations. The same budget holds 847 blocks, which is enough for ⌊847 / 2⌋ = **423** requests of this length. The symbols ⌊ ⌋ mean rounding down. The gain is this large because the example request is short compared with the maximum context length.

### Changing one input: the block size

The next table keeps the 21 cached tokens and changes only the block size.

| Block size | Blocks | Positions reserved | Unused | Share used |
| --- | --- | --- | --- | --- |
| 1 | 21 | 21 | 0 | 100.0% |
| 8 | 3 | 24 | 3 | 87.5% |
| 16 | 2 | 32 | 11 | 65.6% |
| 64 | 1 | 64 | 43 | 32.8% |
| 256 | 1 | 256 | 235 | 8.2% |

Smaller blocks waste less memory, but they produce longer block tables and more separate memory reads. Larger blocks are simpler to process and waste more space at the end of each sequence. The effect of the last block becomes small for long sequences: a request with 2,000 cached tokens and 16-token blocks uses 125 blocks and wastes nothing.

### Consequences for deployment

- **Set the size of the KV cache pool.** Engines such as vLLM reserve a fixed share of GPU memory when they start and divide it into blocks. The reserved share is not the same as the share in use.
- **Watch the block usage and the preemption count.** Both show whether the server has reached its memory limit.
- **Limit the output length.** A maximum number of generated tokens protects the pool from requests that never end.
- **Expect no change in the output.** Paging changes where the cache is stored. It does not reduce the precision or approximate the attention calculation.

Efficient memory management lets more requests stay in memory together. Module 8 explains how an engine processes these requests as a batch.

### Recap

- The KV cache of a request grows by one position per decode pass, and its final length is not known in advance.
- **Contiguous allocation** wastes memory through **internal** and **external fragmentation**.
- **PagedAttention** stores the cache in fixed-size blocks and uses a **block table** to find them. Only the last block of a sequence can contain unused positions.
- In the worked example, 21 cached tokens use 2 blocks. A 1 GB budget holds 423 such requests instead of 13.
- Shared blocks are protected by **copy-on-write**, and **preemption** frees blocks when the pool is full.

### Key terms

| Term | Definition |
| --- | --- |
| Contiguous allocation | Storing the cache of a request in one unbroken region of memory |
| Internal fragmentation | Reserved memory inside an allocation that is never used |
| External fragmentation | Free memory in separate gaps that are too small for a new allocation |
| PagedAttention | A method that stores the KV cache in fixed-size blocks that need not be adjacent |
| Block | A unit of KV cache memory that holds a fixed number of token positions |
| Block table | The record that maps the logical blocks of a sequence to physical blocks |
| Logical block | A block numbered by its place in the sequence |
| Physical block | A block numbered by its location in GPU memory |
| Reference count | The number of sequences that use a physical block |
| Copy-on-write | Copying a shared block only when one of its users needs to change it |
| Preemption | Pausing an active request and releasing its blocks |

## Sources

- Kwon et al., [*Efficient Memory Management for Large Language Model Serving with PagedAttention*](https://arxiv.org/abs/2309.06180) (2023): fragmentation measurements, block tables, sharing and preemption.
- [Optimization and tuning (vLLM documentation)](https://docs.vllm.ai/en/latest/configuration/optimization.html): preemption and the size of the KV cache pool in practice.
- [Automatic prefix caching (vLLM documentation)](https://docs.vllm.ai/en/latest/design/prefix_caching.html): how blocks are identified and shared.
- [openai-community/gpt2 model card (Hugging Face)](https://huggingface.co/openai-community/gpt2): the model used for the calculated values.
- Worked-example values: calculated from the GPT-2 configuration and reproduced in `labs/llm_inference_07_kv_cache_paged_attention.ipynb`.
