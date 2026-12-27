# Four.meme simulation and OpenFour integration path

[Recorded round](../report/fourmeme-sim.json) · [Source](../src/fourmeme-sim.mjs) · [Helper3 adapter](../adapters/ADAPTERS.md) · [OpenFour reference](https://github.com/four-meme-community/openfour-docs)

Six deterministic synthetic bidders commit to a round ID, address, bid in wei and a 32-byte salt. Each digest uses Keccak-256 over ABI-encoded values. The local simulator reverses the reveal order, checks each reveal and distributes 2.5 example units pro rata, capped at 0.8 per bidder. Large remainders receive leftover wei, with original index breaking ties. Capped rows are removed before rounding. Changing the second bid by one wei produces five valid disclosures and zero for the changed bid.

The playback bundles a filtered copy of each result. These sample salts come from a reproducible generator and offer no real confidentiality. A real system would need private fresh randomness, authenticated inclusion, explicit reveal deadlines, a non-reveal rule and protection against one user splitting across wallets. The published recording contains synthetic results for inspection.

The new read-only Helper3 adapter decodes asset metadata from a fixture. It feeds both the invoice dry run and the round display. The asset label does not affect the bids. No live Helper3 or OpenFour interaction is claimed.

A future OpenFour module would bind each commitment to a verified launch ID and token. A public allocation module could verify valid reveals, enforce the cap and expose the result for reviewers. Integrating and auditing those modules remains open.
