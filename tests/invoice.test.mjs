import test from 'node:test';
import assert from 'node:assert/strict';
import {
  InvoiceError,
  canonicalJson,
  createInvoice,
  createInvoiceLink,
  parseInvoiceLink,
  buildInvoiceMemo,
  parseMemoTag,
  memoMatchesInvoice,
  assertInvoiceNotExpired,
  verifyInvoice,
  isValidZecAmount,
  isShieldedRecipient,
} from '../src/invoice.mjs';

const SHIELDED = `u1test${'a'.repeat(120)}`;
const NOW = new Date('2026-12-26T08:00:00.000Z');

function baseInvoice(overrides = {}) {
  return createInvoice(
    {
      invoiceId: 'sis_test_0001',
      amount: '0.025',
      recipient: SHIELDED,
      description: 'consulting invoice',
      dueAt: '2026-12-27T08:00:00.000Z',
      ...overrides,
    },
    { now: NOW },
  );
}

test('canonicalJson is key-order independent', () => {
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: 3 } }), canonicalJson({ a: { c: 3, d: 2 }, b: 1 }));
  assert.equal(canonicalJson([2, 1]), '[2,1]');
});

test('createInvoice produces a deterministic commitment and memo', () => {
  const invoice = baseInvoice();
  assert.equal(invoice.v, 'sis-invoice/v1');
  assert.equal(invoice.currency, 'ZEC');
  assert.match(invoice.criteriaHash, /^0x[0-9a-f]{64}$/);
  assert.match(invoice.memo, /^SIS1:[0-9a-f]{32}$/);
  assert.ok(new TextEncoder().encode(invoice.memo).length <= 512);
  assert.equal(invoice.memo, buildInvoiceMemo(invoice.criteriaHash));
  assert.equal(invoice.criteriaHash, baseInvoice().criteriaHash);
  assert.equal(verifyInvoice(invoice).ok, true);
  assert.equal(memoMatchesInvoice(invoice.memo, invoice), true);
  assert.equal(parseMemoTag(invoice.memo), invoice.criteriaHash.slice(2, 34));
});

test('criteriaHash changes when terms change', () => {
  const a = baseInvoice();
  const b = baseInvoice({ amount: '0.026' });
  const c = baseInvoice({ recipient: `u1other${'b'.repeat(110)}` });
  assert.notEqual(a.criteriaHash, b.criteriaHash);
  assert.notEqual(a.criteriaHash, c.criteriaHash);
});

test('amount validation: positive decimal string with at most 8 decimals', () => {
  for (const good of ['0.00000001', '1', '12.5', '100']) assert.equal(isValidZecAmount(good), true, good);
  for (const bad of ['0', '0.0', '-1', '1.123456789', '1e3', 'abc', ' 1', '']) {
    assert.equal(isValidZecAmount(bad), false, bad);
  }
  assert.throws(() => baseInvoice({ amount: '0.000000001' }), (e) => e instanceof InvoiceError && e.code === 'INVALID_AMOUNT');
  assert.throws(() => baseInvoice({ amount: '0' }), (e) => e.code === 'INVALID_AMOUNT');
});

test('transparent recipients are rejected unless explicitly allowed', () => {
  assert.equal(isShieldedRecipient('t1abc'), false);
  assert.equal(isShieldedRecipient(SHIELDED), true);
  assert.throws(() => baseInvoice({ recipient: 't1transparentaddress' }), (e) => e.code === 'TRANSPARENT_RECIPIENT');
  const allowed = createInvoice(
    { invoiceId: 'sis_test_0002', amount: '0.01', recipient: 't1transparentaddress' },
    { now: NOW, allowTransparentRecipient: true },
  );
  assert.equal(allowed.recipient, 't1transparentaddress');
});

test('dueAt must be after issuedAt', () => {
  assert.throws(
    () => createInvoice({ invoiceId: 'sis_test_0003', amount: '0.01', recipient: SHIELDED, dueAt: '2026-12-25T00:00:00Z' }, { now: NOW }),
    (e) => e.code === 'DUE_AT_IN_PAST',
  );
});

test('invoice link carries terms only in the URL fragment (never the query)', () => {
  const invoice = baseInvoice();
  const link = createInvoiceLink(invoice, 'https://shielded-invoice.local/pay');
  const url = new URL(link);
  assert.equal(url.search, '');
  assert.ok(url.hash.startsWith('#inv='));
  const parsed = parseInvoiceLink(link);
  assert.equal(parsed.criteriaHash, invoice.criteriaHash);
  assert.equal(parsed.amount, invoice.amount);
  assert.equal(parsed.recipient, invoice.recipient);
  assert.equal(parsed.memo, invoice.memo);
  assert.equal(parsed.descriptionHash, invoice.descriptionHash);
});

test('tampered invoice link is rejected', () => {
  const invoice = baseInvoice();
  const link = createInvoiceLink(invoice, 'https://shielded-invoice.local/pay');
  const url = new URL(link);
  const payload = JSON.parse(Buffer.from(url.hash.slice('#inv='.length), 'base64url').toString('utf8'));
  payload.amount = '0.001';
  url.hash = `inv=${Buffer.from(JSON.stringify(payload)).toString('base64url')}`;
  assert.throws(() => parseInvoiceLink(url.toString()), (e) => e.code === 'TAMPERED_INVOICE');
});

test('expired invoice is caught by assertInvoiceNotExpired', () => {
  const invoice = createInvoice(
    {
      invoiceId: 'sis_test_0004',
      amount: '0.01',
      recipient: SHIELDED,
      dueAt: new Date(NOW.getTime() - 1000).toISOString(),
      issuedAt: new Date(NOW.getTime() - 60000).toISOString(),
    },
    { now: NOW },
  );
  assert.doesNotThrow(() => assertInvoiceNotExpired(invoice, new Date(NOW.getTime() - 2000)));
  assert.throws(() => assertInvoiceNotExpired(invoice, NOW), (e) => e.code === 'INVOICE_EXPIRED');
});

test('verifyInvoice fingerprints tampering', () => {
  const invoice = baseInvoice();
  assert.equal(verifyInvoice({ ...invoice, amount: '9' }).ok, false);
  assert.equal(verifyInvoice({ ...invoice, memo: 'SIS1:00000000000000000000000000000000' }).ok, false);
  assert.equal(verifyInvoice(null).ok, false);
});
