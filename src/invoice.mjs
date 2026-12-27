// Invoice model: terms, commitment (criteriaHash), encrypted memo tag and
// privacy-preserving payment link (terms travel in the URL fragment only).
import { randomBytes } from 'node:crypto';
import { keccak256, stringToHex } from 'viem';
import { APP, ZCASH } from './config.mjs';

export class InvoiceError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'InvoiceError';
    this.code = code;
  }
}

const AMOUNT_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/;

/** Deterministic JSON: object keys sorted recursively, arrays keep order. */
export function canonicalJson(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const keys = Object.keys(value)
    .filter((key) => value[key] !== undefined)
    .sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
    .join(',')}}`;
}

export function hashCanonical(value) {
  return keccak256(stringToHex(canonicalJson(value)));
}

export function isValidZecAmount(amount) {
  return typeof amount === 'string' && AMOUNT_PATTERN.test(amount) && Number(amount) > 0;
}

export function isShieldedRecipient(recipient) {
  return typeof recipient === 'string' && recipient.length > 0 && !recipient.startsWith('t');
}

/**
 * Invoice terms that are committed to. `amount` and `recipient` live inside
 * this commitment — the receipt only ever carries the resulting criteriaHash.
 */
export function invoiceTerms(invoice) {
  return {
    v: APP.invoiceVersion,
    invoiceId: invoice.invoiceId,
    currency: ZCASH.currency,
    amount: invoice.amount,
    recipient: invoice.recipient,
    dueAt: invoice.dueAt ?? null,
    descriptionHash: invoice.descriptionHash,
  };
}

export function computeCriteriaHash(invoice) {
  return hashCanonical(invoiceTerms(invoice));
}

/** Memo written into the shielded transaction: prefix + 16-byte tag of criteriaHash. */
export function buildInvoiceMemo(criteriaHash) {
  if (typeof criteriaHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(criteriaHash)) {
    throw new InvoiceError('INVALID_CRITERIA_HASH', 'criteriaHash must be a 0x-prefixed 32-byte hex string');
  }
  const tagHex = criteriaHash.slice(2, 2 + ZCASH.memoTagBytes * 2).toLowerCase();
  const memo = `${ZCASH.memoTagPrefix}${tagHex}`;
  assertMemoFits(memo);
  return memo;
}

export function assertMemoFits(memo) {
  const bytes = new TextEncoder().encode(memo).length;
  if (bytes > ZCASH.memoMaxBytes) {
    throw new InvoiceError('MEMO_TOO_LONG', `Zcash memo must not exceed ${ZCASH.memoMaxBytes} UTF-8 bytes (got ${bytes})`);
  }
  return bytes;
}

export function parseMemoTag(memo) {
  if (typeof memo !== 'string' || !memo.startsWith(ZCASH.memoTagPrefix)) return null;
  const tag = memo.slice(ZCASH.memoTagPrefix.length);
  if (!/^[0-9a-f]{32}$/i.test(tag)) return null;
  return tag.toLowerCase();
}

export function memoMatchesInvoice(memo, invoice) {
  const tag = parseMemoTag(memo);
  if (!tag) return false;
  const criteriaHash = invoice.criteriaHash ?? computeCriteriaHash(invoice);
  return tag === criteriaHash.slice(2, 2 + ZCASH.memoTagBytes * 2).toLowerCase();
}

/**
 * Create a private invoice. `amount` is a decimal ZEC string (max 8 decimals);
 * `recipient` should be a shielded address (Unified u1... or shielded zs1...).
 * Transparent recipients are rejected unless explicitly allowed, because a
 * transparent output exposes amount and recipient on-chain.
 */
export function createInvoice(
  { invoiceId, amount, recipient, description = '', dueAt = null, issuedAt = null },
  { now = new Date(), allowTransparentRecipient = false } = {},
) {
  if (!isValidZecAmount(amount)) {
    throw new InvoiceError('INVALID_AMOUNT', 'amount must be a positive decimal ZEC string with at most 8 decimals');
  }
  if (typeof recipient !== 'string' || recipient.trim().length === 0) {
    throw new InvoiceError('MISSING_RECIPIENT', 'recipient address is required');
  }
  if (!allowTransparentRecipient && !isShieldedRecipient(recipient)) {
    throw new InvoiceError(
      'TRANSPARENT_RECIPIENT',
      'recipient looks like a transparent (t...) address; use a shielded address so amount and recipient stay private',
    );
  }
  const issued = issuedAt ? new Date(issuedAt) : new Date(now);
  if (Number.isNaN(issued.getTime())) {
    throw new InvoiceError('INVALID_ISSUED_AT', 'issuedAt must be a valid date');
  }
  let dueIso = null;
  if (dueAt !== null) {
    const due = new Date(dueAt);
    if (Number.isNaN(due.getTime())) {
      throw new InvoiceError('INVALID_DUE_AT', 'dueAt must be a valid date');
    }
    if (due.getTime() <= issued.getTime()) {
      throw new InvoiceError('DUE_AT_IN_PAST', 'dueAt must be after issuedAt');
    }
    dueIso = due.toISOString();
  }
  const id = invoiceId ?? `sis_${randomBytes(8).toString('hex')}`;
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{4,64}$/.test(id)) {
    throw new InvoiceError('INVALID_INVOICE_ID', 'invoiceId must be 4-64 chars of [A-Za-z0-9_-]');
  }
  const invoice = {
    v: APP.invoiceVersion,
    invoiceId: id,
    currency: ZCASH.currency,
    amount: amount.trim(),
    recipient: recipient.trim(),
    description,
    descriptionHash: hashCanonical({ invoiceId: id, text: description }),
    dueAt: dueIso,
    issuedAt: issued.toISOString(),
  };
  invoice.criteriaHash = computeCriteriaHash(invoice);
  invoice.memo = buildInvoiceMemo(invoice.criteriaHash);
  return invoice;
}

export function assertInvoiceNotExpired(invoice, now = new Date()) {
  if (!invoice?.dueAt) return;
  const due = new Date(invoice.dueAt);
  const at = now instanceof Date ? now : new Date(now);
  if (at.getTime() > due.getTime()) {
    throw new InvoiceError('INVOICE_EXPIRED', `invoice ${invoice.invoiceId} expired at ${invoice.dueAt}`);
  }
}

export function verifyInvoice(invoice) {
  const problems = [];
  if (!invoice || typeof invoice !== 'object') return { ok: false, problems: ['invoice is not an object'] };
  if (invoice.v !== APP.invoiceVersion) problems.push(`unexpected version ${invoice.v}`);
  if (invoice.currency !== ZCASH.currency) problems.push(`unexpected currency ${invoice.currency}`);
  if (!isValidZecAmount(invoice.amount)) problems.push('invalid amount');
  if (typeof invoice.recipient !== 'string' || invoice.recipient.length === 0) problems.push('missing recipient');
  if (invoice.descriptionHash !== hashCanonical({ invoiceId: invoice.invoiceId, text: invoice.description ?? '' })) {
    problems.push('descriptionHash does not match description');
  }
  if (invoice.criteriaHash !== computeCriteriaHash(invoice)) {
    problems.push('criteriaHash does not match invoice terms');
  }
  if (invoice.memo !== undefined && invoice.memo !== null) {
    try {
      if (invoice.memo !== buildInvoiceMemo(invoice.criteriaHash)) {
        problems.push('memo does not match criteriaHash');
      }
    } catch {
      problems.push('memo cannot be derived from criteriaHash');
    }
  }
  return { ok: problems.length === 0, problems };
}

function toBase64Url(text) {
  return Buffer.from(text, 'utf8').toString('base64url');
}

function fromBase64Url(data) {
  return Buffer.from(data, 'base64url').toString('utf8');
}

/**
 * Payment link. The invoice terms (amount, recipient, ...) are encoded in the
 * URL fragment (`#inv=...`), which browsers do NOT send to a server — so the
 * hosted page never learns the amount or the recipient.
 */
