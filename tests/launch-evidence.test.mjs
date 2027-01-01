import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildCases } from '../scripts/build-review.mjs';

const read = name => JSON.parse(readFileSync(new URL('../evidence/' + name + '.json', import.meta.url)));
function refuse(names, edit) {
  const selected = new Set(names);
  assert.throws(() => buildCases(name => {
    const record = read(name);
    if (selected.delete(name)) edit(record);
    return record;
  }), assert.AssertionError);
  assert.equal(selected.size, 0, 'Every intended edit must reach the review builder');
}

const observations = ['openfour-launch', 'openfour-recheck'];
const flap = ['flap-round', 'flap-recheck'];

test('review rejects the wrong chain, a different preset or another token', () => {
  refuse(['openfour-testnet'], x => x.chainId = '0x38');
  refuse(observations, x => x.reference.chainId = 56);
  refuse(['openfour-recheck'], x => x.runtime.fields.token = x.runtime.fields.quoteAsset);
  refuse(['openfour-testnet'], x => x.verified.presetId = read('openfour-launch').event.fields.presetId);
});

test('the archived Solidity result must sit between two distinct vault reads', () => {
  const first = read('openfour-launch');
  refuse(['openfour-recheck'], x => x.finalized.hash = first.finalized.hash);
  refuse(['openfour-recheck'], x => x.finalized.number = read('openfour-evm').finalized);
  refuse(['openfour-evm'], x => x.blockUrl = 'https://testnet.bscscan.com/block/1');
  refuse(['openfour-evm'], x => x.mode = 'deployed');
});

test('two identical raw EVM replies must still agree with the decoded decisions', () => {
  refuse(['openfour-evm'], x => {
    for (const read of x.reads) read.raw = read.raw.slice(0, -1) + '0';
  });
});

test('the closed vault cannot reuse simulated supply, allocations or round ID', () => {
  for (const key of ['roundId', 'allocated', 'supply', 'bid2Allocation'])
    refuse(observations, x => x.verified.inventoryCheck[key] = x.verified.syntheticOnly[key]);
  refuse(observations, x => x.vault.remaining = x.verified.syntheticOnly.supply);
  refuse(observations, x => x.vault.sold = '1');
});

test('Flap evidence binds both observations to the Portal, launcher, event and factory', () => {
  refuse(['flap-fixture'], x => x.portal.chainId = 56);
  refuse(flap, x => x.portal = x.externalCreation.launcher);
  refuse(['flap-recheck'], x => x.state.registeredFactory = x.state.terms.quoteToken);
  refuse(flap, x => x.local.roundId += '/other');
  refuse(flap, x => x.externalCreation.thirdParty = false);
});

test('the simulated Flap round cannot claim a third-party payment or accept altered terms', () => {
  refuse(flap, x => x.externalCreation.localPreviewValueWei = x.externalCreation.valueWei);
  refuse(['flap-round'], x => x.local.txHash = x.externalCreation.txHash);
  refuse(['flap-recheck'], x => x.local.simulated = false);
  refuse(['flap-recheck'], x => x.local.contributionWei = '1');
  refuse(['flap-recheck'], x => x.local.changedAmountRejected = false);
});
