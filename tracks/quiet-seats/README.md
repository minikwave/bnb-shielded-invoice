# Quiet Seats

**Anonymous feedback for a Flap Pool Launch.** A launch organizer wants to know if people need longer to claim. A wallet-by-wallet survey would publish who asked for more time. Quiet Seats lets enrolled participants prove group membership and vote once per poll without attaching their address to the response.

[Open the replay](https://minikwave.github.io/bnb-shielded-invoice/tracks/quiet-seats/) · [Watch the video](https://minikwave.github.io/bnb-shielded-invoice/tracks/quiet-seats/video/) · [Pitch](PITCH.md) · [Launch data](launch.json) · [Proof batch](ballots.json)

## What runs

1. **Read Flap.** On 1 January 2027 at 12:19:49 UTC, three BSC testnet RPCs agreed on [finalized block 151875387](https://testnet.bscscan.com/block/151875387). Flap Portal mapped STRAW5 to a factory reporting `lf-v1`. The returned multiplier was 10,000 bps with enabled false. The launcher was open with 13 tickets, zero claims and zero seats taken. One RPC provided the 12-to-13 historical count change at [entry block 151680463](https://testnet.bscscan.com/block/151680463). The public [entry receipt](https://testnet.bscscan.com/tx/0x3b99553a5e355e256ca678bfce58e4158763b510cf2a8276663073548657aa33) belongs to the prior STRAW5 testnet participation. The ballot does not require a winning ticket.
2. **Bind the poll.** The adapter reads the first 13 entries via `entrants(0,13)`, checks 13 different addresses, hashes the ordered lowercase address array as UTF-8 JSON using SHA-256 and discards the array. The poll scope binds the network, Portal, factory, launcher, block hash, roster digest, size and poll version. A digest of public addresses is a consistency check and offers no secrecy for the public roster.
3. **Enroll.** The registrar verifies a signed membership commitment for each allowed account. The separate `enrollAtLaunch` adapter requires the exact observed roster digest. The published simulation deliberately uses a separate group of 13 ephemeral accounts under the launch scope. No STRAW5 participant was asked to sign. Tests reject enrolling synthetic accounts against the observed roster.
4. **Count.** The Semaphore v4 SDK generated four real Groth16 proofs for the simulated group. Three unique ballots count. A valid second proof from the same identity changes the choice but repeats a poll-specific tag (nullifier), so the second vote fails. Changing a message after proof generation fails verification. The totals export has no tags or addresses. The poll cannot alter the draw or influence allocation.

## Run from this folder

Use Node.js 24 and npm. No configuration, wallet or API credential is needed.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
node verify.mjs
```

Tests and verification run offline after installing dependencies. The verifier checks the saved four proofs, changed message, changed scope and totals. To see the hosted experience locally, run `python -m http.server 8123 --bind 127.0.0.1` and open [localhost](http://127.0.0.1:8123/). The static replay checks captured file digests and executes the duplicate policy in the browser. Use the Node verifier for actual proof verification. A hosted digest cannot protect against someone replacing the whole site.

**Optional fresh runs**

- `npm run capture` reads a new finalized snapshot from BSC testnet, requiring at least two matching nodes. Each endpoint receives the same public contract calls. No user address is sent to an RPC. Only chain ID, headers and read-only calls are allowed. The launch can change and historical reads require archive support.
- `npm run prove` creates fresh ephemeral test accounts in memory and generates and verifies a new ballot batch using the saved launch scope. It downloads standard depth-4 proving files via the SDK into the OS cache on first use. Group roots, signatures and proofs vary. Neither command overwrites the saved replay. Explicit capture flags use exclusive creation.
- The static page uses only index.html, studio.css, studio.mjs, gate.mjs, replay.mjs, ballots.json and launch.json. Serve over HTTPS or localhost. No RPC connection is required in the browser.

## Scope and privacy

| Component | BSC testnet (97) |
|---|---|
| [Flap Pool Launch Portal](https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-on-pool-launch) | `0x000042108465206185a077edc3f3fd2b49060000` |
| [Long Straw launcher](https://github.com/sontrh/long-straw/blob/main/src/StrawLauncher.sol) | `0x5dc57579028b8ed1705083ec72a00b2698538e65` |
| Existing launcher factory | `0x1ff77902becdca7cad62554ecaa62123fc8d97ad` |

The registrar sees enrollment addresses and commitments. The counter sees a group root, public choice, scope, tag and [Semaphore proof](https://docs.semaphore.pse.dev/guides/proofs). A repeated vote is linkable within this poll. Timing, IP correlation, vote coercion, tiny groups, multiple wallets and malicious registrars remain risks. The current demo runs the roles in one process and resets its in-memory tally on restart. Production use would require opt-in enrollment, a published immutable root, a separate relay, durable duplicate protection, and review before handling actual participants. Keep any real and demonstration roots separate.

This is an independent companion to an existing third-party launch. The original launcher, its proof system and its draw belong to Long Straw. No new contract, token, transaction, fund movement or winner claim was made. This project extends our prior Shielded Invoice work by using its testnet read adapter and prior ticket observation. The anonymous signed enrollment, poll, proof verification and ballot UI are new. The earlier Quiet Seats rehearsal used a synthetic seat allocation. This version replaces that exercise with an anonymous feedback poll.
