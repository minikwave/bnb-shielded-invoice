// ReceiptGate-style verification receipt.
//
// What a receipt proves: a payment was submitted for a specific invoice
// commitment (criteriaHash), with this Zcash txid, at this time, from the
// shielded pool — and optionally that a chain lookup confirmed the txid.
// What it never carries: the amount, the recipient address, the payer address.
// Those stay behind a selective-disclosure commitment.
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { APP, ZCASH } from './config.mjs';
import { canonicalJson, hashCanonical, verifyInvoice } from './invoice.mjs';

export const RECEIPT_STATUS = Object.freeze({
  SUBMITTED: 'SUBMITTED', // txid returned by wallet; on-chain confirmation not checked yet
  VERIFIED: 'VERIFIED', // chain lookup confirmed the txid
  FAILED: 'FAILED',
  EXPIRED: 'EXPIRED',
});

const hex32 = z.string().regex(/^0x[0-9a-f]{64}$/);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/);
const txidSchema = z.string().regex(ZCASH.txidPattern, 'txid must be 64 hex chars');

const PaymentSchema = z.strictObject({
  rail: z.literal('zcash-shielded'),
  network: z.enum(['zcash:mainnet', 'zcash:testnet']),
  fundingSource: z.literal('shielded'),
  txid: txidSchema,
  submittedAt: isoDate,
  proof: z.literal('shielded-txid'),
});

const BnbAnchorSchema = z.strictObject({
  status: z.enum(['PENDING_ANCHOR', 'ANCHORED', 'SKIPPED']),
  chainId: z.number().int().positive(),
  contract: z.string().nullable(),
  functionName: z.string(),
  receiptHash: hex32,
  criteriaHash: hex32,
  calldataHash: hex32.nullable(),
  txHash: z.string().regex(/^0x[0-9a-fA-F]{64}$/).nullable(),
  blockNumber: z.number().int().nonnegative().nullable(),
  anchoredAt: isoDate.nullable(),
});

export const ReceiptSchema = z.strictObject({
  receiptVersion: z.literal(APP.receiptVersion),
  receiptId: z.string().regex(/^rcpt_[0-9a-f]{16}$/),
  status: z.enum(Object.values(RECEIPT_STATUS)),
  simulated: z.boolean(),
  invoice: z.strictObject({
    invoiceId: z.string(),
    criteriaHash: hex32,
  }),
  payment: PaymentSchema,
  privacy: z.strictObject({
    amountDisclosed: z.literal(false),
    recipientDisclosed: z.literal(false),
    payerDisclosed: z.literal(false),
    disclosureCommitment: hex32,
  }),
  verification: z.strictObject({
    criteriaHashValid: z.boolean(),
    txidFormatValid: z.boolean(),
    onchainConfirmed: z.boolean(),
    onchainCheckedAt: isoDate.nullable(),
    onchainBlockHeight: z.number().int().positive().nullable(),
  }),
  issuedAt: isoDate,
  issuedBy: z.string(),
  receiptHash: hex32,
  bnbAnchor: BnbAnchorSchema.nullable(),
});

/** Keys that must never appear anywhere in a public receipt. */
export const FORBIDDEN_PUBLIC_KEYS = Object.freeze([
  'amount',
  'recipient',
  'payer',
  'payerAddress',
  'from',
  'to',
  'description',
  'memo',
  'salt',
]);

function receiptCore(receipt) {
  return {
    receiptVersion: receipt.receiptVersion,
    receiptId: receipt.receiptId,
    status: receipt.status,
    simulated: receipt.simulated,
    invoice: receipt.invoice,
    payment: receipt.payment,
    privacy: receipt.privacy,
    verification: receipt.verification,
    issuedAt: receipt.issuedAt,
    issuedBy: receipt.issuedBy,
  };
}

export function computeReceiptHash(receipt) {
  return hashCanonical(receiptCore(receipt));
}

