# Four.meme simulation and OpenFour integration path

[Recorded round](../report/fourmeme-sim.json) · [Source](../src/fourmeme-sim.mjs) · [Helper3 adapter](../adapters/ADAPTERS.md) · [OpenFour reference](https://github.com/four-meme-community/openfour-docs)

Six deterministic synthetic bidders commit to a round ID, address, bid in wei and a 32-byte salt. Each digest uses Keccak-256 over ABI-encoded values. The local simulator reverses the reveal order, checks each reveal and distributes 2.5 example units pro rata, capped at 0.8 per bidder. Large remainders receive leftover wei, with original index breaking ties. Capped rows are removed before rounding. Changing the second bid by one wei produces five valid disclosures and zero for the changed bid.

## Recalculate the round

The [snapshot builder](../demo/refresh.mjs) checks all six baseline shares against the saved report. It embeds the public amounts and the pure Node allocator in the offline viewer. The browser reuses the Node commitment verdicts, then computes all shares and unused supply from the selected case with BigInt. Tests compare each displayed row against the independent Node run for both reveal states and both cap choices.

For the altered case, eligible bids total 2393761121713836207 wei. Bid 4 asks for 826158242299198426 wei and can receive only 800000000000000000 wei. The remaining valid bids can be filled in full. The resulting 2367602879414637781 wei plus 132397120585362219 unallocated wei equals the 2.5-unit pool. Lowering the cap to 0.4 is a counterfactual calculation. A production launch would freeze its cap before accepting commitments.

## Who can observe the bids?

The published amounts and deterministic salts provide no real confidentiality. A real system would need private fresh randomness, authenticated inclusion, explicit reveal deadlines and a non-reveal rule. Public senders and timing may reveal participation even before the amounts are disclosed. After reveal a reviewer should be able to reproduce the final shares. One user splitting across wallets remains a risk.

The new read-only Helper3 adapter decodes asset metadata from a fixture. It feeds both the invoice dry run and the round display. The asset label does not affect the bids. This browser fixture makes no live calls. The separate [OpenFour testnet check](OPENFOUR_TESTNET.md) reads the Registry, Core and preset, then tests the allocation rules locally.

## OpenFour launch binding

The [OpenFour integration guide](https://github.com/four-meme-community/openfour-docs/blob/main/docs/integration-guide.md) documents the `TokenCreated` event and runtime configuration from `core.tokens(token)`. Our [off-chain model](../adapters/openfour-round.mjs) accepts only a synthetic chain-97 projection of those inputs. The [fixture](../adapters/openfour.fixture.json) contains invented addresses, blocks and a preset number. Its structure represents selected decoded fields rather than a raw RPC response.

1. Compare the expected Core address with the event emitter and the target of the read. Reject missing or paused tokens and mismatches in token, preset, vault, creation block or sale amount.
2. Require supply within the sale amount, cap within supply and ordered block deadlines. Bind the validated launch and rules into a versioned round ID. This is a local convention.
3. Feed that ID to the same commitment builder as the six-bid simulation. The [integration tests](../test/integration.test.mjs) demonstrate that changing either the token or the cap changes a fixed bid’s commitment. The published six-row example keeps its original round ID, `dryrun-round-1`.

Run `node --test test/integration.test.mjs demo/demo.test.mjs` after installing the locked dependencies. No network access is required for these tests.

The next checkpoint is the [OpenFour developer workbench](https://github.com/four-meme-community/openfour-docs/tree/main/developer/startup) in an isolated environment. Validate the Core, event provenance, actual module addresses, vault phase and remaining inventory at the same finalized block. A launch module would also need authenticated commitments, deadline enforcement, deterministic handling of missing reveals and a reviewable allocation record. The current fixture checks field consistency only. No escrow, launch module, disbursement or mainnet interaction is implemented.
