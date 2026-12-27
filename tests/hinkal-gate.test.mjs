import test from 'node:test';
import assert from 'node:assert/strict';
import * as gateModule from '../src/hinkal-gate.mjs';
import { HINKAL } from '../src/config.mjs';
import {
  checkHinkalReadOnly,
  createHinkalPreApprovalPlan,
  evaluateHinkalGate,
  HINKAL_FLOW_CALLS,
} from '../src/hinkal-gate.mjs';

const TOKEN = { symbol: 'USDT', address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 };
const WALLET = '0x000000000000000000000000000000000000bEEF';
const RECIPIENT = '0x000000000000000000000000000000000000cafe';

function plan(overrides = {}) {
  return createHinkalPreApprovalPlan({
    flowType: 'public-to-private',
    token: TOKEN,
    amountUsd: 2,
    amountUnits: '2000000000000000000',
    walletAddress: WALLET,
    invoiceId: 'sis_dryrun_0001',
    ...overrides,
  });
}

function approval(overrides = {}) {
  const now = Date.now();
  return {
    approved: true,
    approver: 'minik',
    approvedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 3600_000).toISOString(),
    maxAmountUsd: 5,
    scope: 'hinkal-bnb-mainnet-e2e',
    invoiceId: 'sis_dryrun_0001',
    ...overrides,
  };
}

test('scaffold hard disables real funds and exposes no execution function', () => {
  assert.equal(HINKAL.realFundsAllowed, false);
  const names = Object.keys(gateModule).filter((k) => typeof gateModule[k] === 'function');
  const execLike = names.filter((n) => /^(execute|send|deposit|transfer|withdraw|sign)/i.test(n));
  assert.deepEqual(execLike, []);
  assert.ok(names.includes('createHinkalPreApprovalPlan'));
  assert.ok(names.includes('evaluateHinkalGate'));
});

test('valid $2 plan on BNB mainnet is built but stays AWAITING_APPROVAL', () => {
  const p = plan();
  assert.equal(p.valid, true, p.problems.join('; '));
  assert.equal(p.chainId, 56);
  assert.equal(p.realFundsAllowed, false);
  assert.equal(p.executionEnabled, false);
  assert.equal(p.gate.state, 'AWAITING_APPROVAL');
  assert.equal(p.checklist.length, 11);
  assert.ok(p.checklist.some((c) => c.id === 'approval'));
  assert.equal(p.dryRun.sdk, HINKAL_FLOW_CALLS['public-to-private'].sdk);
  const verdict = evaluateHinkalGate(p, null);
  assert.equal(verdict.decision, 'AWAITING_APPROVAL');
  assert.equal(verdict.canExecute, false);
});

test('amount outside $1~$5 is rejected', () => {
  assert.equal(plan({ amountUsd: 0.5, amountUnits: '500000000000000000' }).valid, false);
  const big = plan({ amountUsd: 6, amountUnits: '6000000000000000000' });
  assert.equal(big.valid, false);
  assert.match(big.problems.join(' '), /\$1~\$5/);
});

test('non-mainnet chainId is rejected (no BNB testnet for Hinkal)', () => {
  const p = plan({ chainId: 97 });
  assert.equal(p.valid, false);
  assert.match(p.problems.join(' '), /chainId 56/);
});

test('flow-specific recipient requirements', () => {
  assert.equal(plan({ flowType: 'private-to-public' }).valid, false, 'recipientAddress required');
  assert.equal(plan({ flowType: 'private-to-public', recipientAddress: RECIPIENT }).valid, true);
  assert.equal(plan({ flowType: 'private-to-private', recipientAddress: RECIPIENT }).valid, false, 'recipientInfo required');
  assert.equal(plan({ flowType: 'private-to-private', recipientAddress: RECIPIENT, recipientInfo: 'a,b,c,d,e' }).valid, true);
  assert.equal(plan({ flowType: 'nope' }).valid, false);
});

test('amountUnits must match amountUsd × 10^decimals', () => {
  const p = plan({ amountUnits: '1' });
  assert.equal(p.valid, false);
  assert.match(p.problems.join(' '), /amountUnits/);
});

test('approval record: valid approval → APPROVED_DRYRUN_ONLY, still cannot execute', () => {
  const p = plan();
  const verdict = evaluateHinkalGate(p, approval());
  assert.equal(verdict.decision, 'APPROVED_DRYRUN_ONLY');
  assert.equal(verdict.canExecute, false);
});

test('approval record: expired / wrong scope / over max / mismatched invoice → AWAITING_APPROVAL', () => {
  const p = plan();
  assert.equal(evaluateHinkalGate(p, approval({ expiresAt: new Date(Date.now() - 1000).toISOString() })).decision, 'AWAITING_APPROVAL');
  assert.equal(evaluateHinkalGate(p, approval({ scope: 'other' })).decision, 'AWAITING_APPROVAL');
  assert.equal(evaluateHinkalGate(p, approval({ maxAmountUsd: 1 })).decision, 'AWAITING_APPROVAL');
  assert.equal(evaluateHinkalGate(p, approval({ invoiceId: 'sis_other' })).decision, 'AWAITING_APPROVAL');
  assert.equal(evaluateHinkalGate(p, approval({ approved: false })).decision, 'AWAITING_APPROVAL');
  const invalid = plan({ amountUsd: 10, amountUnits: '10000000000000000000' });
  assert.equal(evaluateHinkalGate(invalid, approval()).decision, 'BLOCKED_INVALID_PLAN');
});

test('checkHinkalReadOnly parses ping + supported-chains (fake fetch, no network)', async () => {
  const fakeFetch = async (url) => {
    if (String(url).endsWith('/ping')) return { ok: true, json: async () => ({ status: 'success' }) };
    return {
      ok: true,
      json: async () => ({ success: true, chains: [{ chainId: 1, name: 'Ethereum' }, { chainId: 56, name: 'BNB Chain' }] }),
    };
  };
  const res = await checkHinkalReadOnly({ fetchFn: fakeFetch });
  assert.equal(res.reachable, true);
  assert.equal(res.bnbMainnetSupported, true);
  assert.equal(res.chains.length, 2);
  const failed = await checkHinkalReadOnly({ fetchFn: async () => { throw new Error('offline'); } });
  assert.equal(failed.reachable, false);
  assert.match(failed.error, /offline/);
});
