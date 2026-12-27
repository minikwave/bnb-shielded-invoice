import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIMULATION_LABEL,
  allocateProRataWithCap,
  computeBidCommitment,
  createHoldingsDisclosureProof,
  runSealedBidSimulation,
  verifyBidReveal,
  verifyHoldingsDisclosure,
} from '../src/fourmeme-sim.mjs';

const SALT = `0x${'aa'.repeat(32)}`;
const BIDDER = '0x000000000000000000000000000000000000bEEF';

test('bid commitment is deterministic and slot-bound', () => {
  const c = computeBidCommitment({ roundId: 'r1', bidder: BIDDER, bidAmountWei: 1000n, salt: SALT });
  assert.match(c, /^0x[0-9a-f]{64}$/);
  assert.equal(c, computeBidCommitment({ roundId: 'r1', bidder: BIDDER, bidAmountWei: 1000n, salt: SALT }));
  assert.notEqual(c, computeBidCommitment({ roundId: 'r1', bidder: BIDDER, bidAmountWei: 1001n, salt: SALT }));
  assert.equal(verifyBidReveal(c, { roundId: 'r1', bidder: BIDDER, bidAmountWei: 1000n, salt: SALT }), true);
  assert.equal(verifyBidReveal(c, { roundId: 'r1', bidder: BIDDER, bidAmountWei: 1001n, salt: SALT }), false);
  assert.equal(verifyBidReveal(c, { roundId: 'r1', bidder: 'bad', bidAmountWei: 1000n, salt: SALT }), false);
});

test('allocateProRataWithCap: respects cap, total and dust', () => {
  // sum 300 > total 100 → pro-rata 33 each; cap 25 binds for all → 75 allocated, 25 unallocated
  const a = allocateProRataWithCap([100n, 100n, 100n], 100n, 25n);
  assert.deepEqual(a.allocations, [25n, 25n, 25n]);
  assert.equal(a.unallocated, 25n);
  assert.equal(a.allocations.reduce((s, x) => s + x, 0n) + a.unallocated, 100n);
  // cap binds only for the largest bidder: [60,30,10] → [40(cap),30,10], 20 unused
  const d = allocateProRataWithCap([60n, 30n, 10n], 100n, 40n);
  assert.deepEqual(d.allocations, [40n, 30n, 10n]);
  assert.equal(d.unallocated, 20n);
  // under-subscribed: everyone gets their bid; leftover capacity is reported as unallocated
  const b = allocateProRataWithCap([10n, 20n], 100n, 1000n);
  assert.deepEqual(b.allocations, [10n, 20n]);
  assert.equal(b.unallocated, 70n);
  // over-subscribed (sum 12 > total 10) without caps: exact total allocated, no dust lost
  const c = allocateProRataWithCap([4n, 4n, 4n], 10n, 100n);
  assert.equal(c.allocations.reduce((s, x) => s + x, 0n), 10n);
  assert.equal(c.unallocated, 0n);
  assert.ok(c.allocations.every((x) => x === 3n || x === 4n));
});

test('sealed-bid simulation is labelled SIMULATION_ONLY and follows its own rule', () => {
  const sim = runSealedBidSimulation({ roundId: 'dryrun-round-1', seed: 42 });
  assert.equal(sim.simulated, true);
  assert.equal(sim.label, SIMULATION_LABEL);
  assert.match(sim.label, /SIMULATION_ONLY/);
  assert.equal(sim.participants.length, 6);
  assert.equal(sim.oversubscribed, true, 'default synthetic round should exercise pro-rata + cap');
  const total = BigInt(sim.totalAllocationWei);
  const cap = BigInt(sim.capPerBidderWei);
  const allocated = BigInt(sim.totalAllocatedWei);
  assert.equal(allocated + BigInt(sim.unallocatedWei), total);
  for (const row of sim.participants) {
    assert.ok(BigInt(row.allocationWei) <= cap, 'per-bidder cap must hold');
    assert.equal(row.revealed, true);
  }
  assert.equal(sim.reveals.every((r) => r.valid), true);
});

test('tampered reveal is rejected and gets no allocation', () => {
  const sim = runSealedBidSimulation({ roundId: 'dryrun-round-1', seed: 42, tamperIndex: 1 });
  assert.equal(sim.tampered, true);
  assert.equal(sim.participants[1].revealed, false);
  assert.equal(sim.participants[1].allocationWei, '0');
  assert.equal(sim.reveals.filter((r) => !r.valid).length, 1);
});

test('holdings selective disclosure proof verifies only with exact payload', () => {
  const holdings = [{ symbol: 'SYN', amount: '1000' }, { symbol: 'MEME', amount: '42' }];
  const proof = createHoldingsDisclosureProof({ holdings, salt: SALT });
  assert.match(proof.commitment, /^0x[0-9a-f]{64}$/);
  assert.equal(verifyHoldingsDisclosure(proof.commitment, proof.payload), true);
  assert.equal(verifyHoldingsDisclosure(proof.commitment, { ...proof.payload, holdings: [{ symbol: 'SYN', amount: '9999' }] }), false);
  assert.throws(() => createHoldingsDisclosureProof({ holdings: [], salt: SALT }));
});
