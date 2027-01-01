# Shielded Invoice Settlement · Four.meme sealed bids

**[Try the six-bid simulation](https://minikwave.github.io/bnb-shielded-invoice/) · [Inspect the receipt](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#testnet) · [Two-minute video](https://minikwave.github.io/bnb-shielded-invoice/video/) · [BscScan Exact Match](https://testnet.bscscan.com/address/0x201b71b83e49efd540f20ad5eb8ba277b1766afa#code)**

## What did we deploy?

**A receipt timestamp contract on BSC testnet.** It records two hashes from a synthetic invoice. The timestamp establishes when the hashes were public. It cannot establish authorship, payment or auction settlement.

| BSC testnet · chain 97 | Evidence |
| --- | --- |
| `ShieldedInvoiceAnchor` | [`0x201b71b83e49efd540f20ad5eb8ba277b1766afa`](https://testnet.bscscan.com/address/0x201b71b83e49efd540f20ad5eb8ba277b1766afa#code) |
| [Deployment · block 151,733,592](https://testnet.bscscan.com/tx/0xa0ab9ab44084a25ebc9427ce40c9dcf5a8de29f2fe5b3b776f40a54caa3c3a13) | Two nodes confirmed the 433-byte runtime. |
| [Record receipt · block 151,733,763](https://testnet.bscscan.com/tx/0x71933306b48e96ef77d653a580bf74ae38c8510c47a4164c20122904bc6bc172) | The event, block and stored timestamp agree on **31 Dec 2026, 18:35:34 UTC**. [Inspect the JSON](evidence/anchor-testnet.json). |

[Reproduce the checks](https://github.com/minikwave/bnb-shielded-invoice/blob/1524c9920103c9f23846862a1d39d64000adec12/docs/TESTNET.md) · [Solidity source](https://github.com/minikwave/bnb-shielded-invoice/blob/1524c9920103c9f23846862a1d39d64000adec12/contracts/ShieldedInvoiceAnchor.sol) · [Compiler input](https://github.com/minikwave/bnb-shielded-invoice/blob/1524c9920103c9f23846862a1d39d64000adec12/docs/ShieldedInvoiceAnchor.standard.json) · [Demo source at 1524c992](https://github.com/minikwave/bnb-shielded-invoice/tree/1524c9920103c9f23846862a1d39d64000adec12) · [Draft PR](https://github.com/minikwave/bnb-shielded-invoice/pull/1)

[Watch the deployed anchor at 01:50](https://minikwave.github.io/bnb-shielded-invoice/video/#testnet) or select **Public anchor** in the [hosted app](https://minikwave.github.io/bnb-shielded-invoice/). The offline demo on this branch shows the earlier simulation.

### Which actions happened on other testnet apps?

Our [OpenBell guest order 0](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#openbell) reached settlement and claim. [Long Straw recorded our STRAW5 entry 13](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#straw5). That record proves entry only. These are separate third-party applications.

## Four.meme sealed-bid simulation

**Can a bidder change an offer after seeing the competition?** In this Four.meme launch simulation, six bidders commit to their amounts before anyone reveals. A reviewer can change bid 2 by one wei and see exactly who receives each share of a 2.5-unit pool.

**Simulation only.** Node verifies synthetic commitments. The browser replays those results and computes all six allocations using the same integer algorithm. The full example is public, including the amounts. No tokens were launched or purchased. No wallet, funds or OpenFour connection are needed.

[Open the offline demo](demo/index.html) · [Video transcript](https://github.com/minikwave/bnb-shielded-invoice/blob/1524c9920103c9f23846862a1d39d64000adec12/docs/DEMO.md) · [Privacy model](https://github.com/minikwave/bnb-shielded-invoice/blob/1524c9920103c9f23846862a1d39d64000adec12/docs/PRIVACY_MODEL.md) · [Testnet deployment](https://github.com/minikwave/bnb-shielded-invoice/blob/1524c9920103c9f23846862a1d39d64000adec12/docs/TESTNET.md)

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

The [OpenFour testnet read](https://github.com/minikwave/bnb-shielded-invoice/blob/1524c9920103c9f23846862a1d39d64000adec12/docs/OPENFOUR_TESTNET.md) checked the Registry, Core and five preset modules. We did not launch a token.

### Four.meme integration boundary in the [original offline fixture](https://github.com/minikwave/bnb-shielded-invoice/blob/1524c9920103c9f23846862a1d39d64000adec12/docs/FOURMEME_SIM.md)

The Classic [Helper3 adapter](adapters/four.mjs) displays a synthetic asset label. A separate [OpenFour model](adapters/openfour-round.mjs) compares synthetic creation and runtime fields before binding the launch, allocation rules and deadlines to a round. Its local tests use a [fixture](adapters/openfour.fixture.json). The displayed round retains its original ID for reproducibility. No live token or module has been verified.

### Separate invoice use case

A community treasury can also review an invoice without including its private terms in a proposed public record. Select **Public anchor** to inspect the [deployment, hash record and timestamp](evidence/anchor-testnet.json) for the [mock ZEC receipt](report/dryrun.receipt.json). Our [earlier simulation](evidence/anchor-simulation.json) used temporary state. The browser preview stays local. ZEC and Hinkal remain locked.

## Original local checks and temporary testnet calls

| Component | Result | What it establishes |
| --- | --- | --- |
| Original MVP | [52/52](evidence/original-52.txt) tests, [8/8](report/dryrun.summary.json) dry steps | Real NoirWallet adapter package with a mock provider. The synthetic txid and the mock chain label represent no network transaction |
| Release regressions | [77/77 Node](evidence/allocation.tap), [7/7 Foundry](evidence/forge.txt) | 52 original + 10 adapter + 7 UI + 8 integration checks. Solidity adds seven tests including one with 256 fuzz cases |
| [ShieldedInvoiceAnchor.sol](contracts/ShieldedInvoiceAnchor.sol) | [BSC block 150882073](https://testnet.bscscan.com/block/150882073), matching 433-byte runtime on two RPCs | Temporary creation, timestamp readback and duplicate/zero rejection with a synthetic receipt. No persisted state |
| [Flap Portal](adapters/flap.testnet.json) | Three BSC testnet RPCs agreed at [block 150879574](https://testnet.bscscan.com/block/150879574) on v1.3.0 and a 2,787-byte proxy | Existing [Pool Launch Portal](https://testnet.bscscan.com/address/0x000042108465206185A077Edc3F3fd2b49060000#code) read only. No launch |
| [Four.meme](report/fourmeme-sim.json) | Six synthetic bids, 2.5 units allocated with a 0.8 cap. One altered reveal rejected | Local commit and reveal, no OpenFour transaction. The [Helper3 adapter](adapters/ADAPTERS.md) decodes a fixture for display |
| [Manual reviews](review-policy.json) | ZEC and Hinkal both false. A future review range of USD 1–5 is informational | No real-fund execution. A flag change alone cannot enable a payment |

## Reproduce the original simulation

For the deployed contract, use the [two-transaction verification guide](https://github.com/minikwave/bnb-shielded-invoice/blob/1524c9920103c9f23846862a1d39d64000adec12/docs/TESTNET.md) at revision [`1524c992`](https://github.com/minikwave/bnb-shielded-invoice/tree/1524c9920103c9f23846862a1d39d64000adec12). The commands below reproduce the earlier simulation. Use Node 24.22 or later in the 24.x line, npm, Foundry and Solidity 0.8.28. The replay needs no installation. Run these commands from the project root. Foundry may fetch its compiler on first use.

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

## Local simulation architecture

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
  A --> U1["Separate anchor preview"]
  L["Flap Portal on BSC 97"] --> M["Separate code and version check"]
```

## Public and private information

In the proposed launch, a fresh secret salt would keep a bidder’s amount hidden until reveal. Public commitments and timing could still identify participants. After reveal, the accepted amounts and allocations are public. The deterministic fixtures provide no secrecy. A production system would also need a policy for missing reveals and for bidders splitting across wallets.

The public receipt contains an invoice ID, commitments, a synthetic txid and timestamps. Its separate salted disclosure can be verified in memory. The receipt omits amount, recipient, payer, memo and salt. The example report includes **synthetic** transaction fields for inspection. Never publish a real report or invoice fragment.

The contract records the first timestamp per receipt hash. Its event exposes the two hashes and the sender. Anyone could publish a hash first. Neither a timestamp nor a transaction ID alone proves that an invoice was paid. For further limits see [privacy model](docs/PRIVACY_MODEL.md).

## Release scope

The [HackQuest brief](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) allows for clearly labelled simulations subject to final rules. The [proposed OpenFour binding](docs/FOURMEME_SIM.md) still lacks a verified open sale on the documented Core. Our own launch, ZEC payment and Hinkal mainnet flow remain outside this demo.

[Original work and dependencies](https://github.com/minikwave/bnb-shielded-invoice/blob/1524c9920103c9f23846862a1d39d64000adec12/docs/PRIOR_WORK.md) · [MIT license](LICENSE) · [Manual approval checklist](docs/HINKAL_APPROVAL_CHECKLIST.md) · [Flap design](docs/FLAP_PRIVATE_PARTICIPATION.md)

## Rebuild the hosted demo

The [hosted version](https://minikwave.github.io/bnb-shielded-invoice/) was built from [`1524c992`](https://github.com/minikwave/bnb-shielded-invoice/tree/1524c9920103c9f23846862a1d39d64000adec12). The default checkout contains the earlier local demo. To reproduce the hosted files, start in a fresh clone of this repository and select the recorded revision.

```sh
git fetch origin evidence/20261231-integration
git switch --detach 1524c9920103c9f23846862a1d39d64000adec12
node scripts/build-pages.mjs
```

Serve `site/` over HTTPS or localhost. Playback requires no wallet, backend or API credentials.
