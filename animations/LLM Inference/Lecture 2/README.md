## Interactive switchboard: inf-training-vs-inference.js (for review)

"Save the Production Server". A simulated server for `openai-community/gpt2` was started with its training configuration and is out of memory. The learner sets four PyTorch switches until the server is ready for inference. The terms match `content/llm-inference/lesson-02.md`.

### Memory model

Approximate FP32 footprint: 124,439,808 parameters × 4 bytes, with 1 MB = 10^6 bytes.

| Buffer | Size | Removed by |
| --- | --- | --- |
| Weights | 498 MB | Never: always required |
| Gradients | 498 MB | `requires_grad = False` |
| AdamW states (m and v) | 996 MB | `del optimizer` |
| Activations | ~250 MB (illustrative) | `torch.no_grad()` |

The start-up total is 2,242 MB. The container limit is 900 MB, which is illustrative.

The model is additive: each memory switch removes one buffer. In PyTorch the effects overlap, because autograd has no graph to record when every parameter is frozen. The note under the switches states this.

### Switches

Each switch works independently, in any order. All are off at the start.

| Switch | Effect | Memory |
| --- | --- | --- |
| `model.eval()` | Dropout inactive: repeated requests return the same logits | 0 MB |
| `torch.no_grad()` | Autograd graph not recorded | −250 MB |
| `requires_grad = False` | Parameters frozen, no gradient buffers | −498 MB |
| `del optimizer` | AdamW states removed | −996 MB |

**Reset** restores the training configuration. After each change, the feedback box states what the switch changed, the new total and what is still to be set.

### Status

| Status | Condition |
| --- | --- |
| CUDA Out of Memory (OOM), red | More than 900 MB required |
| Within memory limit — configuration incomplete, amber | 900 MB or less, but at least one switch is off |
| Server Healthy — Inference Ready, green | All four switches on (498 MB) |

### Keyboard and accessibility

- Tab moves between the switches and Reset. Space or Enter changes the focused switch.
- Switches use `role="switch"` and `aria-checked`. Changes are announced through one polite live region.
- Every state is given in words as well as colour. Reduced-motion settings switch off the transitions.

### Layout

- **Two columns of switches** and four buffer tiles in one row when the player is at least 720px wide, so this shows inside the site's 780px lesson column.
- **One column of switches** and two buffer tiles per row below 720px, down to 320px.
- The status and memory bar stay pinned under the site navigation while the switches are in view. `--agx-sticky-top` (default 69px) sets the distance from the top of the screen.
- Smallest text: 12px.
