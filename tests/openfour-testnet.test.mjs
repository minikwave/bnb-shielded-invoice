import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { capture, replay } from '../adapters/openfour-testnet.mjs';

const load = file => JSON.parse(readFileSync(new URL('../' + file, import.meta.url)));
const record = load('evidence/openfour-testnet.json');
const sample = load('adapters/openfour.fixture.json');

test('OpenFour response bytes reproduce the recorded testnet configuration and local allocations', () => {
  const check = replay(record, sample);
  assert.deepEqual(check, record.verified);
  assert.equal(check.fixtureTokenExists, false);
  assert.equal(Object.keys(check.modules).length, 5);
  const { baseline, oneWeiChange } = check.localSimulation;
  assert.equal(baseline.valid, 6);
  assert.equal(oneWeiChange.valid, 5);
  assert.equal(oneWeiChange.bid2AllocationWei, '0');
});

test('OpenFour replay rejects incorrect registry, paused core, other preset and other chain', () => {
  for (const change of [
    r => r.calls[0].to = r.calls[1].to,
    r => r.calls[3].result = '0x' + '1'.padStart(64, '0'),
    r => r.calls[4].result = r.calls[4].result.replace('019dfab455ea', '019dfab455eb'),
    r => r.chainId = '0x38',
  ]) {
    const copy = structuredClone(record);
    change(copy);
    assert.throws(() => replay(copy, sample));
  }
});

test('OpenFour capture pins all reads to a single block and stops on a changed block hash', async () => {
  const calls = [...record.calls];
  const read = async (method, params) => {
    if (method === 'eth_chainId') return record.chainId;
    if (method === 'eth_getBlockByNumber') {
      if (params[0] === 'finalized') return record.block;
      assert.deepEqual(params, [record.block.number, false]);
      return { hash: '0x' + '00'.repeat(32) };
    }
    assert.equal(method, 'eth_call');
    const { to, data, result } = calls.shift();
    assert.deepEqual(params, [{ to, data }, record.block.number]);
    return result;
  };
  await assert.rejects(capture(sample, read), /Block changed/);
  assert.equal(calls.length, 0);
});

test('Changing the snapshot block changes the synthetic commitment domain', () => {
  const copy = structuredClone(record);
  copy.block.hash = '0x' + 'ab'.repeat(32);
  assert.notEqual(replay(copy, sample).localSimulation.roundId, record.verified.localSimulation.roundId);
});

test('the later block binds a new round to the same preset and rejects the same altered reveal', () => {
  const next = load('evidence/openfour-followup.json');
  const a = replay(record, sample);
  const b = replay(next, sample);
  assert.deepEqual(b, next.verified);
  assert.ok(b.blockNumber > a.blockNumber);
  for (const field of ['registry','core','presetId','modules']) assert.deepEqual(b[field], a[field]);
  assert.notEqual(b.localSimulation.roundId, a.localSimulation.roundId);
  assert.equal(b.localSimulation.baseline.valid, 6);
  assert.ok(BigInt(b.localSimulation.baseline.bid2AllocationWei) > 0n);
  assert.equal(b.localSimulation.oneWeiChange.valid, 5);
  assert.equal(b.localSimulation.oneWeiChange.bid2AllocationWei, '0');
});
