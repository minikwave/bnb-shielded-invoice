import test from 'node:test';
import assert from 'node:assert/strict';
import { createInvoice } from '../src/invoice.mjs';
import {
  RECEIPT_STATUS,
  attachAnchor,
  computeDisclosureCommitment,
  computeReceiptHash,
  createDisclosureEnvelope,
  issueReceipt,
  publicReceiptJson,
  validatePublicReceipt,
  verifyDisclosure,
  verifyReceipt,
} from '../src/receipt.mjs';

const SHIELDED = `u1merchant${'z'.repeat(120)}`;
const NOW = new Date('2026-12-26T08:00:00.000Z');
const TXID = 'ab'.repeat(32);

function makeInvoice(overrides = {}) {
  return createInvoice(
    {
      invoiceId: 'sis_rcpt_0001',
      amount: '0.025',
      recipient: SHIELDED,
      description: 'invoice for receipt test',
      dueAt: '2026-12-27T08:00:00.000Z',
      ...overrides,
    },
    { now: NOW },
  );
}

function makePayment(overrides = {}) {
  return {
    rail: 'zcash-shielded',
    network: 'zcash:mainnet',
    fundingSource: 'shielded',
    txid: TXID,
    submittedAt: NOW.toISOString(),
    simulated: false,
    ...overrides,
  };
}

function makeReceipt(overrides = {}) {
  return issueReceipt({ invoice: makeInvoice(), payment: makePayment(), now: NOW, ...overrides });
}

test('issued receipt proves payment facts and hides amount / recipient / payer', () => {
  const inv = makeInvoice();
  const receipt = makeReceipt();
  assert.equal(receipt.receiptVersion, 'sis-receipt/v1');
  assert.equal(receipt.status, RECEIPT_STATUS.SUBMITTED);
  assert.equal(receipt.simulated, false);
  assert.equal(receipt.invoice.criteriaHash, inv.criteriaHash);
  assert.equal(receipt.payment.txid, TXID);
  assert.equal(receipt.payment.proof, 'shielded-txid');
  assert.equal(receipt.privacy.amountDisclosed, false);
  assert.equal(receipt.privacy.recipientDisclosed, false);
  assert.equal(receipt.privacy.payerDisclosed, false);
  assert.equal(receipt.verification.onchainConfirmed, false);
  assert.match(receipt.receiptHash, /^0x[0-9a-f]{64}$/);
  const json = publicReceiptJson(receipt);
  assert.equal(json.includes(inv.amount), false, 'amount must not appear in the public receipt');
  assert.equal(json.includes(inv.recipient), false, 'recipient must not appear in the public receipt');
  assert.equal(json.includes('amountDisclosed'), true);
  assert.deepEqual(validatePublicReceipt(receipt).problems, []);
});

test('receiptHash covers the immutable core and detects tampering', () => {
  const receipt = makeReceipt();
  assert.equal(computeReceiptHash(receipt), receipt.receiptHash);
  const tampered = { ...receipt, payment: { ...receipt.payment, txid: 'cd'.repeat(32) } };
  assert.notEqual(computeReceiptHash(tampered), receipt.receiptHash);
});

test('disclosure commitment verifies only with the exact envelope', () => {
  const inv = makeInvoice();
  const envelope = createDisclosureEnvelope(inv, 'a'.repeat(32));
  const receipt = issueReceipt({ invoice: inv, payment: makePayment(), disclosureEnvelope: envelope, now: NOW });
  assert.equal(receipt.privacy.disclosureCommitment, computeDisclosureCommitment(envelope));
  assert.equal(verifyDisclosure(receipt, envelope), true);
  assert.equal(verifyDisclosure(receipt, { ...envelope, amount: '9.999' }), false);
  assert.equal(verifyDisclosure(receipt, { ...envelope, salt: 'b'.repeat(32) }), false);
  assert.equal(verifyDisclosure(receipt, { ...envelope, salt: 'short' }), false);
  const json = publicReceiptJson(receipt);
  assert.equal(json.includes(envelope.salt), false, 'salt must never be inside the receipt');
});

