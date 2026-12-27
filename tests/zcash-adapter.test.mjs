import test from 'node:test';
import assert from 'node:assert/strict';
import { createInvoice } from '../src/invoice.mjs';
import {
  ZcashPaymentError,
  createNoirWalletAdapter,
  createWalletStore,
  connectShieldedWallet,
  createMockWallet,
  createMockNoirProvider,
  payInvoiceWithShieldedZec,
  buildShieldedPaymentRequest,
} from '../src/zcash-adapter.mjs';

const MERCHANT = `u1merchant${'z'.repeat(120)}`;
const NOW = new Date('2026-12-26T08:00:00.000Z');

function invoice(overrides = {}) {
  return createInvoice(
    {
      invoiceId: 'sis_pay_0001',
      amount: '0.025',
      recipient: MERCHANT,
      description: 'test invoice',
      dueAt: '2026-12-27T08:00:00.000Z',
      ...overrides,
    },
    { now: NOW },
  );
}

test('real NoirZcashWalletAdapter + mock provider: connect exposes the shielded address first', async () => {
  const { adapter, provider } = await createMockWallet();
  assert.equal(adapter.name, 'noir-zcash-wallet');
  assert.equal(adapter.chainId, 'zcash:mainnet');
  assert.equal(adapter.isConnected, true);
  assert.equal(adapter.address, adapter.shieldedAddress, 'primary address must be the shielded address');
  assert.ok(adapter.shieldedAddress !== adapter.transparentAddress);
  assert.equal(provider.calls[0].method, 'zcash_requestAccounts');
  const info = await connectShieldedWallet(adapter);
  assert.equal(info.shieldedAddress, adapter.shieldedAddress);
  assert.equal(info.chainId, 'zcash:mainnet');
});

test('payInvoiceWithShieldedZec sends zcash_sendTransaction with fundingSource shielded + invoice memo', async () => {
  const { adapter, provider } = await createMockWallet();
  const inv = invoice();
  const payment = await payInvoiceWithShieldedZec(adapter, inv, { now: NOW });
  assert.equal(payment.rail, 'zcash-shielded');
  assert.equal(payment.network, 'zcash:mainnet');
  assert.equal(payment.fundingSource, 'shielded');
  assert.match(payment.txid, /^[0-9a-f]{64}$/);
  assert.equal(payment.submittedAt, NOW.toISOString());
  assert.equal(payment.simulated, true);
  assert.equal(provider.sendCalls.length, 1);
  const sent = provider.sendCalls[0];
  assert.deepEqual(sent, {
    to: inv.recipient,
    amount: inv.amount,
    memo: inv.memo,
    fundingSource: 'shielded',
  });
  assert.equal('from' in payment, false, 'payment proof must not carry the payer address');
  assert.equal(provider.calls.some((c) => c.method === 'zcash_sendTransaction'), true);
});

test('payment request is built only for a verified invoice', () => {
  const inv = invoice();
  const request = buildShieldedPaymentRequest(inv);
  assert.equal(request.fundingSource, 'shielded');
  assert.equal(request.memo, inv.memo);
  assert.throws(() => buildShieldedPaymentRequest({ ...inv, amount: '99' }), (e) => e instanceof ZcashPaymentError && e.code === 'INVALID_INVOICE');
});

test('paying without a connected wallet fails fast', async () => {
  const provider = createMockNoirProvider();
  const adapter = createNoirWalletAdapter({ provider });
  assert.equal(adapter.isConnected, false);
  await assert.rejects(payInvoiceWithShieldedZec(adapter, invoice(), { now: NOW }), (e) => e.code === 'WALLET_NOT_CONNECTED');
  assert.equal(provider.sendCalls.length, 0);
});

test('expired invoice is rejected before any zcash_sendTransaction call', async () => {
  const { adapter, provider } = await createMockWallet();
  const expired = createInvoice(
    {
      invoiceId: 'sis_pay_0002',
      amount: '0.01',
      recipient: MERCHANT,
      dueAt: new Date(NOW.getTime() - 1000).toISOString(),
      issuedAt: new Date(NOW.getTime() - 60000).toISOString(),
    },
    { now: NOW },
  );
  await assert.rejects(payInvoiceWithShieldedZec(adapter, expired, { now: NOW }), (e) => e.code === 'INVOICE_EXPIRED');
  assert.equal(provider.sendCalls.length, 0);
});

test('user rejection (code 4001) surfaces as SEND_FAILED and keeps the connection', async () => {
  const { adapter, provider } = await createMockWallet();
  provider.rejectNextSend(4001, 'User rejected the request');
  await assert.rejects(payInvoiceWithShieldedZec(adapter, invoice(), { now: NOW }), (e) => {
    assert.equal(e.code, 'SEND_FAILED');
    assert.match(e.message, /rejected/i);
    return true;
  });
  assert.equal(adapter.isConnected, true, 'transaction rejection must not disconnect the wallet');
});

test('invalid txid from the provider is rejected', async () => {
  const { adapter, provider } = await createMockWallet();
  const original = provider.request.bind(provider);
  provider.request = async (args) => {
    if (args.method === 'zcash_sendTransaction') return 'not-a-txid';
    return original(args);
  };
  await assert.rejects(payInvoiceWithShieldedZec(adapter, invoice(), { now: NOW }), (e) => e.code === 'INVALID_TXID');
});

test('adapter explicitly refuses PCZT signing (no pretending EVM-style signing)', async () => {
  const { adapter } = await createMockWallet();
  await assert.rejects(adapter.signTransaction({ pczt: 'x', network: 'mainnet' }), /PCZT|not expose|not support/i);
});

test('WalletStore connects the adapter by name and exposes the shielded snapshot', async () => {
  const provider = createMockNoirProvider();
  const adapter = createNoirWalletAdapter({ provider });
  const store = createWalletStore(adapter);
  await store.connect(adapter.name);
  const snap = store.getSnapshot();
  assert.equal(snap.isConnected, true);
  assert.equal(snap.shieldedAddress, adapter.shieldedAddress);
  assert.equal(snap.chainId, 'zcash:mainnet');
  const payment = await payInvoiceWithShieldedZec(adapter, invoice(), { now: NOW });
  assert.match(payment.txid, /^[0-9a-f]{64}$/);
});
