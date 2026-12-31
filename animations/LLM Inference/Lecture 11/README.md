## Interactive serving sandbox: inf-sla-sandbox.js (for review)

A live simulation of a gateway, a load balancer and up to eight replicas. The learner tries to serve 95% of the requests within a target for the time to first token (TTFT), at the lowest cost. The terms match `content/llm-inference/lesson-11.md`.

### Model

The simulation is **illustrative and does not measure a real system**. It covers 60 simulated seconds in steps of 0.05 s. Arrivals are random with a fixed seed and depend only on the traffic pattern, so every configuration receives the same requests.

| Item | Value |
| --- | --- |
| Requests | 75% generate 100 tokens, 25% generate 500; average about 200 |
| Steady / Burst / Ramp traffic | 12 per second / 8, with 24 between seconds 20 and 35 / 4 rising to 24 |
| Slots per replica | 12 active requests that share the throughput equally, at most 100 tokens per second each |
| Prefill | 0.30 s, or 0.05 s if the replica holds the prefix (12 prefixes, room for 4 per replica) |
| Loading a model | Size of the weights / 2 GB per second |
| Cost | 2 US dollars per hour for each replica |

| Model | Weights | Loading time | Throughput per replica (illustrative) |
| --- | --- | --- | --- |
| GPT-2 XL FP16 | 3.12 GB | 1.6 s | 2,000 tokens per second |
| Llama 3.1 8B FP16 | 16.06 GB | 8.0 s | 1,000 tokens per second |
| Llama 3.1 70B INT4 | 35.28 GB | 17.6 s | 500 tokens per second |

A request misses the target if its first token is late, if it is rejected, or if it is interrupted after its first token.

### Results with the burst, the 8B model and a target of 1 second

| Configuration | Within target | p95 TTFT |
| --- | --- | --- |
| 4 replicas, least busy (default) | 73.4% | 2.62 s |
| 4 replicas, queue limit 10 | 90.9% (46 rejected) | 0.86 s |
| 5 replicas, round robin | 93.0% | 1.25 s |
| 5 replicas, least busy | 99.6% | 0.46 s |
| 5 replicas, prefix-aware | 99.3% | 0.36 s |

### Controls

| Control | Action |
| --- | --- |
| Run, Pause, Continue | Runs at three times real speed, about 20 seconds in total |
| Stop a replica | Stops the busiest replica; it returns after the model has been loaded again |
| Replicas | 1–8; can change during a run, and a new replica first loads the model |
| Traffic, Model, Routing, Target, Queue limit | Settings; each change prepares a new run |
| Reset | Restores the defaults |

### States

- In a replica, purple slots generate tokens and yellow slots are in prefill. A red outline marks a waiting queue, and an amber outline marks a replica that is loading.
- The timeline shows arrivals per second: green within target, red missed, grey expected.
- The run pauses when the player leaves the screen.

### Keyboard and accessibility

- All controls are native buttons and one range input.
- The canvas has a text description, and its main values are repeated as text. A polite live region reports the start, failures and the result, but not every frame.
- With reduced-motion settings, the display changes twice per second.

### Layout

- **Settings in two columns** when the player is at least 720px wide, so this shows inside the site's 780px lesson column.
- **Stacked** below 720px, down to 320px.
- The run controls stay visible at the bottom of the screen while any part of the player is in view.
- Smallest text: 12px, on the canvas included.
