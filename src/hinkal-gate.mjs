// Hinkal (BNB Chain mainnet) — PRE-APPROVAL GATE + CHECKLIST ADAPTER.
//
// This module NEVER executes a Hinkal deposit/transfer/withdraw and never
// signs or sends a BNB Chain transaction. `HINKAL.realFundsAllowed` is false
// and there is no execution code path at all: a plan can only reach
// "APPROVED_DRYRUN_ONLY" after an explicit approval record exists.
//
// Facts (hinkal.io/docs, fetched 2026-12-26):
//   - BNB Chain (chainId 56) is mainnet-live. There is no BNB testnet
//     (testnets are Arc Testnet 5042002 and Tron Nile 3448148188 only).
//   - SDK package: @hinkal/common@0.4.2 (npm, MIT) — resolves (242 packages).
//   - API base: https://api.hinkal.io (GET /ping, GET /supported-chains ...).
import { isAddress } from 'viem';
import { HINKAL } from './config.mjs';

export class HinkalGateError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'HinkalGateError';
    this.code = code;
  }
}

export const HINKAL_FLOW_CALLS = Object.freeze({
  'public-to-private': {
    sdk: 'hinkal.deposit(56, [token], [amountUnits])',
    api: 'POST /deposit',
    whatIsPrivate: 'after the deposit confirms, the private balance is not visible on public ledgers',
  },
  'private-to-private': {
    sdk: 'hinkal.transfer(56, [token], [amountUnits], recipientInfo)',
    api: 'POST /transfer',
    whatIsPrivate: 'sender, recipient and amount stay off the public ledger',
  },
  'private-to-public': {
    sdk: 'hinkal.withdraw(56, [token], [amountUnits], recipientAddress, false)',
    api: 'POST /withdraw',
    whatIsPrivate: 'sender and history stay private; the recipient and final amount are public',
  },
  'public-to-public-private-routing': {
    sdk: 'hinkal.depositAndWithdraw(56, token, [amountUnits], [recipientAddress])',
    api: 'POST /deposit + scheduled /withdraw (relayer)',
    whatIsPrivate: 'no on-chain link between sender and recipient; both public legs are visible',
  },
});

