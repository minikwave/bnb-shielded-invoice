import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeAbiParameters, parseAbiParameters, toEventSelector, zeroAddress } from 'viem';
import { buildNewLauncherCalldata } from '../src/flap-stub.mjs';
import { inspectExternal, simulate, terms } from '../scripts/flap-round.mjs';

const archive = JSON.parse(readFileSync(new URL('../evidence/flap-round.json', import.meta.url)));
const { portal, externalCreation: source, state } = archive;

// This synthetic fixture exercises the decoder. Its payload is deliberately different from the public one.
function example() {
  const tx = { hash: source.txHash, to: portal, value: '0x0', blockHash: source.blockHash,
    blockNumber: '0x' + source.block.toString(16),
    input: buildNewLauncherCalldata({ factory: source.factory, data: '0x0102' }).calldata };
  const receipt = { transactionHash: tx.hash, to: portal, status: '0x1', blockHash: tx.blockHash,
    blockNumber: tx.blockNumber, logs: [{
      address: portal, logIndex: '0x1',
      topics: [toEventSelector('FlapNewLauncherCreated(address,address,address,string)')],
      data: encodeAbiParameters(parseAbiParameters('address,address,address,string'),
        [source.launcher, source.factory, zeroAddress, JSON.stringify(state.terms)]),
    }] };
  return { tx, receipt };
}

test('Flap event and newLauncher input agree on the same Portal and factory', () => {
  const { tx, receipt } = example();
  const result = inspectExternal(tx, receipt);
  assert.equal(result.launchData, '0x0102');
  assert.equal(result.evidence.payloadBytes, 2);
  assert.ok(result.evidence.localCalldataMatches);
  assert.equal(result.evidence.localPreviewValueWei, '0');
});

test('Flap rejects failed or misattributed creation records', () => {
  const { tx, receipt } = example();
  assert.throws(() => inspectExternal(tx, { ...receipt, status: '0x0' }));
  assert.throws(() => inspectExternal(tx, { ...receipt, logs: [] }));
  assert.throws(() => inspectExternal({ ...tx, to: zeroAddress }, receipt));
  const input = buildNewLauncherCalldata({ factory: source.launcher }).calldata;
  assert.throws(() => inspectExternal({ ...tx, input }, receipt));
});

test('Flap description selects only public fields and validates target and ratio', () => {
  const clean = terms(JSON.stringify({ ...state.terms, creator: 'unused', titleEn: 'unused' }));
  assert.deepEqual(clean, state.terms);
  assert.throws(() => terms(JSON.stringify({ ...clean, poolTokenRatio: '1000000000000000001' })));
  assert.throws(() => terms(JSON.stringify({ ...clean, targetRaise: '-1' })));
});

test('Flap local admission binds round and amount and rejects repetition', () => {
  const result = simulate('0x0102', state.terms.targetRaise);
  assert.equal(result.contributionWei, '30000000000000000');
  assert.equal(result.commitment, archive.local.commitment);
  assert.equal(result.nullifier, archive.local.nullifier);
  assert.ok(result.changedAmountRejected && result.changedRoundRejected);
  assert.ok(result.validAccepted && result.repeatRejected);
  assert.equal(result.txHash, null);
  assert.ok(source.thirdParty);
  assert.equal(source.calldataHash, archive.local.previewCalldataHash);
  assert.notEqual(result.previewCalldataHash, source.calldataHash);
});
