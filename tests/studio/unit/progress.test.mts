import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeChallenge, emptyProgress, exportProgress, importProgress, MAX_SCENARIOS_PER_EXPERIMENT, parseProgress,
  PROGRESS_STORAGE_KEY, removeScenario, returnContext, saveScenario, scenarioProblem } from '@agenticed/experiment-registry/progress';
import { crossLabLinks, experiments, labs } from '@agenticed/experiment-registry';

const now = new Date('2026-12-03T12:00:00Z');
const softmaxParams = { scores: [1, 2, 3] };

test('storage key is Studio-namespaced and versioned, separate from Academy keys', () => {
  assert.equal(PROGRESS_STORAGE_KEY, 'agenticed:studio:conceptlab:v1');
});

test('save, restore after a round trip, cap per experiment and remove', () => {
  let state = emptyProgress();
  state = saveScenario(state, 'scores-to-probabilities', 'Leader', softmaxParams, now, 's1');
  state = saveScenario(state, 'embedding-similarity', 'Cats', { a: 'cat-sun', b: 'kitten-window', normalize: true }, now, 'e1');
  const reread = parseProgress(JSON.stringify(state));
  assert.equal(reread.problem, null);
  assert.deepEqual(reread.state, state);
  for (let i = 0; i < MAX_SCENARIOS_PER_EXPERIMENT + 3; i += 1) state = saveScenario(state, 'scores-to-probabilities', `n${i}`, softmaxParams, now, `x${i}`);
  assert.equal(state.scenarios.filter(item => item.experimentId === 'scores-to-probabilities').length, MAX_SCENARIOS_PER_EXPERIMENT);
  assert.equal(state.scenarios.filter(item => item.experimentId === 'embedding-similarity').length, 1);
  assert.equal(removeScenario(state, 'e1').scenarios.some(item => item.id === 'e1'), false);
});

test('invalid parameters cannot be saved', () => {
  assert.throws(() => saveScenario(emptyProgress(), 'scores-to-probabilities', 'Bad', { scores: [99, 0, 0] }, now, 'b1'));
  assert.throws(() => saveScenario(emptyProgress(), 'scores-to-probabilities', '', softmaxParams, now, 'b2'));
});

test('corrupt or foreign stored data is ignored with a message, and stale scenarios are dropped', () => {
  assert.deepEqual(parseProgress(null), { state: emptyProgress(), problem: null });
  assert.match(parseProgress('{not json').problem!, /unreadable/);
  assert.match(parseProgress('{"format":"other","version":1}').problem!, /not recognised/);
  const stale = { ...emptyProgress(), scenarios: [{ id: 'old', experimentId: 'scores-to-probabilities', experimentVersion: '0.9.0', name: 'Old', savedAt: 'x', parameters: softmaxParams }] };
  assert.equal(parseProgress(JSON.stringify(stale)).state.scenarios.length, 0);
  assert.match(scenarioProblem(stale.scenarios[0] as never)!, /version 0\.9\.0/);
});

test('export then import restores scenarios and challenges without duplicates', () => {
  let state = saveScenario(emptyProgress(), 'decoding-sampling', 'Top-k', { tokens: ['a', 'b'], logits: [1, 0], temperature: 1, topK: 1, topP: 1, seed: 1, draws: 10 }, now, 'd1');
  state = completeChallenge(state, 'attention-qkv', now);
  const file = exportProgress(state, now);
  const fresh = importProgress(emptyProgress(), file);
  assert.equal(fresh.error, null);
  assert.equal(fresh.imported, 1);
  assert.deepEqual(fresh.state.scenarios, state.scenarios);
  assert.deepEqual(fresh.state.challenges, state.challenges);
  const again = importProgress(fresh.state, file);
  assert.equal(again.imported, 0);
  assert.equal(again.skipped, 1);
});

test('imports reject wrong files and skip stale or invalid scenarios', () => {
  const base = emptyProgress();
  assert.match(importProgress(base, 'not json').error!, /not valid JSON/);
  assert.match(importProgress(base, JSON.stringify({ format: 'something-else', version: 1 })).error!, /not a ConceptLab export/);
  assert.match(importProgress(base, JSON.stringify({ format: 'agenticed-studio-conceptlab', version: 2, scenarios: [], challenges: {} })).error!, /version 2/);
  assert.match(importProgress(base, 'x'.repeat(200_001)).error!, /too large/);
  const mixed = { format: 'agenticed-studio-conceptlab', version: 1, challenges: { 'not-an-experiment': { completedAt: 'x' } }, scenarios: [
    { id: 'ok', experimentId: 'scores-to-probabilities', experimentVersion: '1.0.0', name: 'Fine', savedAt: 'x', parameters: softmaxParams },
    { id: 'stale', experimentId: 'scores-to-probabilities', experimentVersion: '0.1.0', name: 'Old', savedAt: 'x', parameters: softmaxParams },
    { id: 'bad', experimentId: 'scores-to-probabilities', experimentVersion: '1.0.0', name: 'Bad', savedAt: 'x', parameters: { scores: ['x'] } },
    { id: 'ghost', experimentId: 'no-such-experiment', experimentVersion: '1.0.0', name: 'Ghost', savedAt: 'x', parameters: {} }] };
  const result = importProgress(base, JSON.stringify(mixed));
  assert.equal(result.error, null);
  assert.equal(result.imported, 1);
  assert.equal(result.skipped, 3);
  assert.deepEqual(result.state.challenges, {});
});

test('challenge completion is recorded once', () => {
  const first = completeChallenge(emptyProgress(), 'tokenizer-comparison', now);
  assert.equal(completeChallenge(first, 'tokenizer-comparison', new Date('2030-01-01')).challenges['tokenizer-comparison'].completedAt, now.toISOString());
});

test('return context accepts only registered experiment IDs and never echoes other text', () => {
  assert.deepEqual(returnContext('?from=attention-qkv'), { id: 'attention-qkv', title: 'Attention, step by step', route: '/studio/conceptlab/attention/' });
  assert.equal(returnContext('?from=<script>'), null);
  assert.equal(returnContext('?text=my+private+notes'), null);
  assert.equal(returnContext(''), null);
});

test('cross-lab links point only at existing labs and registered experiments', () => {
  for (const [id, link] of Object.entries(crossLabLinks)) {
    assert.ok(experiments.some(item => item.id === id));
    assert.ok(labs.some(lab => lab.id === link!.lab));
  }
});
