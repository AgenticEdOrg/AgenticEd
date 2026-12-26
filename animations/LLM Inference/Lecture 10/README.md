## Interactive roofline canvas: inf-roofline.js (for review)

The learner configures a model and sees its operating point move along the roofline of an NVIDIA A100 80 GB. Three missions ask the learner to reach a defined region. The terms match `content/llm-inference/lesson-10.md`.

### Calculation

All times are **theoretical lower limits** from published peak values. They are not measurements.

| Quantity | Value or formula |
| --- | --- |
| Peak computation (FP16) | 312 × 10^12 operations per second |
| Peak memory bandwidth | 2,039 × 10^9 bytes per second |
| Ridge point | 153 operations per byte |
| Decode operations | 2 × parameters × batch |
| Decode bytes | weights + batch × cached tokens × KV cache per token |
| Prefill operations | 2 × parameters × batch × prompt tokens |
| Prefill bytes | weights |
| Time per pass | max(operations / peak computation, bytes / peak bandwidth) |

INT8 and INT4 reduce the bytes of the weights. The arithmetic is assumed to run in FP16, and the KV cache stays in FP16.

| Model | Parameters | KV cache per token (FP16) | Token limit |
| --- | --- | --- | --- |
| GPT-2 | 124,439,808 | 36,864 bytes | 1,024 |
| Llama 3.1 8B | 8,030,261,248 | 131,072 bytes | 8,192 in this widget |
| Llama 3.1 70B | 70,553,706,496 | 327,680 bytes | 8,192 in this widget |

### Missions

| Mission | Goal | One solution |
| --- | --- | --- |
| Faster for one user | Decode, batch 1, below 3 ms per pass | INT4: 2.03 ms |
| More users | FP16 decode above 5,000 tokens per second | Batch 64: 5,294 |
| Cross the ridge | One FP16 request, compute-bound | Prefill of 256 tokens or more |

### Controls

| Control | Values | Default |
| --- | --- | --- |
| Mission | Three goals; each selection restores the default configuration | Faster for one user |
| Phase | Prefill, Decode | Decode |
| Model | The three models above | Llama 3.1 8B |
| Weights (precision) | FP16, INT8, INT4 | FP16 |
| Batch size | 1–256 | 1 |
| Cached or prompt tokens | 1–8,192 | 1,024 |
| Reset | Clears the missions and restores the defaults | |

A configuration that exceeds 80 GB with a 10% margin shows a warning.

### Keyboard and accessibility

- All controls are native buttons and range inputs with spoken values.
- The canvas has a text description, and its values are repeated beside it. A polite live region reports the limit and the mission result.
- With reduced-motion settings, the point moves without a transition.

### Layout

- **Canvas beside the controls** when the player is at least 720px wide, so this shows inside the site's 780px lesson column.
- **Stacked** below 720px, down to 320px.
- Smallest text: 12px, on the canvas included.