export function computeDisclosureCommitment({ invoiceId, amount, recipient, salt }) {
  return hashCanonical({ invoiceId, amount, recipient, salt });
}

/** Merchant keeps this secret envelope private; share it only when revealing to an auditor. */
export function createDisclosureEnvelope(invoice, salt = randomBytes(16).toString('hex')) {
  return {
    invoiceId: invoice.invoiceId,
    amount: invoice.amount,
    recipient: invoice.recipient,
    salt,
  };
}

export function verifyDisclosure(receipt, envelope) {
  if (!receipt?.privacy?.disclosureCommitment) return false;
  const { invoiceId, amount, recipient, salt } = envelope ?? {};
  if (typeof salt !== 'string' || salt.length < 8) return false;
  return computeDisclosureCommitment({ invoiceId, amount, recipient, salt }) === receipt.privacy.disclosureCommitment;
}

/**
 * Issue a receipt from a verified invoice and a zcash_sendTransaction result.
 * `disclosureEnvelope` (or `disclosureSalt`) is kept OUT of the receipt.
 */
export function issueReceipt({ invoice, payment, disclosureEnvelope, disclosureSalt, now = new Date(), receiptId } = {}) {
  const invoiceCheck = verifyInvoice(invoice);
  if (!invoiceCheck.ok) {
    throw new Error(`cannot issue receipt: invalid invoice (${invoiceCheck.problems.join('; ')})`);
  }
  if (!payment || typeof payment !== 'object') {
    throw new Error('cannot issue receipt: missing payment');
  }
  const simulated = payment.simulated === true;
  const cleanPayment = {
    rail: payment.rail,
    network: payment.network,
    fundingSource: payment.fundingSource,
    txid: String(payment.txid ?? '').toLowerCase(),
    submittedAt: payment.submittedAt,
    proof: 'shielded-txid',
  };
  const envelope = disclosureEnvelope ?? createDisclosureEnvelope(invoice, disclosureSalt);
  const issuedAt = new Date(now).toISOString();
  const receipt = {
    receiptVersion: APP.receiptVersion,
    receiptId: receiptId ?? `rcpt_${randomBytes(8).toString('hex')}`,
    status: RECEIPT_STATUS.SUBMITTED,
    simulated,
    invoice: { invoiceId: invoice.invoiceId, criteriaHash: invoice.criteriaHash },
    payment: cleanPayment,
    privacy: {
      amountDisclosed: false,
      recipientDisclosed: false,
      payerDisclosed: false,
      disclosureCommitment: computeDisclosureCommitment({
        invoiceId: envelope.invoiceId,
        amount: envelope.amount,
        recipient: envelope.recipient,
        salt: envelope.salt,
      }),
    },
    verification: {
      criteriaHashValid: true,
      txidFormatValid: ZCASH.txidPattern.test(cleanPayment.txid),
      onchainConfirmed: false,
      onchainCheckedAt: null,
      onchainBlockHeight: null,
    },
    issuedAt,
    issuedBy: `${APP.name} v${APP.version}`,
    receiptHash: '0x' + '0'.repeat(64),
    bnbAnchor: null,
  };
  receipt.receiptHash = computeReceiptHash(receipt);
  return receipt;
}

export function validatePublicReceipt(receipt) {
  const problems = [];
  const parsed = ReceiptSchema.safeParse(receipt);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      problems.push(`${issue.path.join('.') || '(root)'}: ${issue.message}`);
    }
  }
  // Recursively ensure no forbidden key slips into the public receipt.
  const scan = (node, path) => {
    if (!node || typeof node !== 'object') return;
    for (const [key, value] of Object.entries(node)) {
      if (FORBIDDEN_PUBLIC_KEYS.includes(key)) problems.push(`forbidden public key at ${path}${key}`);
      scan(value, `${path}${key}.`);
    }
  };
  scan(receipt, '');
  return { ok: problems.length === 0, problems };
}

