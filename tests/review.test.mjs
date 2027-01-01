import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildCases,serialize} from '../scripts/build-review.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const load = name => JSON.parse(read('evidence/'+name+'.json'));

test('the offline review matches the captures, with traceable sources for each decision',()=>{
  const groups = buildCases();
  assert.equal(serialize(groups), read('review/cases.js'));
  assert.deepEqual(groups.map(g=>g.id), ['bids','inventory','flap','openbell','testnet']);
  assert.equal(groups.flatMap(g=>g.cases).length,13);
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

test('OpenBell replay pairs six guest receipts with their steps and distinguishes local fill evidence', () => {
  const guest = load('openbell-guest');
  const group = buildCases().find(g => g.id === 'openbell');
  const [item] = group.cases;
  assert.match(group.intro, /third-party practice auction/);
  assert.match(item.why, /Only the local guest session/);
  assert.equal(item.measure, 'Order 0 · Batch 1');
  assert.equal(item.verdict, 'Claim recorded');
  assert.deepEqual(item.steps.map(step => step[2].length), [2, 2, 2]);
  const links = item.steps.flatMap(step => step[2].map(tx => tx.url));
  assert.deepEqual(links, guest.publicVerification.evidence.map(tx => 'https://testnet.bscscan.com/tx/' + tx.txHash));
  assert.match(read('demo/index.html'), /review\/index\.html#openbell/);
  assert.ok(read('demo/index.html').includes(links.at(-1)));
});

test('testnet review links both transactions, the timestamp readback and the public JSON', () => {
  const record = load('anchor-testnet');
  const group = buildCases().find(g => g.id === 'testnet');
  assert.deepEqual(group.contract, {address:record.contract, url:record.contractUrl});
  assert.equal(group.files[0][1], 'anchor-testnet');
  const [item] = group.cases;
  assert.deepEqual(item.steps.flatMap(([, , links = []]) => links.map(t => t.url)),
    [record.deployment.txUrl, record.anchor.txUrl]);
  assert.ok(item.steps[2][1].includes(String(record.anchoredAt)));
  assert.equal(item.measure, '31 Dec 2026 · 18:35:34 UTC');
  assert.match(group.boundary, /six Four\.meme bids are simulated/);
  assert.match(group.boundary, /third-party/);
});

test('a changed timestamp, destination, finality or RPC mismatch blocks the review', () => {
  for (const change of [
    r => r.anchoredAt++, r => r.anchor.txUrl = r.deployment.txUrl,
    r => r.finalized = r.anchor.block - 1, r => r.bothRpcResultsEqual = false,
    r => r.criteriaHash = r.receiptHash,
  ]) {
    assert.throws(() => buildCases(name => {
      const record = load(name);
      if (name === 'anchor-testnet') change(record);
      return record;
    }), assert.AssertionError);
  }
});

test('a changed decision in the stored evidence blocks rebuilding the review',()=>{
  assert.throws(()=>buildCases(name=>{
    const blob = load(name);
    if (name === 'openfour-evm') blob.synthetic.changedRevealRejected = false;
    return blob;
  }),assert.AssertionError);
});
