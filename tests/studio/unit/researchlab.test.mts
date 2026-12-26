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

import { pairedAnalysis, retrievalCheck } from '../../../apps/studio/src/labs/researchlab/experiment.ts';
import { wordFile } from '../../../apps/studio/src/labs/researchlab/conference.ts';
import { unzipSync, strFromU8 } from 'fflate';

test('paired analysis rejects duplicate units of observation and inconsistent measurement units', () => {
  const head = 'id,baseline,candidate,unit\na,1,2,ms\n';
  assert.match(pairedAnalysis(head+'b,2,5,ms'), /2 ms with standard error 1 ms/);
  assert.throws(() => pairedAnalysis(head+'a,2,5,ms'));
  assert.throws(() => pairedAnalysis(head+'b,2,5,kg'));
  assert.throws(() => pairedAnalysis(head+'b,=1,5,ms'));
});
test('retrieval uses fractional ties and skips missing abstracts', () => {
  const a = {title:'Shared',abstract:'Shared'};
  assert.equal(retrievalCheck([a]),null);
  assert.equal(retrievalCheck([a,a,{title:'Blank',abstract:''}])?.accuracy,.5);
  assert.equal(retrievalCheck([a,{title:'Other',abstract:'Other'}])?.accuracy,1);
});
test('Word uses two columns and excludes review notes', () => {
  const files = unzipSync(wordFile({Title:'A & B',Abstract:'<draft>',Conclusion:'Text','Author review':'Private'}));
  const xml = strFromU8(files['word/document.xml']);
  assert.match(xml,/w:cols w:num="2"/);
  assert.match(xml,/A &amp; B/);
  assert.match(xml,/&lt;draft&gt;/);
  assert.doesNotMatch(xml,/Private/);
});
