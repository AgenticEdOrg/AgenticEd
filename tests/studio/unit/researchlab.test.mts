import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSources, topic } from '../../../apps/studio/src/labs/researchlab/paper.ts';

test('remove task language without choosing a subject area', () => {
  assert.equal(topic('I want to write agentic eval metrics for evaluating voice agents'), 'agentic evaluation metrics for evaluating voice agents');
  assert.equal(topic('Write a paper on tidal forces'), 'tidal forces');
  assert.equal(topic('How do multilingual readers switch scripts?'), 'How do multilingual readers switch scripts');
});
test('screen invalid and duplicate records', () => {
  const item = {DOI:'10.1234/abc', title:['Study'], abstract:'<p>Abstract</p>'};
  const rows = parseSources({message:{items:[null,item,item,{...item,DOI:'javascript:test'}]}});
  assert.equal(rows.length,1);
  assert.equal(rows[0].abstract.trim(),'Abstract');
});