function isIsoDate(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

/**
 * Build a Hinkal mainnet E2E pre-approval plan ($1~5 probe only).
 * Returns a plan with `valid`, `problems`, `gate`, `checklist`, `dryRun`.
 */
export function createHinkalPreApprovalPlan(input = {}) {
  const problems = [];
  const {
    flowType,
    token = {},
    amountUsd,
    amountUnits,
    walletAddress,
    recipientAddress,
    recipientInfo,
    invoiceId,
    chainId = HINKAL.mainnetChainId,
  } = input;

  if (!HINKAL.flows.includes(flowType)) {
    problems.push(`flowType must be one of: ${HINKAL.flows.join(', ')}`);
  }
  if (chainId !== HINKAL.mainnetChainId) {
    problems.push(`Hinkal BNB E2E must use BNB Chain mainnet (chainId 56); got ${chainId}`);
  }
  if (typeof amountUsd !== 'number' || !Number.isFinite(amountUsd)) {
    problems.push('amountUsd must be a number');
  } else if (amountUsd < HINKAL.amountFloorUsd || amountUsd > HINKAL.amountCapUsd) {
    problems.push(`amountUsd must be within $${HINKAL.amountFloorUsd}~$${HINKAL.amountCapUsd} (got $${amountUsd})`);
  }
  if (token.address !== undefined && !isAddress(token.address)) {
    problems.push('token.address must be a valid EVM address');
  }
  if (token.address && typeof token.decimals === 'number' && amountUnits !== undefined) {
    const units = BigInt(amountUnits);
    const expected = BigInt(Math.round(amountUsd * 10 ** token.decimals));
    if (units !== expected) {
      problems.push(`amountUnits (${units}) does not match amountUsd × 10^${token.decimals} (${expected})`);
    }
  }
  if (!isAddress(walletAddress ?? '')) {
    problems.push('walletAddress must be a valid EVM address');
  }
  if (['private-to-private', 'private-to-public', 'public-to-public-private-routing'].includes(flowType)) {
    if (!isAddress(recipientAddress ?? '')) problems.push('recipientAddress (public EVM address) is required for this flow');
  }
  if (flowType === 'private-to-private') {
    const parts = typeof recipientInfo === 'string' ? recipientInfo.split(',') : [];
    if (parts.length !== 5) {
      problems.push('recipientInfo (from hinkal.getRecipientInfo()) must be the 5-part comma-separated string');
    }
  }

  const valid = problems.length === 0;
  const plan = {
    kind: 'hinkal-pre-approval-plan',
    createdAt: new Date().toISOString(),
    valid,
    problems,
    chainId: HINKAL.mainnetChainId,
    flowType: flowType ?? null,
    token: { symbol: token.symbol ?? null, address: token.address ?? null, decimals: token.decimals ?? null },
    amountUsd: amountUsd ?? null,
    amountUnits: amountUnits !== undefined ? String(amountUnits) : null,
    walletAddress: walletAddress ?? null,
    recipientAddress: recipientAddress ?? null,
    recipientInfo: recipientInfo ?? null,
    invoiceId: invoiceId ?? null,
    realFundsAllowed: HINKAL.realFundsAllowed,
    executionEnabled: false,
    gate: {
      state: valid ? 'AWAITING_APPROVAL' : 'BLOCKED_INVALID_PLAN',
      requiresExplicitApproval: true,
      approved: false,
      approver: null,
      maxAmountUsd: null,
    },
    dryRun: HINKAL_FLOW_CALLS[flowType] ?? null,
    checklist: buildHinkalChecklist({ flowType, token, amountUsd, walletAddress, recipientAddress }),
    notes: [
      'No transaction is signed or sent by this scaffold. Execution stays disabled until a real approval record exists AND an operator runs the documented steps by hand.',
      'BNB Chain mainnet only (Hinkal has no BNB testnet). Keep the probe at $1~5 and use a wallet that holds only that amount + a little BNB for gas.',
    ],
  };
  return plan;
}

export function buildHinkalChecklist({ flowType, token, amountUsd, walletAddress, recipientAddress } = {}) {
  return [
    {
      id: 'approval',
      required: true,
      text: '미닉님 explicit approval recorded (approval record: approver, approvedAt, expiresAt ≤ 24h, maxAmountUsd, invoiceId, scope=hinkal-bnb-mainnet-e2e)',
    },
    {
      id: 'amount-cap',
      required: true,
      text: `amount within $${HINKAL.amountFloorUsd}~$${HINKAL.amountCapUsd} cap (plan: $${amountUsd ?? '?'}) — no larger mainnet test`,
    },
    {
      id: 'chain',
      required: true,
      text: 'wallet network = BNB Smart Chain mainnet (chainId 56, e.g. https://bsc-dataseed.bnbchain.org)',
    },
    {
      id: 'wallet-funds',
      required: true,
      text: `wallet ${walletAddress ?? '<wallet>'} holds the probe token + a small BNB gas balance; do not reuse the main wallet`,
    },
    {
      id: 'token',
      required: true,
      text: `token ${token?.symbol ?? '<token>'} (${token?.address ?? '<address>'}) confirmed in GET ${HINKAL.apiBase}/supported-tokens for chain 56`,
    },
    {
      id: 'session',
      required: true,
      text: 'Hinkal session ready: SDK prepareEthersHinkal(signer, config) / prepareEthersHinkalWithEnclaveSignIn, or API POST /create-session (secp256k1 payload signature)',
    },
    {
      id: 'flow',
      required: true,
      text: `flow ${flowType ?? '<flow>'} — call per docs: ${HINKAL_FLOW_CALLS[flowType]?.sdk ?? '<see hinkal.io/docs>'}`,
    },
    {
      id: 'recipient',
      required: flowType !== 'public-to-private',
      text: `recipient: ${recipientAddress ?? '(private balance / see flow)'} — for private-to-private pass hinkal.getRecipientInfo() as-is (never reformat)`,
    },
    {
      id: 'record-tx',
      required: true,
      text: 'record tx hash + BscScan link (https://bscscan.com/tx/<hash>), flow, token, amountUnits, timestamp in the settlement report',
    },
    {
      id: 'receipt',
      required: true,
      text: 'issue a receipt whose payment rail is the Hinkal mainnet txid (extends the shielded receipt with a second rail after the ZEC core flow works)',
    },
    {
      id: 'secrets',
      required: true,
      text: 'no private key / seed phrase / session signature in repo, docs, chat or logs; signing stays inside the wallet',
    },
  ];
}

/**
 * Evaluate the gate against an approval record. Even an approved plan can only
 * be "APPROVED_DRYRUN_ONLY" because REAL_FUNDS_ALLOWED is false in this scaffold.
 */
export function evaluateHinkalGate(plan, approval = null, { now = new Date() } = {}) {
  if (!plan?.valid) {
    return { decision: 'BLOCKED_INVALID_PLAN', canExecute: false, reasons: plan?.problems ?? ['invalid plan'] };
  }
  if (!approval) {
    return {
      decision: 'AWAITING_APPROVAL',
      canExecute: false,
      reasons: ['no approval record — provide { approver, approvedAt, expiresAt, maxAmountUsd, scope }'],
    };
  }
  const reasons = [];
  if (approval.approved !== true) reasons.push('approval.approved is not true');
  if (typeof approval.approver !== 'string' || approval.approver.length === 0) reasons.push('approver missing');
  if (!isIsoDate(approval.approvedAt)) reasons.push('approvedAt invalid');
  if (!isIsoDate(approval.expiresAt)) reasons.push('expiresAt invalid');
  else if (new Date(approval.expiresAt).getTime() < new Date(now).getTime()) reasons.push('approval expired');
  if (approval.scope !== 'hinkal-bnb-mainnet-e2e') reasons.push('scope must be hinkal-bnb-mainnet-e2e');
  if (typeof approval.maxAmountUsd !== 'number' || approval.maxAmountUsd > HINKAL.amountCapUsd) {
    reasons.push(`approval.maxAmountUsd must be a number ≤ ${HINKAL.amountCapUsd}`);
  } else if (typeof plan.amountUsd === 'number' && plan.amountUsd > approval.maxAmountUsd) {
    reasons.push(`plan amount $${plan.amountUsd} exceeds approved max $${approval.maxAmountUsd}`);
  }
  if (approval.invoiceId && plan.invoiceId && approval.invoiceId !== plan.invoiceId) {
    reasons.push('approval.invoiceId does not match plan');
  }
  if (reasons.length > 0) {
    return { decision: 'AWAITING_APPROVAL', canExecute: false, reasons };
  }
  return {
    decision: HINKAL.realFundsAllowed ? 'WOULD_EXECUTE' : 'APPROVED_DRYRUN_ONLY',
    canExecute: HINKAL.realFundsAllowed === true && plan.executionEnabled === true,
    reasons: ['approval record valid', 'HINKAL.realFundsAllowed=false and executionEnabled=false → execution stays disabled'],
  };
}

/** Read-only availability probe: GET /ping + GET /supported-chains. Makes no transaction. */
export async function checkHinkalReadOnly({ fetchFn = globalThis.fetch, timeoutMs = 10000 } = {}) {
  const out = { base: HINKAL.apiBase, reachable: false, ping: null, bnbMainnetSupported: false, chains: [], error: null };
  try {
    const signal = AbortSignal.timeout(timeoutMs);
    const pingRes = await fetchFn(`${HINKAL.apiBase}/ping`, { signal });
    out.ping = await pingRes.json();
    out.reachable = pingRes.ok;
    const chainsRes = await fetchFn(`${HINKAL.apiBase}/supported-chains`, { signal });
    const chainsJson = await chainsRes.json();
    out.chains = (chainsJson.chains ?? []).map((c) => ({ chainId: c.chainId, name: c.name }));
    out.bnbMainnetSupported = out.chains.some((c) => c.chainId === HINKAL.mainnetChainId);
  } catch (error) {
    out.error = error?.message ?? String(error);
  }
  return out;
}
