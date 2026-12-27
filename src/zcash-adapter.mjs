// NoirWallet Zcash Wallet Adapter integration for invoice payment.
//
// Real package: @rhea-finance/zcash-wallet-adapter@0.2.14
//   - Node / tests import the React-free subpaths:
//       '@rhea-finance/zcash-wallet-adapter/noir-wallet'  (NoirZcashWalletAdapter)
//       '@rhea-finance/zcash-wallet-adapter/core'         (WalletStore)
//     The package root ('@rhea-finance/zcash-wallet-adapter') also exports the
//     React UI, whose WalletSelector imports styles.css — not loadable in plain
//     Node ESM. Browser bundles use the root (see docs/PRIVACY_MODEL.md).
//
// Payment goes through the wallet's zcash_sendTransaction RPC:
//   adapter.signAndSendTransaction({ to, amount, memo, fundingSource: 'shielded' })
// The wallet performs UTXO selection, fee calculation, shielded proof
// generation and broadcast; the dApp only ever receives the txid.
import { createHash, randomBytes } from 'node:crypto';
import { NoirZcashWalletAdapter } from '@rhea-finance/zcash-wallet-adapter/noir-wallet';
import { WalletStore } from '@rhea-finance/zcash-wallet-adapter/core';
import { ZCASH } from './config.mjs';
import policy from '../review-policy.json' with { type: 'json' };
const mockProviders = new WeakSet();
import {
  InvoiceError,
  assertInvoiceNotExpired,
  assertMemoFits,
  buildInvoiceMemo,
  verifyInvoice,
} from './invoice.mjs';

export class ZcashPaymentError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'ZcashPaymentError';
    this.code = code;
    if (cause) this.cause = cause;
  }
}

/** Build the real Noir Wallet adapter (injected window.noirwallet.zcash or an explicit provider). */
export function createNoirWalletAdapter({ network = ZCASH.network, provider, window: browserWindow, detectionTimeout } = {}) {
  const options = { network };
  if (provider) options.provider = provider;
  if (browserWindow) options.window = browserWindow;
  if (detectionTimeout !== undefined) options.detectionTimeout = detectionTimeout;
  return new NoirZcashWalletAdapter(options);
}

/** WalletStore wrapper (same as README: store.registerAdapter(adapter); store.connect(adapter.name)). */
export function createWalletStore(adapter, options) {
  const store = new WalletStore(options);
  store.registerAdapter(adapter);
  return store;
}

/**
 * Connect (if needed) and return the shielded address. The adapter's primary
 * `address` is the shielded address by default; we assert it explicitly so a
 * transparent-only connection is never used for a "shielded" payment.
 */
export async function connectShieldedWallet(adapter) {
  if (!adapter.isConnected) {
    await adapter.connect();
  }
  const shieldedAddress = adapter.shieldedAddress;
  if (!shieldedAddress) {
    throw new ZcashPaymentError(
      'NO_SHIELDED_ADDRESS',
      'connected account exposes no shielded address; refusing to fall back to a transparent address',
    );
  }
  if (!String(adapter.chainId ?? '').startsWith('zcash:')) {
    throw new ZcashPaymentError('BAD_CHAIN', `unexpected chainId ${adapter.chainId}`);
  }
  return {
    wallet: adapter.name,
    chainId: adapter.chainId,
    shieldedAddress,
    transparentAddress: adapter.transparentAddress,
  };
}

/** Build the exact zcash_sendTransaction request for an invoice (shielded funding only). */
export function buildShieldedPaymentRequest(invoice) {
  const check = verifyInvoice(invoice);
  if (!check.ok) {
    throw new ZcashPaymentError('INVALID_INVOICE', check.problems.join('; '));
  }
  const memo = invoice.memo ?? buildInvoiceMemo(invoice.criteriaHash);
  assertMemoFits(memo);
  return Object.freeze({
    to: invoice.recipient,
    amount: invoice.amount,
    memo,
    fundingSource: 'shielded',
  });
}

/**
 * Pay an invoice from the wallet's shielded balance.
 * Returns a minimal payment proof: rail, network, txid, submittedAt, fundingSource.
 * The payer's address is NOT included (it never needs to leave the wallet).
 */
export async function payInvoiceWithShieldedZec(adapter, invoice, { now = new Date() } = {}) {
  if (!adapter?.isConnected) {
    throw new ZcashPaymentError('WALLET_NOT_CONNECTED', 'connect the Noir Wallet before paying an invoice');
  }
  // Only an in-memory provider created by this module can reach the adapter.
  // Manual approval belongs to a separate future review, never a runtime switch.
  if (!mockProviders.has(adapter.provider) || adapter.provider.__mock !== true ||
      policy.mode !== 'dry-run' || policy.allowBroadcast !== false || policy.zec.manualApproval !== false) {
    throw new ZcashPaymentError('LIVE_DISABLED', 'Only the local mock provider is enabled');
  }
  let request;
  try {
    assertInvoiceNotExpired(invoice, now);
    request = buildShieldedPaymentRequest(invoice);
  } catch (error) {
    if (error instanceof InvoiceError) throw new ZcashPaymentError(error.code, error.message, error);
    throw error;
  }
  let txid;
  try {
    txid = await adapter.signAndSendTransaction(request);
  } catch (error) {
    const code = error?.code ?? 'SEND_FAILED';
    throw new ZcashPaymentError('SEND_FAILED', `zcash_sendTransaction failed: ${error?.message ?? error}`, error);
  }
  if (typeof txid !== 'string' || !ZCASH.txidPattern.test(txid)) {
    throw new ZcashPaymentError('INVALID_TXID', `wallet returned an invalid txid: ${String(txid).slice(0, 24)}`);
  }
  const simulated = adapter.provider?.__mock === true;
  return {
    rail: 'zcash-shielded',
    network: adapter.chainId,
    txid: txid.toLowerCase(),
    submittedAt: new Date(now).toISOString(),
    fundingSource: 'shielded',
    simulated,
  };
}

