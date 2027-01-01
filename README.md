# Shielded Invoice Settlement · Four.meme sealed bids

**[Audit a synthetic launch](https://minikwave.github.io/bnb-shielded-invoice/)** · [Two-minute video](https://minikwave.github.io/bnb-shielded-invoice/video/) · [OpenFour design and test vectors](docs/FOURMEME_SIM.md) · [Source](demo/)

**Can a bidder change an offer after seeing the competition?** In this Four.meme launch simulation, six bidders commit to their amounts before anyone reveals. A reviewer can change bid 2 by one wei and see exactly who receives each share of a 2.5-unit pool.

**BSC testnet** · [Replay the evidence](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#testnet) · [Watch at 01:50](https://minikwave.github.io/bnb-shielded-invoice/video/#testnet) · [ShieldedInvoiceAnchor · BscScan Exact Match](https://testnet.bscscan.com/address/0x201b71b83e49efd540f20ad5eb8ba277b1766afa#code) · [Deployment](https://testnet.bscscan.com/tx/0xa0ab9ab44084a25ebc9427ce40c9dcf5a8de29f2fe5b3b776f40a54caa3c3a13) · [Synthetic receipt anchor](https://testnet.bscscan.com/tx/0x71933306b48e96ef77d653a580bf74ae38c8510c47a4164c20122904bc6bc172) · [Verify both transactions](docs/TESTNET.md). This contract timestamps a mock invoice. The six-bid auction remains simulated.

## Follow one guest order through settlement

**[Trace OpenBell order 0](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#openbell)** · [Six transaction receipts](docs/OPENBELL.md) · [Public record](evidence/openbell-guest.json) · [Watch at 01:36](https://minikwave.github.io/bnb-shielded-invoice/video/#openbell)

We joined [OpenBell’s guest auction](https://github.com/sidecoo/openbell/blob/d673ded217b15ee83f0308b80842b8daf1d3c82b/scripts/live-chain97/verify-guest-loop.mjs) on BSC testnet. OpenBell supplied two demo orders alongside our guest bid. Shielded Invoice checks how the public receipts fit together. You can inspect the results without connecting a wallet.

| Question | Evidence from 31 December 2026 |
| --- | --- |
| Whose order was it? | The [buy order](https://testnet.bscscan.com/tx/0xb018daf89e9160861a40cc26b8cff393ce8ae78d009174aeb5a3f89413d4608b) assigned ID 0 to the sender. The stored order owner matched. |
| Did the batch trade? | OpenBell [settled batch 1](https://testnet.bscscan.com/tx/0x1725487c9e22e931f62d78cd0f6aeaf1fd63a1c3acb6486f30579c4b216bb5cf). The [execution](https://testnet.bscscan.com/tx/0xb4ef6448b59d0273a2eab5e02e8a8823f610eca26f17866d581d191efdc5d074) recorded a purchase on OpenBell’s OpenFour Core for the same token. |
| Did order 0 reach claim? | The [claim](https://testnet.bscscan.com/tx/0x33bc2e1c26ed5d4de64695c74cab19e492e1aa29f111308fe99d054344ef9e9b) emitted `Claimed(0, false)`. Both nodes confirmed `receipt(0).claimed = true` at block 151684003. |

Only the original guest session could confirm a positive individual fill from its decrypted receipt. The public evidence establishes the batch purchase and claim status. The [read-only verifier](scripts/openbell-guest.mjs) never requests a key or places an order. Our six-bid simulation, OpenBell's guest auction and Long Straw's draw are independent.

## What the ticket receipt proves

**[Inspect entry 13](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#straw5)** · [Open the transaction](https://testnet.bscscan.com/tx/0x3b99553a5e355e256ca678bfce58e4158763b510cf2a8276663073548657aa33) · [Watch at 01:21](https://minikwave.github.io/bnb-shielded-invoice/video/#straw5)

We used a dedicated BSC testnet wallet to enter [Long Straw’s STRAW5 draw](https://sontrh.github.io/long-straw/#/draw/0x5dc57579028b8ed1705083ec72a00b2698538e65) on Flap. On 31 December 2026 at 11:55:05 UTC, the launcher accepted our ticket in block 151680463. Shielded Invoice checks the evidence. The Long Straw team built the launcher.

| Check | Result |
| --- | --- |
| Price | 500 test USD plus 0.0004 tBNB. The entry transaction used another 0.000025976625 tBNB in gas. |
| Ticket | The token transfer and `Entered` event share a successful receipt. The contract stored the same public ticket key in slot 12, the 13th entry. |
| Allowance | We [approved exactly 500 test USD](https://testnet.bscscan.com/tx/0x9d5fb0d4623f8643691cfd0dd0c095b8130382a32b0ffde993924839af938300). The remaining allowance was zero at block 151680474. |
| Outcome | The draw was pending at that block. Six seats were available to winners. This receipt establishes entry only. |

The entry wallet is public. We publish no ticket secrets, claim data or payout address. There was no real-money payment. The six-bid Four.meme demo remains a simulation.

Run `node scripts/straw5-entry.mjs` to check the [archived record](evidence/straw5-entry.json) offline. Use `node scripts/straw5-entry.mjs --replay` for a read-only comparison of both receipts on two RPCs and historical contract state on an archive node. Neither command requires a wallet. [Methods and limits](docs/STRAW-FUNDING.md).

### Earlier market checks

The [first Flap review](docs/FLAP-WINDOW.md) recorded [12 earlier calls](evidence/flap-entries.json). At the time, the launcher balance alone could not establish availability. We verified our own entry later using the receipt above.

The [OpenFour survey](docs/OPENFOUR-WEEK.md) found no new creation on the developer Core or MORE across the specified 1,355,000 blocks. The [MORE vault](docs/OPENFOUR-WINDOW.md) was sold out. Those observations cover specific deployments and blocks. Other forks can have different inventory.

## Run the bid checks offline

**Start with `node scripts/launch-comparison.mjs`** in a fresh checkout with Node 22+. No package installation or wallet is needed. It compares both OpenFour Cores and checks the SHLD amount against the launcher. It also runs [the earlier offline checks](docs/OPENFOUR-EVM.md#offline-comparison) on the recorded EVM replies, vault inventory and SHLD observations.

Three BSC testnet endpoints agreed at [block 151661260](https://testnet.bscscan.com/block/151661260). [Recorded calls and selected fields](evidence/launch-comparison.json) · [18 offline checks](evidence/launch-comparison-tests.tap).

* **OpenFour** · The same `tokens(MORE)` call returned `exists=false` on the documented Core and `exists=true` on the third-party event emitter. Its vault, creation block and preset matched the event. The vault still reported phase 3, sold out and zero remaining.
* **Flap** · The SHLD launcher specified [0.5 tBNB per commitment](docs/flap-round.md#fixed-amount-check), with minimum and maximum counts of six. Our 0.03 tBNB sample passes the local commitment check but fails the amount comparison. The configured target gives no count of actual contributions. Availability remains unknown.

Use `node scripts/launch-comparison.mjs --live` for fresh, unsigned testnet reads. It prints a capture only when the checks pass and leaves the archive unchanged.

Open [review/index.html](review/index.html) in a local checkout or choose **Review evidence** in [the bid demo](demo/index.html). Compare an unchanged reveal, a one-wei change and a duplicate. The other views distinguish a real closed vault from a simulated round and show how Flap launch terms were checked.

Our [Solidity probe](contracts/OpenFourBidProbe.sol) ran as a temporary contract in two unsigned BSC testnet calls at [block 151599172](https://testnet.bscscan.com/block/151599172). Both returned identical results. The probe rejected a commitment against the sold-out third-party vault. Its synthetic bid book accepted the correct reveal once and rejected altered, duplicate and out-of-window operations. Nothing was deployed or traded.

[Reproduction guide](docs/OPENFOUR-EVM.md) · [Captured EVM results](evidence/openfour-evm.json) · [Earlier Node suite · 101 passed](evidence/review-tests.txt). Run `node scripts/openfour-evm.mjs --replay` to verify the stored responses, and `node scripts/build-review.mjs` to refresh the twelve review examples. The [hosted comparison](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#inventory) and [Flap scenarios](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#flap) replay the selected records without a wallet. The [Foundry suite](evidence/review-foundry.txt) runs ten checks with `forge test --offline` and solc 0.8.28, including two independent bidders and 256 randomized amount cases.

**Six-bid simulation.** Node verifies synthetic commitments. The browser replays those results and computes all six allocations using the same integer algorithm. The full example is public, including the amounts. The simulator launches no tokens. It needs no wallet, funds or OpenFour connection.

[Open the offline demo](demo/index.html) · [Two-minute script](docs/DEMO.md) · [Privacy model](docs/PRIVACY_MODEL.md) · [Testnet evidence](docs/TESTNET.md)

### One block, two testnet checks

Three BSC testnet RPC endpoints agreed at [block 151657445](https://testnet.bscscan.com/block/151657445). [The capture](evidence/launch-readiness.json) lists each endpoint in the same order as its observations.

* **Four.meme** · The official Registry and Core pointed to each other and were unpaused. Bonding V1 allowed creation. All five module addresses had code. Looking up MORE on this Core returned the same empty record as the synthetic control. The separate Core in the MORE event matters.
* **Flap** · Portal still mapped the SHLD launcher to the original factory, which had 6,357 bytes of code. The feature flags were zero and the salt lock fee read 5,000,000,000,000,000 wei. No fee was paid. Portal v1.3.0 returned disabled and 10,000 bps for both that factory and a control address with no code. A multiplier alone cannot establish permission to launch. These reads leave existing sale participation rules unresolved.

Run `node scripts/launch-readiness.mjs` offline or add `--live` for fresh unsigned reads. Both commands stop on an unexpected state change. The live command prints a new capture without replacing the recorded example. No transaction is sent.

### Second observations · 31 December 2026 UTC

The [MORE vault](evidence/openfour-recheck.json) was still migrated with zero inventory at [block 151610568](https://testnet.bscscan.com/block/151610568). The [SHLD factory](evidence/flap-recheck.json) remained disabled at [block 151610520](https://testnet.bscscan.com/block/151610520). Both launches belong to other teams. Our simulation cannot allocate from the live vault or establish permission to join a sale. Run `node --test tests/launch-rechecks.test.mjs` to compare these snapshots offline.

## Two public testnet cases · 30 December 2026 UTC

**Can a sealed round allocate an asset that is already sold out?** Our local checker uses two other teams' public testnet transactions to exercise the safeguards. We did not launch either asset. The existing browser example still uses synthetic bids.

| Case | On-chain input | What our code did |
|---|---|---|
| [OpenFour · MORE](docs/OPENFOUR_LAUNCH.md) | [Creation event](https://testnet.bscscan.com/tx/0x5930b568de88f2a5e665d56973c0951085dd2a05b28a2563dbc6a2307f0982b3), Core record and vault at [151525163](https://testnet.bscscan.com/block/151525163) | The vault had migrated and was sold out. We allocated zero to every bidder. A separate historical simulation used synthetic supply and rejected a reveal altered by one wei. [Capture](evidence/openfour-launch.json) |
| [Flap · Shielded Launch](docs/flap-round.md) | [SHLD creation](https://testnet.bscscan.com/tx/0x8eb0a79e55332216b917c745e320b2c4a1250a42ca2078acc1b4ff1149effc2b), Portal event and launcher fields at [151525296](https://testnet.bscscan.com/block/151525296) | The helper reproduced the original call data. The factory was disabled at the read block. The 3 tBNB target sized a local 0.03 tBNB example without moving funds. [Capture](evidence/flap-round.json) |

After installation, `node scripts/openfour-launch.mjs --replay` and `node --test tests/flap-round.test.mjs tests/openfour-launch.test.mjs` work offline. For fresh public reads run `node scripts/openfour-launch.mjs --live` and `node scripts/flap-round.mjs`. Neither command requires a signer. [Full Node test log](evidence/launch-tests.txt).

## Try it in a minute

1. Choose **Reveal bid**. Bid 2 receives `216039123392180420` wei of the synthetic pool. Scroll to **Audit the allocation** for all six rows.
2. Choose **+1 wei · 5 valid**. The changed reveal fails. Bid 2 receives zero and bid 4 hits its 0.8-unit cap.
3. Select **Try 0.4 cap** and switch between the two sets of reveals. Watch the unused balance change. Each recalculation checks the supply, per-bidder cap and amount requested.

| Recorded reveal | Cap (units) | Bid 2 share (wei) | Assigned (wei) | Unallocated (wei) |
|---|---:|---:|---:|---:|
| All six valid | 0.8 | 216039123392180420 | 2500000000000000000 | 0 |
| One wei added to bid 2 | 0.8 | 0 | 2367602879414637781 | 132397120585362219 |
| Same rejected reveal, hypothetical cap | 0.4 | 0 | 1624008419035629597 | 875991580964370403 |

Each unit has 18 decimals. Once the valid requests fit within supply, each wallet receives at most the smaller of its request and the cap. This explains the remaining balance after rejection. [Compare the allocation code](src/fourmeme-sim.mjs) with [the browser tests](demo/demo.test.mjs).

### Four.meme integration boundary

The Classic [Helper3 adapter](adapters/four.mjs) displays a synthetic asset label. A separate [OpenFour model](adapters/openfour-round.mjs) compares synthetic creation and runtime fields before binding the launch, allocation rules and deadlines to a round. Its local tests use a [fixture](adapters/openfour.fixture.json). The displayed round retains its original ID for reproducibility. The browser uses no live token or module.

### OpenFour testnet check · 30 December 2026 UTC

[Local test run · 85/85 passed](evidence/integration-tests.txt) with Node.js 24.22.3.

The [read-only adapter](docs/OPENFOUR_TESTNET.md) queried Registry and Core at [BSC testnet block 151519759](https://testnet.bscscan.com/block/151519759). The contracts referenced each other. The active Bonding V1 preset resolved five modules, and Core reported that the example token did not exist. The [six saved responses](evidence/openfour-testnet.json) bind a separate local round to that block and preset. Changing the second reveal by one atomic unit reduced valid bids from six to five and set that bid's allocation to zero.

After installation, run `node scripts/openfour-testnet.mjs` for offline verification. The [capture instructions](docs/OPENFOUR_TESTNET.md) use unsigned reads. Bid acceptance and allocation run locally. The [second capture](evidence/openfour-followup.json) at [block 151520387](https://testnet.bscscan.com/block/151520387) produced a new round with the same five modules. Bid 2 again received zero after the altered reveal. No OpenFour token was issued or traded.

### Flap Portal and factory check

At [block 151520225](https://testnet.bscscan.com/block/151520225), three testnet RPCs agreed on the [Flap Portal and factory status](docs/FLAP-EVIDENCE.md). The v1.3.0 proxy and implementation matched the earlier capture. The example factory had no code and was disabled. This limits the existing round to a preview. See the [read-only comparison](evidence/flap-fixture.json) or run `node scripts/flap-fixture.mjs` to check a new finalized block.

### Separate invoice use case

A community treasury can also review an invoice without including its private terms in a proposed public record. Select **Public anchor** to inspect the [deployment, hash record and timestamp](evidence/anchor-testnet.json) for the [mock ZEC receipt](report/dryrun.receipt.json). Our [earlier simulation](evidence/anchor-simulation.json) used temporary state. The browser preview stays local. ZEC and Hinkal remain locked.

## What ran

| Component | Result | What it establishes |
| --- | --- | --- |
| [OpenBell guest order](docs/OPENBELL.md) | Six BSC testnet transactions across one guest auction | Order 0, execution of batch 1 and a recorded claim. Individual fill information stayed local |
| [Long Straw on Flap](docs/STRAW-FUNDING.md) | Ticket 13 on BSC testnet | The launcher accepted the entry. The recorded draw was pending |
| Original MVP | [52/52](evidence/original-52.txt) tests, [8/8](report/dryrun.summary.json) dry steps | Real NoirWallet adapter package with a mock provider. The synthetic txid and the mock chain label represent no network transaction |
| Original release regressions | [77/77 Node](evidence/allocation.tap), [7/7 Foundry](evidence/forge.txt) | 52 original + 10 adapter + 7 UI + 8 integration checks. Solidity adds seven tests including one with 256 fuzz cases |
| [ShieldedInvoiceAnchor.sol](contracts/ShieldedInvoiceAnchor.sol) | [Deployed at block 151733592](https://testnet.bscscan.com/tx/0xa0ab9ab44084a25ebc9427ce40c9dcf5a8de29f2fe5b3b776f40a54caa3c3a13) · [Anchored at block 151733763](https://testnet.bscscan.com/tx/0x71933306b48e96ef77d653a580bf74ae38c8510c47a4164c20122904bc6bc172) | Two nodes matched the 433-byte runtime, synthetic hashes, event and stored timestamp |
| [Flap Portal](adapters/flap.testnet.json) | Three BSC testnet RPCs agreed at [block 150879574](https://testnet.bscscan.com/block/150879574) on v1.3.0 and a 2,787-byte proxy | Existing [Pool Launch Portal](https://testnet.bscscan.com/address/0x000042108465206185A077Edc3F3fd2b49060000#code) read only. No launch |
| [Four.meme](report/fourmeme-sim.json) | Six synthetic bids, 2.5 units allocated with a 0.8 cap. One altered reveal rejected | Local commit and reveal, no OpenFour transaction. The [Helper3 adapter](adapters/ADAPTERS.md) decodes a fixture for display |
| [Manual reviews](review-policy.json) | ZEC and Hinkal both false. A future review range of USD 1–5 is informational | No real-fund execution. A flag change alone cannot enable a payment |

## Reproduce

Use Node 24.22 or later in the 24.x line, npm, Foundry and Solidity 0.8.28. The replay needs no installation. Run these commands from the project root. Foundry may fetch its compiler on first use.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run test:release
forge test -vv
forge build
```

To reproduce the [deployment and receipt checks](docs/TESTNET.md), run the final command below after building with Foundry. The first two commands repeat the Flap read and earlier anchor simulation. They print JSON and leave the shipped measurements in place. No signer or API key is read.

```sh
node adapters/flap.mjs
node scripts/anchor.mjs
node scripts/verify-testnet-anchor.mjs 0xa0ab9ab44084a25ebc9427ce40c9dcf5a8de29f2fe5b3b776f40a54caa3c3a13 0x71933306b48e96ef77d653a580bf74ae38c8510c47a4164c20122904bc6bc172
```

To generate a fresh local sample, run `npm run refresh` **in a copy**. It runs the eight-step dry run, the Four.meme simulation and the browser snapshot generator. It replaces sample files in `report/` and `demo/snapshot.js`. New timestamps, receipt IDs and random disclosure salts change the hashes. Run `node scripts/anchor.mjs` again to measure that new receipt. The archived evidence refers to the shipped example. See the [environment record](docs/ENVIRONMENT.md).

## Architecture

```mermaid
flowchart LR
  Q["Six synthetic bids"] --> C1["Commit and verify in Node"]
  C1 --> Z["Original and altered reveal outcomes"]
  Z --> U["Browser recalculates all six allocations"]
  K["0.8 or hypothetical 0.4 cap"] --> U
  U --> T1["Check assigned plus unused equals supply"]
  F["Four.meme Helper3 fixture"] --> P["Display-only token preview"]
  M1["Synthetic OpenFour event and token config"] --> M2["Separate launch binding test"]
  I["Synthetic invoice"] --> C["Canonical terms and criteriaHash"]
  C --> N["NoirWallet adapter with in-memory provider"]
  N --> R["Simulated receipt and receiptHash"]
  C --> A["anchor calldata, chain 97"]
  R --> A
  I --> D["Private disclosure in memory"]
  D --> V["Local verification"]
  R --> V
  A --> B["Testnet eth_call, temporary state"]
  B --> T["Timestamp and error checks"]
  A --> U1["ShieldedInvoiceAnchor on BSC testnet"]
  U1 --> U2["ReceiptAnchored event and timestamp read"]
  U2 --> G
  L["Flap Portal on BSC 97"] --> M["Separate code and version check"]
  O["OpenBell guest auction on BSC 97"] --> X["Check order, batch and claim"]
  W["Long Straw draw on BSC 97"] --> Y["Check ticket and allowance"]
  X --> G["Read-only evidence review"]
  Y --> G
```

## Public and private information

In the proposed launch, a fresh secret salt would keep a bidder’s amount hidden until reveal. Public commitments and timing could still identify participants. After reveal, the accepted amounts and allocations are public. The deterministic fixtures provide no secrecy. A production system would also need a policy for missing reveals and for bidders splitting across wallets.

The public receipt contains an invoice ID, commitments, a synthetic txid and timestamps. Its separate salted disclosure can be verified in memory. The receipt omits amount, recipient, payer, memo and salt. The example report includes **synthetic** transaction fields for inspection. Never publish a real report or invoice fragment.

The contract records the first timestamp per receipt hash. Its event exposes the two hashes and the sender. Anyone could publish a hash first. Neither a timestamp nor a transaction ID alone proves that an invoice was paid. For further limits see [privacy model](docs/PRIVACY_MODEL.md).

## Release scope

The [HackQuest brief](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) allows for clearly labelled simulations subject to final rules. The [proposed OpenFour binding](docs/FOURMEME_SIM.md) still lacks a verified open sale on the documented Core. Our own launch, ZEC payment and Hinkal mainnet flow remain outside this demo.

[Original work and dependencies](docs/PRIOR_WORK.md) · [MIT license](LICENSE) · [Manual approval checklist](docs/HINKAL_APPROVAL_CHECKLIST.md) · [Flap design](docs/FLAP_PRIVATE_PARTICIPATION.md)

## Rebuild the hosted demo

From a fresh checkout, run `node scripts/build-pages.mjs` and serve `site/` as static files over HTTPS or localhost. The published `gh-pages` branch contains this output. No API keys, backend or wallet are required.
