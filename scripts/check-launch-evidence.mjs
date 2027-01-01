// Offline coherence check for this review's seven captures. No RPC or wallet required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { replay } from './openfour-evm.mjs';

const read = name => JSON.parse(readFileSync(new URL('../evidence/' + name + '.json', import.meta.url)));
const hash = /^0x[0-9a-f]{64}$/;

function chronological(...blocks) {
  const seen = new Set();
  let prior = 0;
  for (const [height, id] of blocks) {
    assert.ok(Number.isSafeInteger(height) && height > prior, 'Expected ascending testnet blocks');
    assert.match(id, hash);
    assert.ok(!seen.has(id), 'One block hash was reused at different heights');
    seen.add(id);
    prior = height;
  }
}

function checkVault(before, probe, after, preset) {
  // Decode both raw EVM results and verify the Solidity source before using the summary.
  replay(probe);
  assert.equal(probe.mode, 'temporary contract creation eth_call');
  assert.equal(probe.blockUrl, 'https://testnet.bscscan.com/block/' + probe.finalized);
  assert.equal(preset.chainId, '0x61');
  assert.equal(preset.verified.blockNumber, Number(preset.block.number));
  assert.deepEqual(before.official, { core: preset.verified.core, registry: preset.verified.registry });
  for (const field of ['reference', 'event', 'official', 'verified'])
    assert.deepEqual(before[field], after[field], 'Different MORE ' + field);
  chronological([before.event.block, before.event.blockHash],
    [before.finalized.number, before.finalized.hash], [probe.finalized, probe.blockHash],
    [after.finalized.number, after.finalized.hash]);

  const { reference, event, verified } = before;
  assert.equal(reference.chainId, 97);
  assert.equal(event.emitter, reference.core);
  assert.equal(event.fields.token, reference.token);
  assert.equal(event.fields.vault, probe.thirdParty.vault);
  // The active official testnet preset is separate from MORE's launch.
  assert.notEqual(reference.core, before.official.core);
  assert.notEqual(event.fields.presetId, preset.verified.presetId);
  for (const { runtime, vault } of [before, after]) {
    assert.equal(runtime.createBlock, event.block);
    assert.equal(runtime.linkedCore, reference.core);
    assert.equal(runtime.linkedRegistry, reference.registry);
    assert.deepEqual(runtime.fields, event.fields);
    assert.equal(vault.vaultToken, reference.token);
    assert.equal(vault.vaultCore, reference.core);
    assert.equal(vault.phase, probe.thirdParty.phase);
    assert.equal(vault.remaining, probe.thirdParty.remainingForSale);
    assert.equal(vault.soldOut, true);
    assert.equal(vault.initial, event.fields.saleAmount);
    assert.equal(vault.sold, vault.initial);
  }
  const { inventoryCheck, syntheticOnly } = verified;
  assert.equal(verified.phase, 'Migrated');
  assert.equal(verified.canAllocate, false);
  assert.notEqual(inventoryCheck.roundId, syntheticOnly.roundId);
  for (const key of ['supply', 'allocated', 'bid2Allocation', 'changedBid2Allocation'])
    assert.equal(inventoryCheck[key], '0', 'Closed inventory must stay at zero');
  assert.equal(syntheticOnly.supply, '2500000000000000000');
  assert.equal(syntheticOnly.allocated, syntheticOnly.supply);
  assert.ok(BigInt(syntheticOnly.bid2Allocation) > 0n && BigInt(syntheticOnly.bid2Allocation) <= BigInt(syntheticOnly.supply));
  assert.equal(syntheticOnly.changedBid2Allocation, '0');
}

function checkFlap(first, last, portal) {
  assert.equal(portal.chainId, 97);
  assert.equal(portal.txHash, null);
  assert.deepEqual(first.externalCreation, last.externalCreation);
  assert.deepEqual(first.state.terms, last.state.terms);
  const event = first.externalCreation;
  chronological([event.block, event.blockHash], [first.state.block, first.state.blockHash],
    [last.state.block, last.state.blockHash]);
  assert.equal(event.thirdParty, true);
  assert.equal(event.event, 'FlapNewLauncherCreated');
  assert.equal(event.localCalldataMatches, true);
  assert.equal(event.localPreviewValueWei, '0');
  assert.equal(first.state.terms.targetRaise, '3000000000000000000');
  for (const { chainId, portal: address, state, local } of [first, last]) {
    assert.equal(chainId, 97);
    assert.equal(address, portal.proxy.address);
    assert.equal(state.registeredFactory, event.factory);
    assert.equal(state.enabled, false);
    assert.equal(state.descriptionMatchesEventTerms, true);
    assert.equal(local.roundId, ['flap', chainId, event.launcher, event.txHash].join(':'));
    assert.equal(local.previewCalldataHash, event.calldataHash);
    assert.equal(local.simulated, true);
    assert.equal(local.txHash, null);
    assert.equal(BigInt(local.contributionWei) * 100n, BigInt(state.terms.targetRaise));
    for (const key of ['changedRoundRejected', 'changedAmountRejected', 'repeatRejected', 'validAccepted'])
      assert.equal(local[key], true, key);
  }
}

export function checkLaunchEvidence(load = read) {
  const before = load('openfour-launch'), probe = load('openfour-evm'), after = load('openfour-recheck');
  const first = load('flap-round'), last = load('flap-recheck');
  const preset = load('openfour-testnet');
  checkVault(before, probe, after, preset);
  checkFlap(first, last, load('flap-fixture').portal);
  return { before, probe, after, first, last, preset };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { before, probe, after, first, last } = checkLaunchEvidence();
  console.table([
    { check: 'MORE vault', block: before.finalized.number, result: 'Zero inventory' },
    { check: 'Temporary Solidity call', block: probe.finalized, result: 'Closed bid rejected' },
    { check: 'MORE vault', block: after.finalized.number, result: 'Zero inventory' },
    ...[first, last].map(x => ({ check: 'SHLD factory', block: x.state.block, result: 'Disabled' })),
  ]);
  console.log('Offline consistency checks passed. Testnet only. No live trade or allocation.');
}
