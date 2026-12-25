## Interactive draw lab: inf-sampling-lab.js (for review)

"Be the Sampler". A probability wheel shows the distribution of the first output token of `openai-community/gpt2` after "Write a birthday wish for my friend". The learner reshapes it with three sliders and draws tokens from it. The terms match `content/llm-inference/lesson-04.md`.

### Data

The five probabilities are the values measured in Lesson 1 at *T* = 1: `'.'` 11.46%, `','` 10.46%, `' and'` 5.95%, `' who'` 3.11%, `'!'` 2.36%. The other 50,252 tokens share the remaining 66.66% and appear as one wedge.

### Calculation

The settings are applied in this order: temperature, top-k, top-p, renormalization. With temperature *T*, each probability becomes proportional to *p*^(1/*T*).

| Settings | Basis | Why |
| --- | --- | --- |
| Top-k from 1 to 5, any temperature | Exact | Only listed tokens remain, so the unlisted logits are not needed |
| Top-k off, *T* = 1, top-p off or 0.30 and below | Exact | The measured probabilities are used directly |
| Top-k off, *T* other than 1 | Estimate | The 66.66% is treated as 50,252 equally likely tokens |
| Top-k off, nucleus larger than the five tokens | Estimate | The kept share of the other tokens is *p* minus the share of the five |

The widget shows "Exact" or "Estimate" under the wheel at all times.

### Controls

| Control | Range | Default |
| --- | --- | --- |
| Presets | Unfiltered, Top-k 5, Top-p 0.3, Greedy (top-k 1) | Unfiltered |
| Temperature | 0.2–2.0 | 1.0 |
| Top-k | 1–5, Off | Off |
| Top-p | 0.05–1.00 (1.00 is off) | Off |
| Draw token | One draw, with a spin of 1.3 s | |
| Draw 100 | One hundred draws at once | |
| Reset | Default settings, and the random numbers start again from seed 42 | |

Changing a setting clears the draw count, because the earlier draws came from a different distribution. Every draw samples the first output token again. It does not extend the text, because the next distribution would need another forward pass.

### Keyboard and accessibility

- All controls are native buttons and range inputs. There are no global key listeners.
- Each wedge is repeated as a text row with its probability and draw count. A polite live region reports each draw.
- With reduced-motion settings, the wheel moves directly to the result.

### Layout

- **Wheel beside the rows** when the player is at least 720px wide, so this shows inside the site's 780px lesson column.
- **Stacked** below 720px, down to 320px.
- The draw controls stay pinned to the bottom of the screen while the wheel is in view.
- Smallest text: 12px.
