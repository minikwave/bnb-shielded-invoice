import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeFunctionData } from 'viem';
import { createInvoice } from '../src/invoice.mjs';
import { issueReceipt, validatePublicReceipt } from '../src/receipt.mjs';
import {
  ANCHOR_ABI,
  attachAnchorRecord,
  buildAnchorCalldata,
  createAnchorRecord,
  createAnchoredRecord,
  decodeAnchorCalldata,
} from '../src/bnb-anchor.mjs';

const NOW = new Date('2026-12-26T08:00:00.000Z');

function makeReceipt() {
  const invoice = createInvoice(
    { invoiceId: 'sis_anchor_0001', amount: '0.025', recipient: `u1m${'x'.repeat(120)}`, description: 'anchor test' },
    { now: NOW },
  );
  return issueReceipt({
    invoice,
    payment: {
      rail: 'zcash-shielded',
      network: 'zcash:mainnet',
      fundingSource: 'shielded',
      txid: '12'.repeat(32),
      submittedAt: NOW.toISOString(),
      simulated: true,
    },
    now: NOW,
  });
}

test('anchor calldata encodes anchor(receiptHash, criteriaHash) and decodes back', () => {
  const receipt = makeReceipt();
  const calldata = buildAnchorCalldata({ receiptHash: receipt.receiptHash, criteriaHash: receipt.invoice.criteriaHash });
  assert.ok(calldata.startsWith('0x'));
  assert.equal((calldata.length - 2) / 2, 4 + 64);
  const decoded = decodeAnchorCalldata(calldata);
  assert.equal(decoded.receiptHash, receipt.receiptHash);
  assert.equal(decoded.criteriaHash, receipt.invoice.criteriaHash);
  const viaViem = decodeFunctionData({ abi: ANCHOR_ABI, data: calldata });
  assert.equal(viaViem.functionName, 'anchor');
});
test('createAnchorRecord is PENDING_ANCHOR with no txHash / contract (nothing deployed)', () => {
  const receipt = makeReceipt();
  const record = createAnchorRecord(receipt);
  assert.equal(record.status, 'PENDING_ANCHOR');
  assert.equal(record.chainId, 97);
  assert.equal(record.contract, null);
  assert.equal(record.functionName, 'anchor');
  assert.equal(record.txHash, null);
  assert.equal(record.blockNumber, null);
  assert.match(record.calldataHash, /^0x[0-9a-f]{64}$/);
  const anchored = attachAnchorRecord(receipt);
  assert.equal(anchored.bnbAnchor.status, 'PENDING_ANCHOR');
  assert.equal(anchored.receiptHash, receipt.receiptHash);
  assert.equal(validatePublicReceipt(anchored).ok, true);
});

test('createAnchoredRecord marks ANCHORED after a (future) confirmed testnet tx', () => {
  const receipt = makeReceipt();
  const record = createAnchoredRecord(receipt, {
    chainId: 97,
    contract: '0x0000000000000000000000000000000000001234',
    txHash: '0x' + 'ab'.repeat(32),
    blockNumber: 123456,
    anchoredAt: '2026-12-27T00:00:00.000Z',
  });
  assert.equal(record.status, 'ANCHORED');
  assert.equal(record.txHash, '0x' + 'ab'.repeat(32));
  assert.equal(record.blockNumber, 123456);
  const next = attachAnchorRecord(receipt, {});
  assert.equal(next.receiptHash, receipt.receiptHash);
});

test('bad inputs are rejected', () => {
  assert.throws(() => buildAnchorCalldata({ receiptHash: '0x1234', criteriaHash: '0x' + '00'.repeat(32) }));
  assert.throws(() => decodeAnchorCalldata('0xdeadbeef'));
});
