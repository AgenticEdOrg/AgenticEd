## Interactive race: inf-prefill-decode.js (for review)

"Head-to-Head Bot Race". Two decoders generate the same 15 tokens of `openai-community/gpt2` from the prompt "Write a birthday wish for my friend". The terms match `content/llm-inference/lesson-03.md`.

- **Bot A, no KV cache:** each pass processes the complete sequence. The canvas draws the attention lines between all positions again in every pass.
- **Bot B, with KV cache:** one prefill pass processes the 7 prompt tokens. Each later pass processes one token, which connects to the stored K and V blocks. The caption gives their shape, `(1, 12, seq_len, 64)` per layer.

### Timing

The race replays one CPU run measured in Google Colab. It is not a GPU benchmark.

| Measurement | Bot A | Bot B |
| --- | --- | --- |
| Prefill, 7 tokens | Not timed separately | 473.9 ms |
| Decode, 15 tokens | 5,158.7 ms | 1,649.2 ms |
| Average per token | 343.9 ms | 109.9 ms |
| Stopwatch at the finish | 5,158.7 ms | 2,123.1 ms (prefill + decode) |

The 3.1× speedup compares decode time only. Each measured total is spread evenly over the 15 tokens.

### Tokens processed

These counts are calculated from the sequence lengths, not measured, and match the formulas in the lesson.

| Bot | Calculation | Total |
| --- | --- | --- |
| A | 7 + 8 + … + 21 | 210 |
| B | 7 + 14 × 1 | 21 |

Bot B needs 14 decode passes because the first output token is chosen from the prefill logits.

### Controls

| Control | Action |
| --- | --- |
| Start Race / Pause / Resume / Race Again | One button; its label follows the state of the race |
| Reset | Returns both bots to the prompt |
| 1× Real-Time / 0.5× Slow-Mo | Playback speed; can be changed during the race. The stopwatches always show measured time |

A summary table appears when both bots have finished. The race pauses if the browser tab is hidden.

### Keyboard and accessibility

- All controls are buttons: Tab moves, Space or Enter activates. There are no global key listeners.
- Every value on the canvas is also given as text. A polite live region announces start, pause and finish.
- With reduced-motion settings, the tracks change once per token.

### Layout

- **Tracks side by side** when the player is at least 720px wide, so this shows inside the site's 780px lesson column.
- **Tracks stacked** below 720px, down to 320px.
- The controls stay pinned to the bottom of the screen while the tracks are in view (`--agx-controls-position: static` switches this off).
- Smallest text: 12px, on the canvas included.
