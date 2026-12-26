## Interactive slot scheduler: inf-slot-scheduler.js (for review)

A timeline of four GPU slots, drawn as falling blocks. Static and continuous batching process the same requests at the same time, and a switch selects which schedule is shown. The terms match `content/llm-inference/lesson-08.md`.

### Model

The scheduler counts decode passes, called steps. It does not measure time.

| Rule | Static batching | Continuous batching |
| --- | --- | --- |
| A request starts | When every slot is free | When any slot is free, before each step |
| A result is returned | When the batch ends | When the request ends |
| Tokens per step | One for each active request | One for each active request |

Utilization is generated tokens / (steps × 4). Average completion counts steps from the arrival of a request to its result. Prefill is not counted.

| Workload | Output lengths (illustrative) | Static | Continuous |
| --- | --- | --- | --- |
| Mixed lengths | 2, 8, 3, 5, 4, 2, 6, 3 | 14 steps, 58.9% | 11 steps, 75.0% |
| Equal lengths | 4 for all eight | 8 steps, 100% | 8 steps, 100% |
| One long | 12, then seven of 2 | 14 steps, 46.4% | 12 steps, 54.2% |

### Controls

| Control | Action |
| --- | --- |
| Static batching, Continuous batching | Selects the schedule that is drawn |
| Workload | Loads a set of requests and resets |
| New request and Add | Adds a request with 1–12 output tokens, also during playback; at most 16 requests |
| Play, Pause | Runs one step every 0.62 seconds |
| Next step | Runs one step |
| Reset | Restores the workload |

### States

- Hatched grey cells are idle slots.
- The table shows the results so far for both methods. The feedback box explains each step and compares the methods at the end.
- Playback pauses when the player leaves the screen.

### Keyboard and accessibility

- All controls are native buttons and one range input.
- The timeline has a text description that lists every slot. A polite live region reports each manual step, and the final result after playback.
- Every block carries the letter of its request, so colour is never the only signal.
- With reduced-motion settings, blocks appear without falling.

### Layout

- **20 steps** are drawn when the player is at least 480px wide and **14** below. Older steps move out of view on the left.
- The playback buttons stay visible at the bottom of the screen while any part of the player is in view.
- Below 360px, the table omits tokens per step, which equals utilization × 4.
- Smallest text: 12px, on the canvas included.
