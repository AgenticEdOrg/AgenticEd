## Animation script: inf-prompt-processing (for review)

Six steps, one caption sentence each. These captions are the exact text the component shows under the diagram. The highlighted parts follow the flow Prompt → Tokenizer → LLM → Autoregressive decoding → Output text, and the step titles match the worked-example steps in `content/llm-inference/lesson-01.md`.

All values are real output of `openai-community/gpt2` on the prompt "Write a birthday wish for my friend" with greedy decoding and `max_new_tokens=15`. In the diagram, ␣ marks a leading space inside a token and `\n` marks a newline token.

| Step | Title | Diagram highlight | Caption |
| --- | --- | --- | --- |
| 1 | The prompt | Prompt box | The application submits the prompt “Write a birthday wish for my friend” to the model as plain text. |
| 2 | Tokenization | Tokenizer box + arrow in; 7 token chips with token IDs appear (16594, 257, 10955, 4601, 329, 616, 1545) | Byte-level BPE tokenization splits the prompt into 7 tokens and maps each one to its token ID in GPT-2’s 50,257-token vocabulary. |
| 3 | The prefill forward pass | LLM box ("Prefill forward pass") + arrow in; all 7 token chips outlined | The model processes all 7 token IDs in one prefill forward pass, reading its frozen weights without changing them. |
| 4 | Logits to probabilities | LLM + Autoregressive decoding boxes; top-5 softmax bars ('.' 11.46% picked, ',' 10.46%, ' and' 5.95%, ' who' 3.11%, '!' 2.36%); '.' appears | Softmax turns the logits at the last position into a probability distribution, and greedy decoding selects the most likely token, “.” at 11.46%. |
| 5 | Autoregressive decoding | Autoregressive decoding box + "fed back in" arrow; the 15 greedy tokens appear one by one | Each selected token is appended to the input and the model runs again, adding one token per decoding step. |
| 6 | Stopping | Output text box + arrow in; dashed `max_new_tokens` chip; generated text shown | Generation stops at the EOS token (ID 50256) or at max_new_tokens, whichever comes first; here the limit of 15 is reached, and the token IDs are decoded back to text. |

### Layout

- **Wide diagram** (viewBox width 900) when the player is at least 720px wide, so it shows inside the site's 780px lesson column. Smallest text: 16 units, which renders at 12.05px at 720px.
- **Tall diagram** (viewBox width 360) below 720px, down to 320px.
- The caption and controls stay pinned to the bottom of the screen (position: sticky) while the player is in view, so Play, Back and Next can be used without scrolling away from the diagram. From 1000px the controls sit beside the caption; below that they sit under it.