/**
 * Verify a receipt.
 * - `invoice` (optional): bind the receipt to the original invoice commitment.
 * - `txLookup` (optional, async): (txid) => { found, confirmed, blockHeight? }
 *   WITHOUT a txLookup the verdict can never be VERIFIED — at most SUBMITTED.
 */
export async function verifyReceipt(receipt, { invoice, txLookup } = {}) {
  const checks = [];
  const parsed = ReceiptSchema.safeParse(receipt);
  checks.push({ id: 'schema', pass: parsed.success, detail: parsed.success ? 'ReceiptSchema ok' : parsed.error.issues.map((i) => i.message).join('; ') });
  if (!parsed.success) {
    return { ok: false, status: RECEIPT_STATUS.FAILED, checks, errors: checks[0].detail };
  }
  const privacy = validatePublicReceipt(receipt);
  checks.push({ id: 'public_privacy', pass: privacy.ok, detail: privacy.ok ? 'no amount/recipient/payer keys' : privacy.problems.join('; ') });

  const hashOk = computeReceiptHash(receipt) === receipt.receiptHash;
  checks.push({ id: 'receipt_hash', pass: hashOk, detail: hashOk ? 'receiptHash matches canonical core' : 'receiptHash mismatch (tampered)' });

  let criteriaBound = true;
  if (invoice) {
    criteriaBound = invoice.criteriaHash === receipt.invoice.criteriaHash && invoice.invoiceId === receipt.invoice.invoiceId;
    checks.push({
      id: 'criteria_hash_binding',
      pass: criteriaBound,
      detail: criteriaBound ? 'receipt commitment matches invoice' : 'receipt does not match this invoice',
    });
  }

  const txidOk = ZCASH.txidPattern.test(receipt.payment.txid);
  checks.push({ id: 'txid_format', pass: txidOk, detail: txidOk ? '64-hex txid' : 'bad txid' });

  let status = RECEIPT_STATUS.SUBMITTED;
  let onchain = null;
  if (typeof txLookup === 'function' && txidOk) {
    try {
      const result = await txLookup(receipt.payment.txid);
      onchain = {
        found: Boolean(result?.found),
        confirmed: Boolean(result?.confirmed),
        blockHeight: result?.blockHeight ?? null,
      };
      checks.push({
        id: 'onchain_lookup',
        pass: onchain.found && onchain.confirmed,
        detail: `found=${onchain.found} confirmed=${onchain.confirmed}${onchain.blockHeight ? ` block=${onchain.blockHeight}` : ''}`,
      });
      if (onchain.found && onchain.confirmed) status = RECEIPT_STATUS.VERIFIED;
      else if (!onchain.found) status = RECEIPT_STATUS.FAILED;
      else status = RECEIPT_STATUS.SUBMITTED;
    } catch (error) {
      checks.push({ id: 'onchain_lookup', pass: false, detail: `lookup error: ${error?.message ?? error}` });
      status = RECEIPT_STATUS.SUBMITTED;
    }
  } else {
    checks.push({ id: 'onchain_lookup', pass: false, detail: 'not run (no txLookup) — verdict stays SUBMITTED' });
  }

  const hardFail = checks.some((c) => ['schema', 'public_privacy', 'receipt_hash', 'criteria_hash_binding', 'txid_format'].includes(c.id) && !c.pass);
  if (hardFail) status = RECEIPT_STATUS.FAILED;

  return {
    ok: !hardFail,
    status,
    simulated: receipt.simulated === true,
    checks,
    onchain,
    verified: status === RECEIPT_STATUS.VERIFIED && receipt.simulated !== true,
  };
}

/** Attach a BNB Chain anchor record (created by src/bnb-anchor.mjs) without changing receiptHash. */
export function attachAnchor(receipt, bnbAnchor) {
  const next = { ...receipt, bnbAnchor };
  if (computeReceiptHash(next) !== receipt.receiptHash) {
    throw new Error('attachAnchor: receiptHash would change');
  }
  return next;
}

export function publicReceiptJson(receipt) {
  return canonicalJson(receipt);
}
