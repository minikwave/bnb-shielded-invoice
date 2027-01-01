# Quiet Seats

**A Flap Pool Launch creator lab for BSC testnet.** A creator can inspect a registered launcher, compare a saved ticket with historical counts, then rehearse a blind allocation using the observed target. The left panel replays a third-party launch. The right panel runs our own independent local policy.

## Review in one minute

1. Open [index.html](index.html) in a current browser with Web Crypto support. This page uses local files and blocks outbound connections. There is no wallet prompt. Inspect the saved block, factory and participant count.
2. Keep six seats. The sample target is 3,000 simulated units, giving six allocations of 500. The other seven tickets account for 3,500 unallocated units. Open **Creator report** to see aggregate quantities. Open **Participant view** for the local result of synthetic ticket 13.
3. Try **+1 atomic unit**, **Duplicate** and **Wrong round**. Each must stop the report. Select **Verify** to return to the original sealed roster. Select ten seats to start an independent round at 300 units per seat. A new round uses fresh randomness.

The synthetic result has no bearing on the actual ticket. The app neither checks eligibility to claim nor handles a private ticket.

## Reproduce the evidence

Use Node.js 22 or newer in this folder. No installation, credentials, account or API key is needed.

```sh
node --test test.mjs
node read.mjs
```

The tests run offline. The second command prints a fresh observation without changing the replay. It uses only `eth_chainId`, `eth_getBlockByNumber` and eight fixed, read-only `eth_call` requests. The script chooses the lowest finalized height reported by the responding nodes, rechecks the block hash around each set of reads and requires at least two complete, identical observations. It also attempts two historical count reads per node. An empty history means that the historical comparison could not be reproduced. Network state can change. The capture option `--save` refuses to overwrite an existing snapshot.

| Source | Read or observation | Interpretation |
|---|---|---|
| [Flap Portal and factory](https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-on-pool-launch) | `getLauncher(address)`, `launcherFactoryMultiplier(address)`, `factorySpecVersion()` | STRAW5 maps to `0x1ff77902becdca7cad62554ecaa62123fc8d97ad`. The factory reports `lf-v1`. The Portal returned enabled false and 10,000 bps. Registration alone establishes no mainnet approval. |
| [Long Straw launcher](https://github.com/sontrh/long-straw/blob/main/src/StrawLauncher.sol) | `description()`, `entrantCount()`, `stage()`, `claimCount()`, `seatsTaken()` | The saved state was open with 13 entries, zero claims and zero seats taken. The target was 3,000 × 10¹⁸ atomic units. |
| [Archived ticket](entry.json) and [public entry receipt](https://testnet.bscscan.com/tx/0x3b99553a5e355e256ca678bfce58e4158763b510cf2a8276663073548657aa33) | PublicNode returned 12 entrants at block 151,680,462 and 13 at 151,680,463. The latter hash matches the archived record. | This corroborates the recorded index 12 and ordinal 13. Aggregate counts cannot identify the entrant or prove a winning ticket. The explorer can expose public addresses. |

[Snapshot and raw ABI results](snapshot.js) · [Read script](read.mjs) · [Original public ticket record](https://minikwave.github.io/bnb-shielded-invoice/evidence/straw5-entry.json) · [Flap contract addresses](https://docs.flap.sh/en/flap/v2/developers/deployed-contract-addresses)

Three endpoints agreed on [block 151,866,993](https://testnet.bscscan.com/block/151866993) at 11:16:42 UTC on 1 January 2027. Only PublicNode returned the historical pair during this capture. The recorded digest helps detect accidental changes to the saved ABI results. It provides no independent attestation.

## Privacy model and integration boundary

Our [local draw](round.js) uses 13 synthetic openings. Each SHA-256 commitment binds an independent random salt, a ticket index, an equal atomic amount and a fresh round identifier derived from the recorded Flap terms and creator capacity. The app sorts the commitments and seals the roster before drawing a local seed. It ranks the commitments deterministically for that seed. A participant can reopen one ticket. The creator report contains only counts, totals and the roster digest. Tests use deterministic fixtures to reproduce the same allocation.

Both panels share one browser process. Anyone controlling it can inspect memory, replace data or reroll. The app demonstrates limited disclosure in a report. It gives no cryptographic anonymity guarantee, independent randomness, Sybil resistance or zero-knowledge proof. Long Straw operates the original launcher and its draw. We do not reproduce its winner selection, access entrant keys or infer a winner.

A production integration would need an independently reviewed factory and launcher, public commitment deadlines, a verifiable random source, private eligibility and duplicate-claim checks, and tested cancellation and refund rules. [Flap's protocol](https://docs.flap.sh/en/flap/v2/developers/pool-launch) separates launcher creation through the Portal from the launcher's eventual pool creation. Neither action is implemented here. No token, liquidity, settlement, claim or new on-chain launch is represented by this lab.
