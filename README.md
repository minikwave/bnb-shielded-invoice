# Shielded Invoice Settlement

**[Launch interactive demo ↗](https://minikwave.github.io/bnb-shielded-invoice/)** · [Source for this demo](demo/)

A community treasury wants reviewers to check an invoice without publishing the amount or the recipient. This prototype prepares a receipt from a simulated shielded ZEC payment and tests its two public hashes on BSC testnet. A second example applies commitments to a Four.meme launch simulation, where changing one wei invalidates a bid.

Reveal a synthetic bid, change it by one wei and inspect the rejection. Switch to Public anchor to see the two hashes and the pending status. The demo cannot broadcast transactions.

[Open the offline demo](demo/index.html) · [Two-minute script](docs/DEMO.md) · [Privacy model](docs/PRIVACY_MODEL.md) · [Testnet evidence](docs/TESTNET.md)

**Status on 27 December 2026.** The original Solidity contract compiled and ran in temporary state on two BSC testnet endpoints. There is no deployed anchor address, transaction hash or payment. ZEC and Hinkal remain locked. The web page replays public results and never connects to a wallet.

## Try the two examples

1. Open the downloaded `demo/index.html`. Select **Reveal bid** to see an accepted synthetic bid. Select **Tamper +1 wei** to see the failed reveal and the resulting zero allocation. The asset panel uses a simulated Four.meme Classic response.
2. Select **Reset round** and **Public anchor**. Follow the two hashes in the [simulated receipt](report/dryrun.receipt.json) to the [BSC execution result](evidence/anchor-simulation.json). Both files refer to the same saved invoice. The sealed-bid example is separate from the receipt.

## What ran

| Component | Result | What it establishes |
| --- | --- | --- |
| Original MVP | [52/52](evidence/original-52.txt) tests, [8/8](report/dryrun.summary.json) dry steps | Real NoirWallet adapter package with a mock provider. The synthetic txid and the mock chain label represent no network transaction |
| Release regressions | [73/73 Node](evidence/release.tap), [7/7 Foundry](evidence/forge.txt) | 52 original + 10 adapter + 5 UI + 6 integration checks. Solidity adds seven tests including one with 256 fuzz cases |
| [ShieldedInvoiceAnchor.sol](contracts/ShieldedInvoiceAnchor.sol) | [BSC block 150882073](https://testnet.bscscan.com/block/150882073), matching 433-byte runtime on two RPCs | Temporary creation, timestamp readback and duplicate/zero rejection with a synthetic receipt. No persisted state |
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

To check only the live testnet reads, use the next two commands. They print JSON and leave the shipped measurements in place. No signer or API key is read.

```sh
node adapters/flap.mjs
node scripts/anchor.mjs
```

To generate a fresh local sample, run `npm run refresh` **in a copy**. It runs the eight-step dry run, the Four.meme simulation and the browser snapshot generator. It replaces sample files in `report/` and `demo/snapshot.js`. New timestamps, receipt IDs and random disclosure salts change the hashes. Run `node scripts/anchor.mjs` again to measure that new receipt. The archived evidence refers to the shipped example. See the [environment record](docs/ENVIRONMENT.md).

## Architecture

```mermaid
flowchart LR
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
  F["Four.meme Helper3 fixture"] --> P["Read-only asset preview"]
  Q["Six synthetic bids"] --> Z["Reveal and capped allocation"]
  P --> U["Offline replay"]
  Z --> U
  A --> U
  L["Flap Portal on BSC 97"] --> M["Separate code and version check"]
```

## Public and private information

The public receipt contains an invoice ID, commitments, a synthetic txid and timestamps. Its separate salted disclosure can be verified in memory. The receipt omits amount, recipient, payer, memo and salt. The example report includes **synthetic** transaction fields for inspection. Never publish a real report or invoice fragment.

The contract records the first timestamp per receipt hash. Its event exposes the two hashes and the sender. Anyone could publish a hash first. Neither a timestamp nor a transaction ID alone proves that an invoice was paid. For further limits see [privacy model](docs/PRIVACY_MODEL.md).

## Release scope

The [HackQuest brief](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) describes a possible Four.meme simulation entry subject to final rules. [The proposed OpenFour integration](docs/FOURMEME_SIM.md) is a design. A Flap code read alone does not demonstrate a launch. A verifiable ZEC flow and the Hinkal mainnet flow remain outside this recording.

[Original work and dependencies](docs/PRIOR_WORK.md) · [MIT license](LICENSE) · [Manual approval checklist](docs/HINKAL_APPROVAL_CHECKLIST.md) · [Flap design](docs/FLAP_PRIVATE_PARTICIPATION.md)

## Rebuild the hosted demo

From a fresh checkout, run `node scripts/build-pages.mjs` and serve `site/` as static files over HTTPS or localhost. The published `gh-pages` branch contains this output. No API keys, backend or wallet are required.
