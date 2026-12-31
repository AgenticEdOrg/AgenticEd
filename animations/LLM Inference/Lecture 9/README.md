## Interactive prefix-tree puzzle: inf-prefix-tree.js (for review)

The learner sends six requests to an engine that stores its KV cache as a prefix tree, and tries to compute as few prefill tokens as possible. The terms match `content/llm-inference/lesson-09.md`.

### Model

| Node | Tokens (illustrative) |
| --- | --- |
| System prompt | 32 |
| Document A, document B | 64 each |
| Question (six) | 16 each |

One request is a path from the root: system prompt, document, question (112 tokens). Matching nodes are reused, and missing nodes are computed. When the tree exceeds the capacity, the least recently used leaf is removed. Nodes of the current request are never removed.

| Capacity | Grouped order | Alternating order |
| --- | --- | --- |
| 144 tokens | 256 computed, 61.9% hit rate | 512 computed, 23.8% hit rate |
| 256 tokens | 256 computed, 61.9% hit rate | 256 computed, 61.9% hit rate |

Without prefix caching, the requests need 672 computed tokens.

### Controls

| Control | Action |
| --- | --- |
| A1 to B3 | Sends that request; the button then shows its computed tokens |
| Run grouped, Run alternating | Starts again and sends all six requests, one every 0.9 seconds |
| 144 tokens, 256 tokens | Cache capacity; starts again |
| Reset | Empties the cache |

### States of a node

- **Reused** (green): found in the cache.
- **Computed** (purple): new in this request.
- **Cached** (blue-grey): stored by an earlier request.
- **Removed** (red dashed outline): just removed to make space.
- **Not cached** (grey dashed outline).

### Keyboard and accessibility

- All actions are native buttons. After a request is sent, focus moves to the next available one.
- The state of every node is written in words, and the whole tree has a text description.
- A polite live region reports reused, computed and removed tokens.

### Layout

- The tree stays above the requests at every width from 320px to 1200px.
- The control bar stays visible at the bottom of the screen while any part of the player is in view.
- Below 480px, the question nodes use shorter words for the same states: *new* (computed), *kept* (cached) and *gone* (removed).
- Smallest text: 12px.
