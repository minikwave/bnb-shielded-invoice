import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeProbe, replay } from '../scripts/openfour-evm.mjs';
import { computeBidCommitment } from '../src/fourmeme-sim.mjs';

const saved = JSON.parse(readFileSync(new URL('../evidence/openfour-evm.json', import.meta.url)));

test('both BSC testnet providers return the same closed-vault and synthetic-round decisions', () => {
  const { thirdParty, synthetic } = replay(saved);
  assert.equal(thirdParty.remainingForSale, '0');
  assert(thirdParty.commitRejected && synthetic.commitAccepted);
  assert(synthetic.changedRevealRejected && synthetic.validRevealAccepted);
  assert(synthetic.earlyRevealRejected && synthetic.lateCommitRejected);
  assert(synthetic.duplicateCommitRejected && synthetic.duplicateRevealRejected);
});

test('the Node bid builder reproduces the EVM commitment and distinguishes a one-wei edit', () => {
  const { roundId, temporaryCaller: bidder, bidAmountWei, salt, commitment } = saved.synthetic;
  const bid = { roundId, bidder, bidAmountWei, salt };
  assert.equal(computeBidCommitment(bid), commitment);
  assert.notEqual(computeBidCommitment({ ...bid, bidAmountWei: BigInt(bidAmountWei) + 1n }), commitment);
});

test('the reader rejects a stale block, positive inventory or any changed decision', () => {
  const { raw } = saved.reads[0];
  assert.throws(() => decodeProbe(raw, saved.finalized + 1));
  for (const index of [0, 2, 3, 4, 7, 8, 9, 10, 11, 12, 13, 14]) {
    const words = raw.slice(2).match(/.{64}/g);
    words[index] = 'ff'.repeat(32);
    assert.throws(() => decodeProbe('0x' + words.join(''), saved.finalized));
  }
});

test('the replay rejects a conflicting provider result or a deployment claim', () => {
  for (const mutate of [
    x => x.reads[1].blockHash = '0x' + 'ab'.repeat(32),
    x => x.reads[1].raw = '0x',
    x => x.deployedAddress = x.synthetic.temporaryCaller,
    x => x.synthetic.validRevealAccepted = false,
  ]) {
    const copy = structuredClone(saved);
    mutate(copy);
    assert.throws(() => replay(copy));
  }
});
