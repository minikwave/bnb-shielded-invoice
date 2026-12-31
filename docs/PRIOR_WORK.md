# Prior Work & Independence

## Prior work (pre-existing BWL assets referenced, not newly created here)

- **ERC-XXXX criteriaHash concept** — BWL's draft "payment condition hash"
  used as the invoice commitment idea (`invoiceTerms` → keccak256).
- **ReceiptGate / NEXTON Receipts** — BWL's receipt/evidence serving pattern
  (5-state-ish verdict and release gate) reused as the *style* of this receipt
  schema.
- **BWL stablecoin settlement narrative** — "settlement evidence" story.
- **Public docs referenced** (all fetched 2026-12-26):
  - NoirWallet zcash-wallet-adapter README (package 0.2.14)
  - Shielded Labs × NoirWallet track page (HackQuest BNB Privacy Hackathon)
  - Hinkal docs (comparison / SDK / API / supported chains)
  - Flap docs (build-on-pool-launch, deployed-contract-addresses) + FlapPoolLaunchVaultExample repo
  - Four.meme / OpenFour docs repo + openfour.dev

## What is NEW in this scaffold (created 2026-12-26 for BNB Privacy Hackathon)

- `minikwave/bnb-shielded-invoice/` — entirely new code, data, docs:
  - invoice commitment + fragment link (`src/invoice.mjs`)
  - Noir Wallet adapter wrapper for invoice payment (`src/zcash-adapter.mjs`)
  - ReceiptGate-style receipt schema, verifier, selective disclosure (`src/receipt.mjs`)
  - BNB anchor contract source + calldata builder (`contracts/`, `src/bnb-anchor.mjs`)
  - Hinkal pre-approval gate, Flap testnet stub, Four.meme simulation (`src/*.mjs`)
  - 52 unit tests, dry-run reports, docs.

On 27 December the project added an interactive six-row allocation audit, a hypothetical cap comparison and a [synthetic OpenFour launch binding](FOURMEME_SIM.md). The input field names follow the public [OpenFour integration guide](https://github.com/four-meme-community/openfour-docs/blob/main/docs/integration-guide.md). The local rule checks and examples are project work. No third-party launch contract is bundled.

## Independence from the other BNB Privacy Hackathon products

| Product | Track | Own repo / demo / narrative | Shared code with this scaffold |
|---|---|---|---|
| #1 Quote to Payout | Zama | `minikwave/quote-to-payout` | none |
| #2 x402 Mixnet Relay | Nym | `minikwave/bnb-nym-x402-relay` | none |
| #3 Confidential Intent Pay | AnomaPay + NEAR | `minikwave/bnb-confidential-intent-pay` | none |
| **#4 Shielded Invoice Settlement** | **Four.meme simulation and invoice commitments** | **`minikwave/bnb-shielded-invoice`** | — |

- Separate codebase, separate demo, separate product name ("Shielded Invoice
  Settlement"), separate receipts (rarely equals; only concept-level reuse).
- The Zcash wallet adapter package (`@rhea-finance/zcash-wallet-adapter`) is
  used as a published npm dependency only. Note: its package declares **no
  license** yet (README: "license pending a maintainer decision") — so its code
  is NOT copied or vendored into this repo.

## Third-party testnet examples added on 31 December

The [OpenBell guest flow](https://github.com/sidecoo/openbell/blob/d673ded217b15ee83f0308b80842b8daf1d3c82b/scripts/live-chain97/verify-guest-loop.mjs) supplied the auction, two automated counterparties and settlement. We participated once and built [a read-only check](OPENBELL.md) for the order, execution and claim. The separate [STRAW5 entry](STRAW-FUNDING.md) used Long Straw’s launcher on Flap. Neither project runs inside the six-bid simulation.

## Original simulation and previews

- Hinkal: pre-approval gate + checklist only — **no funds, no execution code**.
- Flap: the SHLD preview only builds calldata. The STRAW5 ticket has a separate testnet receipt.
- Four.meme: sealed-bid **simulation only** (synthetic data).
