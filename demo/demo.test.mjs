import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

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

test('Public anchor contains the two dry-run hashes and no wallet payload', () => {
  const el = openDemo();
  el.publicButton.onclick();
  assert.equal(el.privateView.hidden, true);
  assert.equal(el.publicView.hidden, false);
  assert.equal(el.receiptHash.textContent, receipt.receiptHash);
  assert.equal(el.criteriaHash.textContent, receipt.invoice.criteriaHash);
  assert.equal(el.status.textContent, 'PENDING_ANCHOR');
  assert.equal(receipt.bnbAnchor.txHash, null);
  assert.match(html, /anchor\(bytes32,bytes32\)/);
  const bundle = JSON.parse(runInNewContext(read('snapshot.js') + '\nJSON.stringify(snapshot)'));
  assert.deepEqual(Object.keys(bundle.anchor).sort(), ['criteriaHash', 'receiptHash', 'status']);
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
