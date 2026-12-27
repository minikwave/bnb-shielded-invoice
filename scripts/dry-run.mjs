#!/usr/bin/env node
// Local dry-run: invoice → mock Noir Wallet (real adapter package) → receipt →
// pending BNB anchor → alpha stubs. NO network, NO real wallet, NO funds.
// Every artifact carries simulated:true / SIMULATED labels.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP, ZCASH, HINKAL, FLAP, FOURMEME } from '../src/config.mjs';
import {
  canonicalJson,
  createInvoice,
  createInvoiceLink,
  parseInvoiceLink,
  verifyInvoice,
} from '../src/invoice.mjs';
import { createMockWallet, payInvoiceWithShieldedZec } from '../src/zcash-adapter.mjs';
import {
  createDisclosureEnvelope,
  issueReceipt,
  validatePublicReceipt,
  verifyDisclosure,
  verifyReceipt,
  publicReceiptJson,
} from '../src/receipt.mjs';
import { attachAnchorRecord, buildAnchorCalldata, decodeAnchorCalldata } from '../src/bnb-anchor.mjs';
import { createHinkalPreApprovalPlan, evaluateHinkalGate } from '../src/hinkal-gate.mjs';
import { createPrivateParticipationPlan } from '../src/flap-stub.mjs';
import { runSealedBidSimulation } from '../src/fourmeme-sim.mjs';
import { assertDry, readData } from './invoice.mjs';
import { fixturePreview } from '../adapters/fixture.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reportDir = path.join(root, 'report');
const now = new Date();

export const DRY_RUN_LABEL = 'SIMULATED DRY RUN — mock wallet provider, no real payment, no network transaction';

