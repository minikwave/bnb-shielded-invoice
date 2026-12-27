#!/usr/bin/env node
// Flap testnet preview stub run (no transaction). --live adds a read-only RPC check.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPrivateParticipationPlan, checkFlapPortalReadOnly } from '../src/flap-stub.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const live = process.argv.includes('--live');

const plan = createPrivateParticipationPlan({
  roundId: 'dryrun-round-1',
  participant: '0x000000000000000000000000000000000000cafe',
  contributionWei: '10000000000000000',
  salt: `0x${'11'.repeat(32)}`,
  factory: '0x000000000000000000000000000000000000dEaD',
});
const out = {
  label: 'SIMULATED — Flap Pool Launch testnet preview stub; no transaction sent',
  plan,
  flapPortalReadOnly: live ? await checkFlapPortalReadOnly() : null,
};
await mkdir(path.join(root, 'report'), { recursive: true });
await writeFile(path.join(root, 'report', 'flap-plan.json'), JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({ previewUrl: plan.previewUrl, commitment: plan.commitment, nullifier: plan.nullifier, flapPortalReadOnly: out.flapPortalReadOnly }, null, 2));
