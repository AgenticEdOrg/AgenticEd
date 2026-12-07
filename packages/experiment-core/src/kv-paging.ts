import { z } from 'zod';
import { boundedInt, kvBytes } from './memory.ts';
import { randomInt, seededRandom } from './random.ts';

export const pagingLimits = {
  seed: { minimum: 0, maximum: 4_294_967_295, unit: 'seed' },
  requestCount: { minimum: 1, maximum: 12, unit: 'requests' },
  maxPromptTokens: { minimum: 0, maximum: 1024, unit: 'tokens' },
  maxOutputTokens: { minimum: 0, maximum: 512, unit: 'tokens' },
  arrivalSpread: { minimum: 0, maximum: 100, unit: 'steps' },
  blockSize: { minimum: 1, maximum: 256, unit: 'tokens per block' },
  capacityBlocks: { minimum: 1, maximum: 512, unit: 'blocks' },
  layers: { minimum: 1, maximum: 1000, unit: 'layers' },
  attentionHeads: { minimum: 1, maximum: 1024, unit: 'heads' },
  gqaKvHeads: { minimum: 1, maximum: 1024, unit: 'heads' },
  headDim: { minimum: 1, maximum: 4096, unit: 'elements' },
  bytesPerElement: { minimum: 1, maximum: 4, unit: 'bytes' }
} as const;
/** Hard stop so a run can never loop forever. */
export const MAX_PAGING_STEPS = 8000;

const RequestSpecSchema = z.strictObject({
  arrivalStep: z.number().int().min(0).max(pagingLimits.arrivalSpread.maximum),
  promptTokens: z.number().int().min(0).max(pagingLimits.maxPromptTokens.maximum),
  outputTokens: z.number().int().min(0).max(pagingLimits.maxOutputTokens.maximum)
});
export type RequestSpec = z.infer<typeof RequestSpecSchema>;

export const PagingInputSchema = z.strictObject({
  seed: boundedInt(pagingLimits.seed),
  requestCount: boundedInt(pagingLimits.requestCount),
  maxPromptTokens: boundedInt(pagingLimits.maxPromptTokens),
  maxOutputTokens: boundedInt(pagingLimits.maxOutputTokens),
  arrivalSpread: boundedInt(pagingLimits.arrivalSpread),
  blockSize: boundedInt(pagingLimits.blockSize),
  capacityBlocks: boundedInt(pagingLimits.capacityBlocks),
  layers: boundedInt(pagingLimits.layers),
  attentionHeads: boundedInt(pagingLimits.attentionHeads),
  gqaKvHeads: boundedInt(pagingLimits.gqaKvHeads),
  headDim: boundedInt(pagingLimits.headDim),
  bytesPerElement: z.union([z.literal(1), z.literal(2), z.literal(4)]),
  /** Optional fixed workload; when present it replaces the seeded one. */
  requests: z.array(RequestSpecSchema).min(1).max(pagingLimits.requestCount.maximum).optional()
}).superRefine((input, context) => {
  if (input.attentionHeads % input.gqaKvHeads !== 0) {
    context.addIssue({ code: 'custom', path: ['gqaKvHeads'], message: 'Attention heads must divide evenly by GQA KV heads.' });
  }
});
export type PagingInput = z.infer<typeof PagingInputSchema>;

export type RequestStatus = 'not arrived' | 'waiting' | 'running' | 'finished' | 'rejected';
export type PagedRequest = RequestSpec & { id: string; status: RequestStatus; tokens: number; blocks: readonly number[]; finishedStep: number | null;
  /** True once a finished request has returned its blocks and its reservation. */
  released: boolean };
export type PagingState = {
  step: number; blockSize: number; capacityBlocks: number;
  requests: readonly PagedRequest[];
  /** Blocks promised to admitted requests for their whole lifetime (worst case). */
  reservedBlocks: number;
  done: boolean; capped: boolean;
};

/** Requests generated from the seed: arrival step, prompt length and output length. */
export function generateRequests(input: PagingInput): RequestSpec[] {
  if (input.requests) return input.requests.map(request => ({ ...request }));
  const random = seededRandom(input.seed);
  return Array.from({ length: input.requestCount }, () => ({
    arrivalStep: randomInt(random, 0, input.arrivalSpread),
    promptTokens: randomInt(random, 0, input.maxPromptTokens),
    outputTokens: randomInt(random, 0, input.maxOutputTokens)
  }));
}

export const blocksFor = (tokens: number, blockSize: number) => Math.ceil(tokens / blockSize);
const worstCaseBlocks = (request: RequestSpec, blockSize: number) => blocksFor(request.promptTokens + request.outputTokens, blockSize);
const requestName = (index: number) => String.fromCharCode(65 + index);

export function createPagingState(input: unknown): PagingState {
  const p = PagingInputSchema.parse(input);
  const requests = generateRequests(p).map((spec, i) => ({ ...spec, id: requestName(i), status: 'not arrived' as const, tokens: 0, blocks: [], finishedStep: null, released: false }));
  return { step: 0, blockSize: p.blockSize, capacityBlocks: p.capacityBlocks, requests, reservedBlocks: 0, done: false, capped: false };
}

