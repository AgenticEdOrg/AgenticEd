import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advancePaging, createPagingState, pagingTotals, headComparison, generateRequests, seededRandom, PagingInputSchema, MAX_PAGING_STEPS } from '@agenticed/experiment-core';
import type { PagingState } from '@agenticed/experiment-core';
import { pagingExperiment } from '@agenticed/experiment-registry';

const base = pagingExperiment.defaultParameters;
const runAll = (input: unknown) => { const states: PagingState[] = [createPagingState(input)]; while (!states.at(-1)!.done) states.push(advancePaging(states.at(-1)!)); return states; };

test('paging: seeded generator replays exactly and stays in [0, 1)', () => {
  const a = seededRandom(42), b = seededRandom(42), c = seededRandom(43);
  const first = Array.from({ length: 1000 }, a);
  assert.deepEqual(first, Array.from({ length: 1000 }, b));
  assert.notDeepEqual(first.slice(0, 5), Array.from({ length: 5 }, c));
  assert.ok(first.every(value => value >= 0 && value < 1));
  assert.deepEqual(generateRequests(PagingInputSchema.parse(base)), generateRequests(PagingInputSchema.parse(base)));
});

test('paging: hand-worked trace with partial blocks, a zero-output request and a rejection', () => {
  // Block size 4, 4 blocks. A: prompt 5, output 2 (needs 2 blocks). B: prompt 3, output 0 (1 block).
  // C needs ceil(21/4) = 6 blocks, more than the pool, so it is rejected when it arrives.
  const states = runAll({ ...base, blockSize: 4, capacityBlocks: 4, requests: [
    { arrivalStep: 0, promptTokens: 5, outputTokens: 2 }, { arrivalStep: 0, promptTokens: 3, outputTokens: 0 }, { arrivalStep: 1, promptTokens: 1, outputTokens: 20 }] });
  const [, s0, s1, s2, s3] = states;
  assert.deepEqual(s0.requests.map(r => [r.status, r.tokens, r.blocks]), [['running', 5, [0, 1]], ['finished', 3, [2]], ['not arrived', 0, []]]);
  assert.deepEqual(pagingTotals(s0), { logicalTokens: 8, allocatedTokens: 12, unusedTokens: 4, usedBlocks: 3, freeBlocks: 1 });
  assert.deepEqual(s1.requests.map(r => [r.status, r.tokens, r.blocks]), [['running', 6, [0, 1]], ['finished', 3, []], ['rejected', 0, []]]);
  assert.equal(s2.requests[0].status, 'finished');
  assert.equal(s2.requests[0].tokens, 7);
  assert.ok(s3.done && !s3.capped);
  assert.deepEqual(pagingTotals(s3), { logicalTokens: 0, allocatedTokens: 0, unusedTokens: 0, usedBlocks: 0, freeBlocks: 4 });
  assert.equal(states.length, 5);
});

test('paging: contract sum(ceil(tokens / block) * block) for 0, 1, 16 and 17 tokens', () => {
  const state = createPagingState({ ...base, blockSize: 16, capacityBlocks: 10, requests: [0, 1, 16, 17].map(promptTokens => ({ arrivalStep: 0, promptTokens, outputTokens: 1 })) });
  assert.deepEqual(pagingTotals(advancePaging(state)), { logicalTokens: 34, allocatedTokens: 64, unusedTokens: 30, usedBlocks: 4, freeBlocks: 6 });
});

test('paging: a zero-token request finishes and releases its reservation', () => {
  const states = runAll({ ...base, blockSize: 4, capacityBlocks: 1, requests: [{ arrivalStep: 0, promptTokens: 0, outputTokens: 0 }, { arrivalStep: 0, promptTokens: 4, outputTokens: 0 }] });
  assert.ok(states.at(-1)!.requests.every(r => r.status === 'finished'));
  assert.equal(states.at(-1)!.reservedBlocks, 0);
});

test('paging: allocation invariants hold at every step for 60 seeds', () => {
  for (let seed = 0; seed < 60; seed++) {
    const states = runAll({ ...base, seed, requestCount: 12, blockSize: 1 + seed % 32, capacityBlocks: 8 + seed });
    for (const state of states) {
      const owned = state.requests.flatMap(r => r.blocks);
      assert.equal(new Set(owned).size, owned.length, 'a block has two owners');
      assert.ok(owned.every(block => block >= 0 && block < state.capacityBlocks));
      const totals = pagingTotals(state);
      assert.equal(totals.usedBlocks + totals.freeBlocks, state.capacityBlocks);
      assert.ok(state.reservedBlocks <= state.capacityBlocks && totals.usedBlocks <= state.reservedBlocks);
      for (const r of state.requests) if (r.blocks.length) assert.equal(r.blocks.length, Math.ceil(r.tokens / state.blockSize));
    }
    const last = states.at(-1)!;
    assert.ok(!last.capped && last.step < MAX_PAGING_STEPS);
    assert.equal(last.requests.filter(r => r.status === 'finished' || r.status === 'rejected').length, last.requests.length);
  }
});

test('paging: first-come-first-served admission makes later requests wait', () => {
  const states = runAll({ ...base, blockSize: 2, capacityBlocks: 2, requests: [{ arrivalStep: 1, promptTokens: 2, outputTokens: 2 }, { arrivalStep: 0, promptTokens: 2, outputTokens: 2 }] });
  assert.equal(states[1].requests[1].status, 'running');
  assert.equal(states[2].requests[0].status, 'waiting');
});

test('paging: MHA, GQA and MQA bytes scale with KV heads', () => {
  const [mha, gqa, mqa] = headComparison({ layers: 32, attentionHeads: 32, gqaKvHeads: 8, headDim: 128, bytesPerElement: 2 }, 4096);
  assert.equal(gqa.bytes, 536_870_912);
  assert.equal(mha.bytes, gqa.bytes * 4);
  assert.equal(mqa.bytes, gqa.bytes / 8);
});

test('paging: rejects invalid inputs', () => {
  for (const change of [{ blockSize: 0 }, { capacityBlocks: 0 }, { requestCount: 13 }, { gqaKvHeads: 5 }, { bytesPerElement: 3 }, { seed: -1 }, { seed: 1.5 }, { requests: [] }, { extra: true }]) {
    assert.equal(PagingInputSchema.safeParse({ ...base, ...change }).success, false, JSON.stringify(change));
  }
});
