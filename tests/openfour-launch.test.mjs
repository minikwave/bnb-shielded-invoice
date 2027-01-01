import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { observeLaunch, verifyLaunch } from '../adapters/openfour-launch.mjs';

const record = JSON.parse(readFileSync(new URL('../evidence/openfour-launch.json', import.meta.url)));

test('MORE event, runtime and terminal vault reproduce a zero-inventory decision', () => {
  const output = verifyLaunch(record);
  assert.deepEqual(output, record.verified);
  assert.equal(output.canAllocate, false);
  assert.equal(output.inventoryCheck.allocated, '0');
  assert.equal(output.inventoryCheck.supply, '0');
  assert.notEqual(output.syntheticOnly.bid2Allocation, '0');
  assert.equal(output.syntheticOnly.changedBid2Allocation, '0');
  assert.notEqual(output.syntheticOnly.roundId, output.inventoryCheck.roundId);
});

test('An incorrect event, proxy, token configuration or inventory fails the cross-check', () => {
  for (const mutate of [
    x => x.event.emitter = x.official.core,
    x => x.event.topic = x.event.dataHash,
    x => x.implementations[1] = x.implementations[2],
    x => x.runtime.linkedCore = x.official.core,
    x => x.runtime.createBlock++,
    x => x.runtime.fields.vault = x.reference.token,
    x => x.runtime.fields.presetId = '7',
    x => x.runtime.paused = true,
    x => x.vault.vaultToken = x.reference.core,
    x => x.vault.sold = '1',
    x => x.vault.phase = 1,
    x => x.vault.remaining = '1',
  ]) {
    const copy = structuredClone(record);
    mutate(copy);
    assert.throws(() => verifyLaunch(copy));
  }
});

test('Different launch data yields a different bid commitment in the local study', () => {
  const copy = structuredClone(record);
  copy.event.dataHash = '0x' + 'ab'.repeat(32);
  assert.notEqual(verifyLaunch(copy).syntheticOnly.bid2Commitment,
    record.verified.syntheticOnly.bid2Commitment);
});

test('Missing or unsuccessful public creation receipts stop before state queries', async () => {
  for (const receipt of [{ status: '0x0' },
    { status: '0x1', transactionHash: record.reference.creationTx, logs: [] }]) {
    let reads = 0;
    await assert.rejects(observeLaunch(async () => {
      reads++;
      return ['0x61', {}, receipt];
    }));
    assert.equal(reads, 1);
  }
});