async function main() {
  assertDry(readData('review-policy.json'));
  await mkdir(reportDir, { recursive: true });
  const steps = [];

  // 1) Invoice (merchant → payer link; terms live in the URL fragment only)
  const MERCHANT_SHIELDED = `u1mockmerchant${'m'.repeat(120)}`;
  const invoice = createInvoice(
    {
      invoiceId: 'sis_dryrun_0001',
      amount: '0.025',
      recipient: MERCHANT_SHIELDED,
      description: 'Dry-run consulting invoice — synthetic example',
      dueAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    },
    { now },
  );
  const invCheck = verifyInvoice(invoice);
  const link = createInvoiceLink(invoice, 'https://shielded-invoice.local/pay');
  const parsed = parseInvoiceLink(link);
  steps.push({
    step: 'invoice',
    ok: invCheck.ok && parsed.criteriaHash === invoice.criteriaHash,
    invoiceId: invoice.invoiceId,
    criteriaHash: invoice.criteriaHash,
    memo: invoice.memo,
    linkHasQueryString: new URL(link).search.length > 0,
    linkFragmentBytes: new URL(link).hash.length,
  });

  // 2) Payer wallet: REAL @rhea-finance/zcash-wallet-adapter driven by the MOCK provider
  const { adapter, provider } = await createMockWallet();
  const connectInfo = { wallet: adapter.name, chainId: adapter.chainId, shielded: adapter.shieldedAddress };
  const payment = await payInvoiceWithShieldedZec(adapter, invoice, { now });
  const sendRequest = provider.sendCalls[0];
  steps.push({
    step: 'zcash_sendTransaction',
    ok: payment.simulated === true && provider.sendCalls.length === 1,
    wallet: connectInfo.wallet,
    chainId: connectInfo.chainId,
    rpcMethod: 'zcash_sendTransaction',
    requestShape: {
      to: sendRequest.to === invoice.recipient ? '(invoice recipient)' : sendRequest.to,
      amount: sendRequest.amount,
      memo: sendRequest.memo,
      fundingSource: sendRequest.fundingSource,
    },
    txid: payment.txid,
    submittedAt: payment.submittedAt,
    simulated: payment.simulated,
  });

  // 3) ReceiptGate-style receipt (amount / recipient stay hidden)
  const envelope = createDisclosureEnvelope(invoice); // private — never inside the receipt
  const receipt = issueReceipt({ invoice, payment, disclosureEnvelope: envelope, now });
  const anchoredReceipt = attachAnchorRecord(receipt);
  const privacyCheck = validatePublicReceipt(anchoredReceipt);
  const disclosureOk = verifyDisclosure(anchoredReceipt, envelope);
  const tamperedDisclosureOk = verifyDisclosure(anchoredReceipt, { ...envelope, amount: '9.999' });
  steps.push({
    step: 'receipt',
    ok: privacyCheck.ok && disclosureOk && !tamperedDisclosureOk,
    receiptId: anchoredReceipt.receiptId,
    status: anchoredReceipt.status,
    receiptHash: anchoredReceipt.receiptHash,
    disclosureCommitment: anchoredReceipt.privacy.disclosureCommitment,
    publicJsonContainsAmount: publicReceiptJson(anchoredReceipt).includes(invoice.amount),
    publicJsonContainsRecipient: publicReceiptJson(anchoredReceipt).includes(invoice.recipient),
    disclosureVerifies: disclosureOk,
    tamperedDisclosureRejected: !tamperedDisclosureOk,
    problems: privacyCheck.problems,
  });

  // 4) Verification (two paths: no lookup → SUBMITTED; simulated lookup → VERIFIED)
  const verdictNoLookup = await verifyReceipt(anchoredReceipt, { invoice });
  const verdictDemoLookup = await verifyReceipt(anchoredReceipt, {
    invoice,
    txLookup: async (txid) => ({ found: txid === payment.txid, confirmed: true, blockHeight: 3716750 }),
  });
  steps.push({
    step: 'verify',
    ok: verdictNoLookup.status === 'SUBMITTED' && verdictDemoLookup.status === 'VERIFIED' && verdictDemoLookup.verified === false,
    withoutLookup: verdictNoLookup.status,
    withDemoLookup: verdictDemoLookup.status,
    verifiedFlagWithDemoLookup: verdictDemoLookup.verified,
    note: 'verified stays false because receipt.simulated=true (demo lookup is not a real confirmation)',
  });

  // 5) BNB anchor intent (calldata only; nothing deployed, nothing sent)
  const anchorRecord = anchoredReceipt.bnbAnchor;
  const calldata = buildAnchorCalldata({
    receiptHash: anchoredReceipt.receiptHash,
    criteriaHash: anchoredReceipt.invoice.criteriaHash,
  });
  const decoded = decodeAnchorCalldata(calldata);
  steps.push({
    step: 'bnb_anchor_intent',
    ok: anchorRecord.status === 'PENDING_ANCHOR' && decoded.receiptHash === anchoredReceipt.receiptHash,
    chainId: anchorRecord.chainId,
    contract: anchorRecord.contract,
    calldataBytes: (calldata.length - 2) / 2,
    calldataHash: anchorRecord.calldataHash,
    txSent: false,
  });

  // 6) Alpha stubs (all dry-run / simulation)
  const hinkalPlan = createHinkalPreApprovalPlan({
    flowType: 'public-to-private',
    token: { symbol: 'USDT', address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 },
    amountUsd: 2,
    amountUnits: '2000000000000000000',
    walletAddress: '0x000000000000000000000000000000000000bEEF',
    invoiceId: invoice.invoiceId,
  });
  const hinkalGate = evaluateHinkalGate(hinkalPlan, null);
  steps.push({
    step: 'hinkal_preapproval_gate',
    ok: hinkalPlan.valid && hinkalGate.decision === 'AWAITING_APPROVAL' && hinkalGate.canExecute === false,
    decision: hinkalGate.decision,
    realFundsAllowed: HINKAL.realFundsAllowed,
    checklistItems: hinkalPlan.checklist.length,
  });

  const flapPlan = createPrivateParticipationPlan({
    roundId: 'dryrun-round-1',
    participant: '0x000000000000000000000000000000000000cafe',
    contributionWei: '10000000000000000',
    salt: `0x${'11'.repeat(32)}`,
  });
  steps.push({
    step: 'flap_testnet_preview_stub',
    ok: flapPlan.simulated === true && flapPlan.portal === FLAP.poolLaunchPortal,
    previewUrl: flapPlan.previewUrl,
    commitment: flapPlan.commitment,
    nullifier: flapPlan.nullifier,
    calldataTo: flapPlan.commitCalldataPreview.to,
  });

  const fourSim = runSealedBidSimulation({ roundId: 'dryrun-round-1' });
  const preview = await fixturePreview();
  steps.push({
    step: 'fourmeme_simulation',
    ok: fourSim.simulated === true && preview.displayOnly && preview.chainId === 97 &&
      BigInt(fourSim.totalAllocatedWei) <= BigInt(fourSim.totalAllocationWei),
    fixtureAsset: preview,
    label: FOURMEME.mode,
    participants: fourSim.participants.length,
    oversubscribed: fourSim.oversubscribed,
    totalAllocatedWei: fourSim.totalAllocatedWei,
  });

  const allOk = steps.every((s) => s.ok);

  const summary = {
    app: APP.name,
    version: APP.version,
    runAt: now.toISOString(),
    label: DRY_RUN_LABEL,
    allStepsOk: allOk,
    network: ZCASH.network,
    steps,
  };

  await writeFile(
    path.join(reportDir, 'dryrun.receipt.json'),
    JSON.stringify({ label: DRY_RUN_LABEL, receipt: anchoredReceipt }, null, 2) + '\n',
  );
  await writeFile(path.join(reportDir, 'dryrun.summary.json'), JSON.stringify(summary, null, 2) + '\n');
  // Keep the private disclosure envelope in memory only.
  await writeFile(
    path.join(reportDir, 'hinkal-preapproval-plan.json'),
    JSON.stringify({ label: 'DRY-RUN — pre-approval gate only; no funds move', plan: hinkalPlan, gate: hinkalGate }, null, 2) + '\n',
  );
  await writeFile(
    path.join(reportDir, 'flap-plan.json'),
    JSON.stringify({ label: 'SIMULATED — testnet preview stub, no transaction', plan: flapPlan }, null, 2) + '\n',
  );
  // The standalone round runner owns fourmeme-sim.json and its tamper check.
  await writeFile(path.join(reportDir, 'dryrun.receipt.canonical.json'), publicReceiptJson(anchoredReceipt) + '\n');

  console.log(JSON.stringify({ allStepsOk: allOk, steps: steps.map((s) => ({ step: s.step, ok: s.ok })) }, null, 2));
  console.log(`written: ${path.relative(process.cwd(), path.join(reportDir, 'dryrun.summary.json'))} (+ receipt, plans)`);
  if (!allOk) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