test('verifyReceipt without txLookup stays SUBMITTED (never claims confirmation)', async () => {
  const inv = makeInvoice();
  const receipt = makeReceipt({ invoice: inv });
  const verdict = await verifyReceipt(receipt, { invoice: inv });
  assert.equal(verdict.ok, true);
  assert.equal(verdict.status, RECEIPT_STATUS.SUBMITTED);
  assert.equal(verdict.verified, false);
  assert.equal(verdict.checks.find((c) => c.id === 'onchain_lookup').pass, false);
});

test('verifyReceipt with a confirming txLookup becomes VERIFIED', async () => {
  const inv = makeInvoice();
  const receipt = makeReceipt({ invoice: inv });
  const lookup = async (txid) => ({ found: txid === TXID, confirmed: true, blockHeight: 3716750 });
  const verdict = await verifyReceipt(receipt, { invoice: inv, txLookup: lookup });
  assert.equal(verdict.ok, true);
  assert.equal(verdict.status, RECEIPT_STATUS.VERIFIED);
  assert.equal(verdict.verified, true);
  assert.equal(verdict.onchain.blockHeight, 3716750);
});

test('verifyReceipt: unconfirmed → SUBMITTED, not found → FAILED, lookup error → SUBMITTED', async () => {
  const receipt = makeReceipt();
  const unconfirmed = await verifyReceipt(receipt, { txLookup: async () => ({ found: true, confirmed: false }) });
  assert.equal(unconfirmed.status, RECEIPT_STATUS.SUBMITTED);
  const notFound = await verifyReceipt(receipt, { txLookup: async () => ({ found: false, confirmed: false }) });
  assert.equal(notFound.status, RECEIPT_STATUS.FAILED);
  const errored = await verifyReceipt(receipt, { txLookup: async () => { throw new Error('explorer down'); } });
  assert.equal(errored.status, RECEIPT_STATUS.SUBMITTED);
  assert.equal(errored.ok, true);
});

test('simulated receipts never report verified=true', async () => {
  const receipt = makeReceipt({ payment: makePayment({ simulated: true }) });
  assert.equal(receipt.simulated, true);
  const verdict = await verifyReceipt(receipt, { txLookup: async () => ({ found: true, confirmed: true, blockHeight: 1 }) });
  assert.equal(verdict.status, RECEIPT_STATUS.VERIFIED);
  assert.equal(verdict.verified, false);
});

test('verifyReceipt fails on tampered receipt, wrong invoice, and leaked fields', async () => {
  const inv = makeInvoice();
  const receipt = makeReceipt({ invoice: inv });
  const tampered = { ...receipt, payment: { ...receipt.payment, txid: 'ef'.repeat(32) } };
  assert.equal((await verifyReceipt(tampered)).status, RECEIPT_STATUS.FAILED);
  const other = makeInvoice({ amount: '0.5' });
  const wrongInvoice = await verifyReceipt(receipt, { invoice: other });
  assert.equal(wrongInvoice.ok, false);
  assert.equal(wrongInvoice.status, RECEIPT_STATUS.FAILED);
  assert.equal(wrongInvoice.checks.find((c) => c.id === 'criteria_hash_binding').pass, false);
  assert.equal((await verifyReceipt({ ...receipt, status: 'BOGUS' })).status, RECEIPT_STATUS.FAILED);
  assert.equal(validatePublicReceipt({ ...receipt, amount: '0.025' }).ok, false);
  assert.equal(validatePublicReceipt({ ...receipt, privacy: { ...receipt.privacy, recipient: SHIELDED } }).ok, false);
});

test('attachAnchor adds the anchor record without changing receiptHash', () => {
  const receipt = makeReceipt();
  const anchor = {
    status: 'PENDING_ANCHOR',
    chainId: 97,
    contract: null,
    functionName: 'anchor',
    receiptHash: receipt.receiptHash,
    criteriaHash: receipt.invoice.criteriaHash,
    calldataHash: '0x' + '11'.repeat(32),
    txHash: null,
    blockNumber: null,
    anchoredAt: null,
  };
  const next = attachAnchor(receipt, anchor);
  assert.equal(next.receiptHash, receipt.receiptHash);
  assert.equal(next.bnbAnchor.status, 'PENDING_ANCHOR');
  assert.equal(validatePublicReceipt(next).ok, true);
  assert.equal(computeReceiptHash(next), next.receiptHash);
});