/**
 * Deterministic in-memory mock of window.noirwallet.zcash (the NoirZcashProvider
 * interface: request/on/removeListener/disconnect). Used ONLY for dry-runs,
 * tests and the local demo page — it never talks to a wallet or the network.
 */
export function createMockNoirProvider({
  shieldedAddress = `u1mock${'q'.repeat(130)}`,
  transparentAddress = `tmock${'0'.repeat(30)}`,
  shieldedBalance = '1.00000000',
} = {}) {
  const listeners = new Map();
  const state = {
    connected: true,
    txCounter: 0,
    nextSendError: null,
    balance: shieldedBalance,
    accounts: [
      {
        id: 'mock-account-0',
        label: 'Mock Account',
        walletId: 'mock-wallet',
        accountId: '0',
        addresses: { transparent: transparentAddress, shielded: shieldedAddress },
      },
    ],
  };
  const connection = () => ({
    transparent: transparentAddress,
    shielded: shieldedAddress,
    accounts: state.accounts,
  });
  const calls = [];
  const sendCalls = [];
  const mockTxid = (label) => createHash('sha256').update(label).digest('hex');

  const emit = (event, ...args) => {
    for (const handler of listeners.get(event) ?? []) handler(...args);
  };

  const provider = {
    __mock: true,
    calls,
    sendCalls,
    emit,
    state,
    on(event, handler) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(handler);
    },
    removeListener(event, handler) {
      listeners.get(event)?.delete(handler);
    },
    async disconnect() {
      state.connected = false;
      emit('disconnect');
    },
    /** Test control: make the next zcash_sendTransaction fail (e.g. user rejection 4001). */
    rejectNextSend(code = 4001, message = 'User rejected the request') {
      state.nextSendError = { code, message };
    },
    async request({ method, params }) {
      calls.push({ method, params });
      switch (method) {
        case 'zcash_requestAccounts':
        case 'zcash_getAccounts':
        case 'zcash_getAddresses':
          return state.connected ? connection() : null;
        case 'zcash_getBalance': {
          const accounts = [
            {
              id: 'mock-account-0',
              walletId: 'mock-wallet',
              accountId: '0',
              balance: { transparent: '0', shielded: state.balance, total: state.balance, available: state.balance },
              synced: true,
            },
          ];
          return { transparent: '0', shielded: state.balance, total: state.balance, available: state.balance, accounts };
        }
        case 'zcash_getPublicKey': {
          const signingMode = params?.[0]?.signingMode ?? 'current';
          return { pubkey: `02${'ab'.repeat(32)}`, address: shieldedAddress, signingMode };
        }
        case 'zcash_signMessage': {
          const signingMode = params?.[1]?.signingMode ?? 'current';
          return {
            signature: '00'.repeat(64),
            pubkey: `02${'ab'.repeat(32)}`,
            address: shieldedAddress,
            signingMode,
          };
        }
        case 'zcash_sendTransaction': {
          const tx = params?.[0] ?? {};
          sendCalls.push(JSON.parse(JSON.stringify(tx)));
          if (state.nextSendError) {
            const { code, message } = state.nextSendError;
            state.nextSendError = null;
            const error = new Error(message);
            error.code = code;
            throw error;
          }
          state.txCounter += 1;
          return mockTxid(`mock-zcash-tx|${state.txCounter}|${tx.to}|${tx.amount}|${tx.memo ?? ''}`);
        }
        case 'zcash_getMaxTransfer':
          return { maxAmount: '0.99900000', fee: '0.00001000' };
        case 'zcash_getTransactionHistory':
          return [];
        case 'zcash_shieldFunds':
          state.txCounter += 1;
          return mockTxid(`mock-zcash-shield|${state.txCounter}`);
        case 'zcash_disconnect':
          state.connected = false;
          return null;
        default: {
          const error = new Error(`mock provider: unsupported method ${method}`);
          error.code = -32601;
          throw error;
        }
      }
    },
  };
  mockProviders.add(provider);
  return provider;
}

/** Convenience: a connected adapter backed by the mock provider (dry-run / tests only). */
export async function createMockWallet({ network = ZCASH.network, ...mockOptions } = {}) {
  const provider = createMockNoirProvider(mockOptions);
  const adapter = createNoirWalletAdapter({ network, provider });
  await connectShieldedWallet(adapter);
  return { adapter, provider };
}

export function randomHex(bytes = 16) {
  return randomBytes(bytes).toString('hex');
}
