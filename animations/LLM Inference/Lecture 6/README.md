## Interactive precision microscope: inf-precision-microscope.js (for review)

Two views in one component. In **Microscope**, the learner moves a weight along a number line and sees it snap to the levels of FP16, INT8 or INT4, together with a grid of twelve weights. **Deployment scenario** is a branching exercise with two decisions. The terms match `content/llm-inference/lesson-06.md`.

### Arithmetic

All twelve weights share one scale factor. The starting values include the four weights of the worked example, so symmetric INT4 starts with *s* = 0.13.

| Scheme | Scale factor *s* | Zero-point *z* | Levels |
| --- | --- | --- | --- |
| Symmetric INT8 | max\|x\| / 127 | 0 | −127 to 127 |
| Symmetric INT4 | max\|x\| / 7 | 0 | −7 to 7 |
| Asymmetric INT8 | (max − min) / 255 | round(−min / *s*) | 0 to 255 |
| Asymmetric INT4 | (max − min) / 15 | round(−min / *s*) | 0 to 15 |
| FP16 | None | None | Nearest value with a 10-bit mantissa |

Stored level: round(*x* / *s*) + *z*. Restored value: *s* × (level − *z*). Rounding error: |restored − *x*|. The twelve weights are illustrative.

### Controls

| Control | Action |
| --- | --- |
| Selected weight, or drag on the number line | Moves the weight between −1.00 and 1.00 |
| FP16, INT8, INT4 | Number format |
| Symmetric, Asymmetric | Scheme; not available for FP16 |
| Weight grid | Selects the weight to move; the largest weight changes the scale factor of all twelve |
| Reset | Restores the starting weights and the first decision |

### Scenario

Llama 3.1 8B with 8,192 tokens per user, an FP16 KV cache and a 10% margin. The memory values are exact. The accuracy figures (−0.4 and −2.1 points) are illustrative.

| Decision | Option | Memory | Result |
| --- | --- | --- | --- |
| 1: 12 GB GPU, two users | FP16 | 20.03 GB | Does not fit |
| | INT8 | 11.20 GB | Valid |
| | INT4 | 6.78 GB | Above the quality limit |
| 2: four users | Keep INT8, queue users beyond two | 11.20 GB | Valid; higher TTFT |
| | Switch to INT4 | 9.14 GB | Above the quality limit |
| | INT8 on a 16 GB GPU | 13.56 GB | Valid; higher cost |

### Keyboard and accessibility

- A native range input moves the weight. Dragging the canvas is optional.
- Grid cells and options are buttons. A polite live region reports each result in words.
- Correct and incorrect results are marked with text and symbols as well as colour.

### Layout

- **Number line beside the readings**, twelve grid cells in one row and three options side by side when the player is at least 720px wide, so this shows inside the site's 780px lesson column.
- **Stacked** below 720px, down to 320px, with six or four grid cells per row.
- Smallest text: 12px, on the canvas included.
