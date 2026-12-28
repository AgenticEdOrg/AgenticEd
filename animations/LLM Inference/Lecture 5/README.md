## Interactive memory tower: inf-vram-tower.js (for review)

An isometric tower, drawn with CSS 3D transforms, stacks weights, KV cache and margin inside a wireframe that marks the memory limit of a GPU. The terms match `content/llm-inference/lesson-05.md`.

### Calculation

1 GB is 10^9 bytes.

| Slab | Formula | Basis |
| --- | --- | --- |
| Weights | parameters × bytes per parameter (FP32 4, FP16 2, INT8 1, INT4 0.5) | Exact |
| KV cache | 2 × layers × KV heads × head_dim × context × batch × bytes per value | Exact |
| Activations and overhead | 10% of weights and KV cache | Illustrative planning value |

The KV cache is stored in FP32 when the weights are FP32 and in FP16 otherwise. Quantizing the weights does not quantize the cache.

| Model | Parameters | Layers | KV heads | head_dim | Maximum context |
| --- | --- | --- | --- | --- | --- |
| `openai-community/gpt2` | 124,439,808 | 12 | 12 | 64 | 1,024 |
| `openai-community/gpt2-xl` | 1,557,611,200 | 48 | 25 | 64 | 1,024 |
| `meta-llama/Llama-3.1-8B` | 8,030,261,248 | 32 | 8 | 128 | 131,072 |
| `meta-llama/Llama-3.1-70B` | 70,553,706,496 | 80 | 8 | 128 | 131,072 |

### Controls

| Control | Values | Default |
| --- | --- | --- |
| GPU memory limit | 8, 24, 48, 80 GB | 24 GB |
| Model | The four models above | Llama 3.1 8B |
| Weights (precision) | FP32, FP16, INT8, INT4 | FP16 |
| Batch size | 1–128 | 4 |
| Context | 256–131,072 tokens, limited by the model | 8,192 |
| Drag the tower | Turns it; optional | |
| Reset | Restores the defaults | |

The default configuration needs 22.39 GB and fits. Raising the batch size to 6 needs 24.75 GB and triggers the out-of-memory state, as in the worked example.

### States

- **Fits (green):** the feedback box gives the memory in use and the largest batch that fits.
- **Out of memory (red):** the part above the limit turns red, and the feedback box states whether the weights or the KV cache is the cause.
- A tower taller than 1.29 times the limit is cut, and a note gives its full height.

### Keyboard and accessibility

- All controls are native buttons and range inputs with spoken values. There are no global key listeners.
- The 3D scene is hidden from screen readers, because each slab is repeated as text with its formula.
- With reduced-motion settings, the slabs change height without a transition.

### Layout

- **Tower beside the controls** when the player is at least 720px wide, so this shows inside the site's 780px lesson column.
- **Stacked** below 720px, down to 320px.
- Smallest text: 12px.
