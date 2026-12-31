## Interactive packing lab: inf-block-table.js (for review)

Two memory pools of 24 blocks receive the same requests. One needs neighbouring blocks, and the other uses any free blocks and records them in a block table. The terms match `content/llm-inference/lesson-07.md`.

### Model

| Item | Value | Basis |
| --- | --- | --- |
| Block | 16 tokens; 1,179,648 bytes of GPT-2 KV cache in FP32 | Exact |
| Pool | 24 blocks | Illustrative |
| Starting requests | A 5, B 4, C 6, D 4, E 3 blocks | Illustrative |
| Contiguous allocation | First gap that is large enough | Allocation rule |
| PagedAttention | Any free blocks, lowest number first | Allocation rule |

Both pools give a request the same number of blocks, so the lab isolates external fragmentation. A real contiguous reservation would also reserve the maximum length, as the lesson explains.

### Controls

| Control | Action |
| --- | --- |
| Next | Runs the example: finish B, finish D, add a request with 8 blocks |
| Add 3, Add 5, Add 8 | Sends a new request to both pools; at most nine requests at once |
| Request buttons, or a block | Select a request and show its block table |
| Finish | Ends the selected request and frees its blocks; waiting requests are placed if they now fit |
| Reset | Restores the starting requests |

### States

- After B and D finish, both pools have 10 free blocks. The largest gap in the contiguous pool has 4.
- The request with 8 blocks (F) waits under contiguous allocation. In the paged pool, its block table is 0→5, 1→6, 2→7, 3→8, 4→15, 5→16, 6→17, 7→18.
- A pool with waiting requests has an amber outline and lists them in text.
- When both pools refuse a request, the feedback states that memory is short in total.

### Keyboard and accessibility

- All actions are native buttons. Selecting a block with the pointer is optional.
- Each pool has a text summary of free blocks, largest gap and waiting requests. A polite live region reports each change.
- Blocks carry the request letter and logical number, so colour is never the only signal.

### Layout

- **Pools side by side** when the player is at least 480px wide, with eight blocks per row from 720px, so this shows inside the site's 780px lesson column.
- **Stacked** below 480px, down to 320px.
- The buttons stay visible at the bottom of the screen while any part of the player is in view.
- Smallest text: 12px.