export function createInvoiceLink(invoice, baseUrl = 'https://shielded-invoice.example/pay') {
  const payload = {
    v: invoice.v,
    invoiceId: invoice.invoiceId,
    currency: invoice.currency,
    amount: invoice.amount,
    recipient: invoice.recipient,
    description: invoice.description ?? '',
    dueAt: invoice.dueAt ?? null,
    issuedAt: invoice.issuedAt,
    descriptionHash: invoice.descriptionHash,
    criteriaHash: invoice.criteriaHash,
  };
  const url = new URL(baseUrl);
  url.hash = `inv=${toBase64Url(JSON.stringify(payload))}`;
  return url.toString();
}

export function parseInvoiceLink(link) {
  const url = new URL(link);
  const rawHash = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash;
  const params = new URLSearchParams(rawHash);
  const inv = params.get('inv');
  if (!inv) throw new InvoiceError('MISSING_FRAGMENT', 'invoice link has no #inv= fragment');
  let payload;
  try {
    payload = JSON.parse(fromBase64Url(inv));
  } catch {
    throw new InvoiceError('BAD_FRAGMENT', 'invoice fragment is not valid base64url JSON');
  }
  const invoice = { ...payload, memo: null };
  const check = verifyInvoice(invoice);
  if (!check.ok) throw new InvoiceError('TAMPERED_INVOICE', check.problems.join('; '));
  invoice.memo = buildInvoiceMemo(invoice.criteriaHash);
  return invoice;
}
