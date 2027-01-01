import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { runSealedBidSimulation, allocateProRataWithCap } from '../src/fourmeme-sim.mjs';
import { publicAnchor } from '../scripts/public-anchor.mjs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const html = read('index.html');
const source = read('snapshot.js') + '\n' + read('demo.js');
const { receipt } = JSON.parse(read('../report/dryrun.receipt.json'));
const { simulation, tamperCheck } = JSON.parse(read('../report/fourmeme-sim.json'));
const { asset } = JSON.parse(read('../adapters/four.fixture.json')).invoicePreview;
const bid = simulation.participants[1];

function openDemo() {
  const el = {};
  for (const [, id] of html.matchAll(/\bid="([^"]+)"/g)) {
    el[id] = {
      hidden: false, classList: { toggle() {} },
      setAttribute(key, value) { this[key] = value; },
    };
  }
  runInNewContext(source, { document: { getElementById: id => el[id] } });
  return el;
}

test('Sealed view shows only the bid commitment before reveal', () => {
  const el = openDemo();
  assert.equal(el.originalHash.textContent, bid.commitment);
  assert.equal(el.amount.textContent, 'Hidden');
  assert.equal(el.bidder.textContent, 'Hidden');
  assert.equal(el.supply.textContent, '2.5 units');
  assert.equal(el.cap.textContent, '0.8 units');
  assert.equal(el.tamper.disabled, true);
  assert.equal(el.publicView.hidden, true);
});

test('Reveal replays exact synthetic wei and allocation values', () => {
  const el = openDemo();
  el.reveal.onclick();
  assert.equal(el.amount.textContent, bid.revealedAmountWei);
  assert.equal(el.allocation.textContent, bid.allocationWei);
  assert.equal(el.accepted.textContent, '6 of 6 valid');
  assert.equal(el.verdict.textContent, 'Accepted');
});

test('Tamper replays the rejection of the second bidder, then resets', () => {
  assert.equal(tamperCheck.tamperedRevealRejected, true);
  assert.deepEqual(tamperCheck.reveals.filter(r => !r.valid), [{ bidder: bid.bidder, valid: false }]);
  const el = openDemo();
  el.reveal.onclick();
  el.tamper.onclick();
  assert.equal(el.amount.textContent, String(BigInt(bid.revealedAmountWei) + 1n));
  assert.equal(el.originalHash.textContent, bid.commitment);
  assert.equal(el.verdict.textContent, 'Rejected');
  assert.equal(el.accepted.textContent, '5 of 6 valid');
  assert.equal(el.allocation.textContent, '0');
  el.reset.onclick();
  assert.equal(el.amount.textContent, 'Hidden');
  assert.equal(el.bidder.textContent, 'Hidden');
});

test('Public anchor keeps the timestamped pair distinct from later dry runs and contains no wallet payload', () => {
  const record = JSON.parse(read('../evidence/anchor-testnet.json'));
  const el = openDemo();
  el.publicButton.onclick();
  assert.equal(el.privateView.hidden, true);
  assert.equal(el.publicView.hidden, false);
  assert.equal(el.receiptHash.textContent, record.receiptHash);
  assert.equal(el.criteriaHash.textContent, record.criteriaHash);
  assert.equal(el.status.datetime, record.anchoredAtUTC);
  assert.equal(el.status.textContent, '31 Dec 2026 · 18:35:34 UTC');
  assert.equal(el.readback.textContent, String(record.anchoredAt));
  assert.equal(el.deploymentTx.href, record.deployment.txUrl);
  assert.equal(el.anchorTx.href, record.anchor.txUrl);
  assert.equal(el.contractLink.href, record.contractUrl);
  assert.equal(el.contract.textContent, record.contract);
  assert.equal(receipt.bnbAnchor.status, 'PENDING_ANCHOR');
  assert.equal(receipt.bnbAnchor.txHash, null);
  assert.match(html, /review\/index\.html#testnet/);
  assert.match(html, /evidence\/anchor-testnet\.json/);
  assert.match(html, /anchor\(bytes32,bytes32\)/);
  const bundle = JSON.parse(runInNewContext(read('snapshot.js') + '\nJSON.stringify(snapshot)'));
  assert.deepEqual(bundle.anchor, publicAnchor(record));
  assert.deepEqual(Object.keys(bundle).sort(), ['anchor', 'asset', 'round']);
  el.privateButton.onclick();
  assert.equal(el.publicView.hidden, true);
});

test('Classic preview matches the offline Helper3 fixture', () => {
  const el = openDemo();
  assert.ok(el.preview.textContent.includes(asset.token.slice(0, 8)));
  assert.ok(el.preview.textContent.includes('V' + asset.version));
  assert.ok(el.preview.textContent.includes(asset.quoteAsset));
  assert.ok(el.preview.textContent.includes(asset.liquidityAdded ? 'Migrated' : 'Bonding curve'));
});

test('All six browser rows, supply and leftovers match the Node simulation in four cases', () => {
  const el = openDemo();
  assert.ok(read('snapshot.js').includes(allocateProRataWithCap.toString()));
  assert.ok(el.audit.hidden);
  el.reveal.onclick();
  assert.equal(el.audit.hidden, false);
  for (const cap of [800000000000000000n, 400000000000000000n]) {
    if (cap === 400000000000000000n) el.lowerCap.onclick();
    for (const tamperIndex of [null, 1]) {
      (tamperIndex === null ? el.baseCase : el.alteredCase).onclick();
      const expected = runSealedBidSimulation({
        roundId: simulation.roundId, seed: 42, tamperIndex, capPerBidderWei: cap,
      });
      expected.participants.forEach((row, i) => {
        assert.equal(el['share' + (i + 1)].textContent, row.allocationWei);
        const amount = BigInt(simulation.participants[i].revealedAmountWei);
        assert.equal(el['bid' + (i + 1)].textContent, String(amount + (tamperIndex === i ? 1n : 0n)));
      });
      assert.equal(el.unallocated.textContent, expected.unallocatedWei);
      assert.equal(el.assigned.textContent, expected.totalAllocatedWei);
      assert.equal(el.allocation.textContent, expected.participants[1].allocationWei);
    }
  }
});

test('Demo resets the hypothetical cap and restores the recorded round', () => {
  const el = openDemo();
  el.reveal.onclick();
  el.tamper.onclick();
  assert.equal(el.result2.textContent, 'Rejected');
  assert.equal(el.result4.textContent, 'Capped');
  assert.equal(el.share4.textContent, simulation.capPerBidderWei);
  assert.equal(el.unallocated.textContent, '132397120585362219');
  el.lowerCap.onclick();
  assert.equal(el.unallocated.textContent, '875991580964370403');
  el.reset.onclick();
  assert.ok(el.audit.hidden);
  assert.equal(el.cap.textContent, '0.8 units');
  el.reveal.onclick();
  assert.equal(el.unallocated.textContent, '0');
  assert.equal(el.share2.textContent, bid.allocationWei);
});
