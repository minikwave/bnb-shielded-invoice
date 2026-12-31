import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCases,serialize} from '../scripts/build-review.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const load = name => JSON.parse(read('evidence/'+name+'.json'));

test('the offline review matches the captures, with traceable sources for each decision',()=>{
  const groups = buildCases();
  assert.equal(serialize(groups), read('review/cases.js'));
  assert.equal(groups.length,3);
  assert.equal(groups.flatMap(g=>g.cases).length,11);
  for (const group of groups) {
    for (const [,name] of group.files) {
      assert.match(name,/^[a-z0-9-]+$/);
      assert.ok(load(name));
    }
    for (const choice of group.cases) {
      assert.equal(choice.steps.length,3);
      assert.ok(choice.verdict && choice.why && choice.measure);
    }
  }
  assert.match(read('review/index.html'),/connect-src 'none'/);
  assert.doesNotMatch(read('review/review.js'),/fetch\(|innerHTML|XMLHttpRequest/);
});

test('a changed decision in the stored evidence blocks rebuilding the review',()=>{
  assert.throws(()=>buildCases(name=>{
    const blob = load(name);
    if (name === 'openfour-evm') blob.synthetic.changedRevealRejected = false;
    return blob;
  }),assert.AssertionError);
});
