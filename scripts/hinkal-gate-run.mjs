#!/usr/bin/env node
// Hinkal pre-approval gate demo (no funds move, no transaction).
// Shows: awaiting approval → approved-but-execution-disabled.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HINKAL } from '../src/config.mjs';
import { createHinkalPreApprovalPlan, evaluateHinkalGate, checkHinkalReadOnly } from '../src/hinkal-gate.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const live = process.argv.includes('--live');

const plan = createHinkalPreApprovalPlan({
  flowType: 'public-to-private',
  token: { symbol: 'USDT', address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 },
  amountUsd: 2,
  amountUnits: '2000000000000000000',
  walletAddress: '0x000000000000000000000000000000000000bEEF',
  invoiceId: 'sis_dryrun_0001',
});
const gateBefore = evaluateHinkalGate(plan, null);
const demoApproval = {
  approved: true,
  approver: 'minik',
  approvedAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  maxAmountUsd: 5,
  scope: 'hinkal-bnb-mainnet-e2e',
  invoiceId: 'sis_dryrun_0001',
};
const gateAfter = evaluateHinkalGate(plan, demoApproval);
const overCapPlan = createHinkalPreApprovalPlan({
  flowType: 'public-to-private',
  token: { symbol: 'USDT', address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 },
  amountUsd: 25,
  amountUnits: '25000000000000000000',
  walletAddress: '0x000000000000000000000000000000000000bEEF',
});
const out = {
  label: 'DRY-RUN — pre-approval gate only; no funds move, execution disabled',
  realFundsAllowed: HINKAL.realFundsAllowed,
  plan,
  gateBefore,
  gateAfter,
  overCapPlan: { valid: overCapPlan.valid, problems: overCapPlan.problems, gate: evaluateHinkalGate(overCapPlan, null) },
  hinkalReadOnly: live ? await checkHinkalReadOnly() : null,
};
await mkdir(path.join(root, 'report'), { recursive: true });
await writeFile(path.join(root, 'report', 'hinkal-gate.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({ realFundsAllowed: out.realFundsAllowed, gateBefore: gateBefore.decision, gateAfter: gateAfter.decision, canExecute: gateAfter.canExecute, overCapValid: overCapPlan.valid, hinkalReadOnly: out.hinkalReadOnly }, null, 2));
