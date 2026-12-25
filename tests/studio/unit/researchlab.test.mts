import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draft, example } from '../../../apps/studio/src/labs/researchlab/paper.ts';

test('proposal preserves gaps and illustrative status across exports', () => {
  const paper = draft(example, true);
  assert.match(paper.text, /## Results\n\n\[Needed:/);
  assert.match(JSON.parse(paper.brief).status, /Illustrative/);
  assert.ok(paper.missing.includes('references'));
});
test('unverified results do not become abstract findings', () => {
  const paper = draft({ results: '99 percent', title: '   ' }, false);
  assert.doesNotMatch(paper.text.split('## Introduction')[0], /99 percent/);
  assert.ok(paper.missing.includes('title'));
  assert.equal(JSON.parse(paper.brief).notes.results, '99 percent');
});
