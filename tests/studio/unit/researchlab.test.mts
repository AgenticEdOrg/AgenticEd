import { test } from 'node:test';
import assert from 'node:assert/strict';
import { proposal, example } from '../../../apps/studio/src/labs/researchlab/paper.ts';

test('one statement yields a proposal without claiming evidence', () => {
  const paper = proposal(example);
  assert.ok(paper.Abstract.includes(example));
  assert.match(paper['Results and analysis plan'], /No measurements/);
  assert.match(paper.References, /No sources/);
  assert.ok(paper.Conclusion);
});
test('evaluation follows the problem domain', () => {
  assert.match(proposal('Reduce latency')['Evaluation design'], /milliseconds/);
  assert.match(proposal('Help students learn')['Evaluation design'], /assessment score/);
});