/**
 * One step, in this order:
 * 1. free the blocks of requests that finished in an earlier step;
 * 2. every running request adds one token, taking a new block only when its last one is full;
 * 3. arriving requests join the queue, or are rejected if they could never fit;
 * 4. queued requests are admitted first-come-first-served while their worst case fits.
 * An admitted request writes its whole prompt at once (prefill) and starts adding tokens next step.
 */
export function advancePaging(state: PagingState): PagingState {
  if (state.done) return state;
  const s = state.step;
  const free = new Set(Array.from({ length: state.capacityBlocks }, (_, i) => i));
  const requests = state.requests.map(request => ({ ...request, blocks: [...request.blocks] }));
  let reserved = state.reservedBlocks;
  for (const request of requests) request.blocks.forEach(block => free.delete(block));
  const take = () => { const block = Math.min(...free); free.delete(block); return block; };
  for (const request of requests) {
    if (request.status === 'finished' && !request.released && request.finishedStep! < s) {
      request.blocks.forEach(block => free.add(block));
      request.blocks = [];
      request.released = true;
      reserved -= worstCaseBlocks(request, state.blockSize);
    }
  }
  for (const request of requests) {
    if (request.status !== 'running') continue;
    request.tokens += 1;
    if (request.tokens > request.blocks.length * state.blockSize) request.blocks.push(take());
    if (request.tokens === request.promptTokens + request.outputTokens) { request.status = 'finished'; request.finishedStep = s; }
  }
  for (const request of requests) {
    if (request.status !== 'not arrived' || request.arrivalStep !== s) continue;
    request.status = worstCaseBlocks(request, state.blockSize) > state.capacityBlocks ? 'rejected' : 'waiting';
  }
  // Queue order: earlier arrival first; ties keep request order (A before B).
  const queue = requests.filter(request => request.status === 'waiting').sort((a, b) => a.arrivalStep - b.arrivalStep);
  for (const request of queue) {
    const need = worstCaseBlocks(request, state.blockSize);
    if (reserved + need > state.capacityBlocks) break; // strict first-come-first-served: later requests wait too
    reserved += need;
    request.tokens = request.promptTokens;
    request.blocks = Array.from({ length: blocksFor(request.promptTokens, state.blockSize) }, take);
    if (request.outputTokens === 0) { request.status = 'finished'; request.finishedStep = s; }
    else request.status = 'running';
  }
  const settled = requests.every(request => (request.status === 'finished' && request.released) || request.status === 'rejected');
  const step = s + 1;
  return { ...state, step, requests, reservedBlocks: reserved, done: settled || step >= MAX_PAGING_STEPS, capped: !settled && step >= MAX_PAGING_STEPS };
}

export type PagingTotals = { logicalTokens: number; allocatedTokens: number; unusedTokens: number; usedBlocks: number; freeBlocks: number };
/** Paged allocation: allocated = sum(ceil(tokens / block size) * block size). */
export function pagingTotals(state: PagingState): PagingTotals {
  const logicalTokens = state.requests.reduce((sum, request) => sum + (request.blocks.length > 0 ? request.tokens : 0), 0);
  const usedBlocks = state.requests.reduce((sum, request) => sum + request.blocks.length, 0);
  const allocatedTokens = usedBlocks * state.blockSize;
  return { logicalTokens, allocatedTokens, unusedTokens: allocatedTokens - logicalTokens, usedBlocks, freeBlocks: state.capacityBlocks - usedBlocks };
}

/** Bytes for the same tokens under three ways of sharing KV heads. */
export function headComparison(input: Pick<PagingInput, 'layers' | 'attentionHeads' | 'gqaKvHeads' | 'headDim' | 'bytesPerElement'>, tokens: number) {
  return ([['MHA', input.attentionHeads], ['GQA', input.gqaKvHeads], ['MQA', 1]] as const).map(([name, kvHeads]) => ({
    name, kvHeads, bytes: kvBytes({ layers: input.layers, kvHeads, headDim: input.headDim, cachedTokens: tokens, bytesPerElement: input.bytesPerElement })
  }));
}

const count = z.number().int().min(0);
/** Result contract for one paging step: every block is owned at most once and never beyond the pool. */
export const PagingStateSchema = z.object({
  step: count, blockSize: z.number().int().min(1), capacityBlocks: count, reservedBlocks: count, done: z.boolean(), capped: z.boolean(),
  requests: z.array(z.object({
    id: z.string(), status: z.enum(['not arrived', 'waiting', 'running', 'finished', 'rejected']), tokens: count,
    blocks: z.array(count), finishedStep: count.nullable(), released: z.boolean()
  }))
}).refine(state => {
  const owned = state.requests.flatMap(request => request.blocks);
  return new Set(owned).size === owned.length && owned.every(block => block < state.capacityBlocks);
}, 'Blocks must be owned at most once and lie inside the pool.');
