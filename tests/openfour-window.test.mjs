import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { possibleCreation, reviewWindow } from '../scripts/openfour-window.mjs';

const sample = JSON.parse(readFileSync(new URL('../evidence/openfour-window.json', import.meta.url)));
function reject(change) {
  const s = structuredClone(sample);
  change(s);
  assert.throws(() => reviewWindow(s), assert.AssertionError);
}

test('The historical creation passes the filter and all 32 sampled headers exclude its event topic', () => {
  const result = reviewWindow();
  assert.ok(possibleCreation(sample.control.logsBloom));
  assert.deepEqual(result.window.possibleBlocks, []);
  assert.equal(result.window.blocks, 32);
  assert.equal(result.window.from, 151662623);
  assert.equal(result.window.to, 151662654);
  assert.equal(result.publicList.rows, 30);
  assert.equal(result.publicList.chain97Identified, false);
  assert.equal(result.activeParticipationVerified, false);
});

test('A possible bloom match remains inconclusive and cannot verify a sale', () => {
  const s = structuredClone(sample);
  s.headers[0].logsBloom = '0x' + 'ff'.repeat(256);
  const result = reviewWindow(s);
  assert.deepEqual(result.window.possibleBlocks, [151662623]);
  assert.equal(result.activeParticipationVerified, false);
  for (const bit of [107, 1281, 977]) {
    const missing = BigInt(sample.control.logsBloom) & ~(1n << BigInt(bit));
    assert.equal(possibleCreation('0x' + missing.toString(16).padStart(512, '0')), false);
  }
});

test('Reject broken header links, insufficient scope, wrong chain and changed control', () => {
  reject(s => s.chain = '0x38');
  reject(s => s.headers.shift());
  reject(s => s.headers[1].parentHash = s.control.hash);
  reject(s => s.headers[9].number++);
  reject(s => s.headers[2].logsBloom = '0x00');
  reject(s => s.control.logsBloom = '0x' + '00'.repeat(256));
  reject(s => s.topic = s.finalized.hash);
});

test('The saved list has a fixed scope and no chain 97 attribution', () => {
  reject(s => s.list.records.pop());
  reject(s => s.list.query.pageIndex = 2);
  reject(s => s.list.records[0].chainId = 97);
  reject(s => s.list.records[1].networkCode = 97);
  reject(s => s.list.status = 403);
});

test('The MORE quote target equals totalRaised and the migrated vault has no sale inventory', () => {
  const { thirdParty: v } = reviewWindow();
  assert.equal(v.raisedQuoteUnits, '4000000000000000000');
  assert.equal(v.targetQuoteUnits, v.raisedQuoteUnits);
  assert.equal(v.soldTokenUnits, '800000000000000000000000');
  assert.equal(v.remainingTokenUnits, '0');
  assert.equal(v.requiredBid, null);
  assert.equal(v.deadlineUtc, null);
  assert.equal(v.permissionVerified, false);
  reject(s => s.reads[0].to = s.reads[0].result);
  reject(s => s.reads[1].data = s.reads[2].data);
  for (const i of sample.reads.keys()) {
    reject(s => s.reads[i].result = '0x' + 'ff'.repeat(32));
  }
});
