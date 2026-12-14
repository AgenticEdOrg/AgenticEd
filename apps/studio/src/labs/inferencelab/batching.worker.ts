// Runs the batching simulation off the main thread, so the page stays responsive and Cancel works.
// Inputs are validated on the page before they are posted here; this file imports no Zod.
import { BATCH_POLICIES, createBatchSimulation } from '@agenticed/experiment-core/batching-engine';
import type { BatchParams, BatchPolicyResult } from '@agenticed/experiment-core/batching-engine';

export type WorkerRequest = { type: 'run'; id: number; params: BatchParams } | { type: 'cancel'; id: number };
export type WorkerReply =
  | { type: 'progress'; id: number; policy: string; events: number }
  | { type: 'done'; id: number; results: BatchPolicyResult[] }
  | { type: 'cancelled'; id: number }
  | { type: 'error'; id: number; message: string };

const CHUNK = 500;
let cancelled = new Set<number>();
const post = (reply: WorkerReply) => postMessage(reply);
const pause = () => new Promise(resolve => setTimeout(resolve, 0));

async function run(id: number, params: BatchParams) {
  const results: BatchPolicyResult[] = [];
  for (const policy of BATCH_POLICIES) {
    const sim = createBatchSimulation(params, policy);
    while (!sim.advance(CHUNK)) {
      post({ type: 'progress', id, policy, events: sim.events() });
      await pause(); // lets a 'cancel' message arrive
      if (cancelled.has(id)) { post({ type: 'cancelled', id }); return; }
    }
    results.push(sim.result());
  }
  post({ type: 'done', id, results });
}

addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;
  if (message.type === 'cancel') { cancelled.add(message.id); return; }
  cancelled = new Set();
  run(message.id, message.params).catch(error => post({ type: 'error', id: message.id, message: error instanceof Error ? error.message : String(error) }));
});
