#!/usr/bin/env node
// Four.meme / OpenFour sealed-bid simulation run (SIMULATION_ONLY, synthetic data).
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSealedBidSimulation, SIMULATION_LABEL } from '../src/fourmeme-sim.mjs';
import { fixturePreview } from '../adapters/fixture.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const main = runSealedBidSimulation({ roundId: 'dryrun-round-1', seed: 42 });
const tampered = runSealedBidSimulation({ roundId: 'dryrun-round-1', seed: 42, tamperIndex: 1 });
const out = { label: SIMULATION_LABEL, fixtureAsset: await fixturePreview(), simulation: main,
  tamperCheck: { tamperedRevealRejected: tampered.tampered === true, reveals: tampered.reveals,
    rejectedAllocationWei: tampered.participants[1].allocationWei } };
await mkdir(path.join(root, 'report'), { recursive: true });
await writeFile(path.join(root, 'report', 'fourmeme-sim.json'), JSON.stringify(out, null, 2) + '\n');
console.log(
  JSON.stringify(
    {
      label: SIMULATION_LABEL,
      participants: main.participants.length,
      oversubscribed: main.oversubscribed,
      totalAllocatedWei: main.totalAllocatedWei,
      totalAllocationWei: main.totalAllocationWei,
      unallocatedWei: main.unallocatedWei,
      tamperedRevealRejected: out.tamperCheck.tamperedRevealRejected,
    },
    null,
    2,
  ),
);
