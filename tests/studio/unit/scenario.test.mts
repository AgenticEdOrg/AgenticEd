import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createScenario, serializeScenario, parseScenario, scenarioStorageKey, MAX_SCENARIO_BYTES, SCENARIO_STORAGE_PREFIX,
  estimateMemory, MemoryInputSchema, PagingInputSchema, QuantizationInputSchema, PrefillInputSchema, BatchingInputSchema, runBatching, z
} from '@agenticed/experiment-core';
import { memoryExperiment, pagingExperiment, quantizationExperiment, prefillExperiment, batchingExperiment } from '@agenticed/experiment-registry';

const pairs = [[memoryExperiment, MemoryInputSchema], [pagingExperiment, PagingInputSchema], [quantizationExperiment, QuantizationInputSchema],
  [prefillExperiment, PrefillInputSchema], [batchingExperiment, BatchingInputSchema]] as const;

// A version 1 file written out by hand. If the format changes, this old file must still load (or fail on purpose).
const memoryFileV1 = `{
  "format": "agenticed-studio-scenario", "formatVersion": 1, "experimentId": "gpu-memory", "experimentVersion": "1.0.0",
  "savedAt": "2026-12-04T10:00:00.000Z", "evidenceType": "illustrative", "units": "bytes",
  "parameters": { "parameterCount": 8000000000, "layers": 32, "attentionHeads": 32, "kvHeads": 8, "headDim": 128, "weightBits": 16,
    "activeRequests": 1, "cachedTokensPerRequest": 4096, "cacheBytesPerElement": 2, "quantizationMetadataBytes": 0, "runtimeOverheadBytes": 0, "budgetBytes": 0 },
  "summary": [["KV cache", "999 GiB (ignored on import)"]]
}`;

test('scenario: every InferenceLab default survives export and import unchanged', () => {
  for (const [experiment, schema] of pairs) {
    const text = serializeScenario(createScenario(experiment, experiment.defaultParameters, [['note', 'informational']], new Date('2026-12-04T00:00:00Z')));
    const back = parseScenario(text, experiment, schema as z.ZodType<unknown>);
    assert.ok(back.ok, experiment.id);
    if (back.ok) assert.deepEqual(back.parameters, schema.parse(experiment.defaultParameters), experiment.id);
  }
});

test('scenario: versioned replay of a hand-written v1 file recomputes the 512 MiB reference, ignoring the stored summary', () => {
  const back = parseScenario(memoryFileV1, memoryExperiment, MemoryInputSchema);
  assert.ok(back.ok);
  if (!back.ok) return;
  assert.equal(estimateMemory(back.parameters).kvBytes, 536_870_912);
  assert.equal(back.file.summary?.[0][1], '999 GiB (ignored on import)');
});

test('scenario: a batching file replays to the identical simulation', () => {
  const text = serializeScenario(createScenario(batchingExperiment, { ...batchingExperiment.defaultParameters, requestCount: 40 }));
  const back = parseScenario(text, batchingExperiment, BatchingInputSchema);
  assert.ok(back.ok);
  if (back.ok) assert.deepEqual(runBatching(back.parameters), runBatching({ ...batchingExperiment.defaultParameters, requestCount: 40 }));
});

test('scenario: invalid imports are refused with a reason and never throw', () => {
  const good = JSON.parse(memoryFileV1);
  const cases: [string, string][] = [
    ['x'.repeat(MAX_SCENARIO_BYTES + 1), 'larger than 64 KiB'],
    ['{ not json', 'not valid JSON'],
    ['null', 'Not an AgenticEd scenario file'],
    ['[]', 'Not an AgenticEd scenario file'],
    [JSON.stringify({ ...good, format: 'other' }), 'Not an AgenticEd scenario file'],
    [JSON.stringify({ ...good, formatVersion: 2 }), 'Not an AgenticEd scenario file'],
    [JSON.stringify({ ...good, extra: true }), 'Not an AgenticEd scenario file'],
    [JSON.stringify({ ...good, savedAt: 'yesterday' }), 'Not an AgenticEd scenario file'],
    [JSON.stringify({ ...good, experimentId: 'batching' }), 'for the "batching" experiment'],
    [JSON.stringify({ ...good, experimentVersion: '2.0.0' }), 'needs version 1.x'],
    [JSON.stringify({ ...good, parameters: { ...good.parameters, kvHeads: 5 } }), 'Inputs in the file are not valid'],
    [JSON.stringify({ ...good, parameters: { ...good.parameters, layers: -1 } }), 'Inputs in the file are not valid'],
    [JSON.stringify({ ...good, parameters: { ...good.parameters, layers: '32' } }), 'Inputs in the file are not valid'],
    [JSON.stringify({ ...good, parameters: { ...good.parameters, unknownField: 1 } }), 'Inputs in the file are not valid'],
    [memoryFileV1.replace('"parameters": {', '"parameters": { "__proto__": { "polluted": true },'), 'forbidden key']
  ];
  for (const [text, reason] of cases) {
    const result = parseScenario(text, memoryExperiment, MemoryInputSchema);
    assert.equal(result.ok, false, reason);
    if (!result.ok) assert.ok(result.error.includes(reason), `${reason} <- ${result.error}`);
  }
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test('scenario: exported files record units, version, evidence, execution mode and assumptions', () => {
  const file = createScenario(batchingExperiment, batchingExperiment.defaultParameters);
  assert.equal(file.executionMode, 'browser');
  assert.equal(file.evidenceType, 'simulated');
  assert.equal(file.experimentVersion, batchingExperiment.version);
  assert.deepEqual(file.assumptions, [...batchingExperiment.assumptions]);
  assert.equal(file.units, batchingExperiment.units);
  assert.equal(file.parameters.seed, 42);
});

test('scenario: a newer minor version of the same experiment still loads', () => {
  const back = parseScenario(memoryFileV1.replace('"1.0.0"', '"1.3.0"'), memoryExperiment, MemoryInputSchema);
  assert.ok(back.ok);
});

test('scenario: local storage keys use the reserved InferenceLab prefix (IL-D11)', () => {
  assert.equal(SCENARIO_STORAGE_PREFIX, 'agenticed:studio:inferencelab:');
  assert.equal(scenarioStorageKey('gpu-memory'), 'agenticed:studio:inferencelab:scenario:gpu-memory:v1');
});
