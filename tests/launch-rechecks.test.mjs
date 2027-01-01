import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyLaunch } from '../adapters/openfour-launch.mjs';
import { simulate } from '../scripts/flap-round.mjs';

const load = name => JSON.parse(readFileSync(new URL('../evidence/' + name + '.json', import.meta.url)));

test('Both finalized MORE observations exclude the synthetic supply from the real allocation', () => {
  const first = load('openfour-launch');
  const later = load('openfour-recheck');
  assert.ok(later.finalized.number > first.finalized.number);
  assert.notEqual(later.finalized.hash, first.finalized.hash);
  assert.deepEqual(later.reference, first.reference);
  for (const record of [first, later]) {
    const decision = verifyLaunch(record);
    assert.deepEqual(decision, record.verified);
    assert.equal(decision.phase, 'Migrated');
    assert.equal(decision.canAllocate, false);
    assert.equal(decision.inventoryCheck.supply, '0');
    assert.equal(decision.inventoryCheck.allocated, '0');
    assert.equal(decision.syntheticOnly.supply, '2500000000000000000');
    assert.notEqual(decision.syntheticOnly.roundId, decision.inventoryCheck.roundId);
  }
});

test('The SHLD factory stayed disabled across two observations, even with a valid local commitment', () => {
  const first = load('flap-round');
  const later = load('flap-recheck');
  assert.ok(later.state.block > first.state.block);
  assert.notEqual(later.state.blockHash, first.state.blockHash);
  assert.equal(later.chainId, 97);
  assert.equal(later.portal, first.portal);
  assert.deepEqual(later.externalCreation, first.externalCreation);
  assert.equal(later.externalCreation.thirdParty, true);
  assert.equal(later.state.registeredFactory, later.externalCreation.factory);
  assert.deepEqual(later.state.terms, first.state.terms);
  for (const { state, local, externalCreation } of [first, later]) {
    assert.equal(state.enabled, false);
    assert.equal(state.descriptionMatchesEventTerms, true);
    assert.equal(externalCreation.calldataHash, local.previewCalldataHash);
    const replay = simulate('0x0102', state.terms.targetRaise);
    assert.equal(replay.commitment, local.commitment);
    assert.equal(replay.validAccepted, true);
    assert.equal(replay.changedAmountRejected, true);
    assert.equal(replay.repeatRejected, true);
    assert.equal(local.txHash, null);
    assert.equal(local.simulated, true);
  }
});
