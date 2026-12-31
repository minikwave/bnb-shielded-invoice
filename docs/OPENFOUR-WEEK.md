# OpenFour participation check for 24 to 31 December 2026

No matching TokenCreated events appeared in 1,355,000 BSC testnet blocks across the two checked Cores. This does not rule out earlier sales, other forks or mechanisms with a different event signature.

[Saved results](../evidence/openfour-week.json) cover [150312468](https://testnet.bscscan.com/block/150312468) at 08:35:17 UTC on 24 December through [151667467](https://testnet.bscscan.com/block/151667467) at 10:17:27 UTC on 31 December. The 155 contiguous address-filtered queries comprise 39 ranges of 5,000 blocks and 116 ranges of 10,000. The shorter [previous check](OPENFOUR-WINDOW.md) overlaps this period and is excluded from the count.

- The [documented developer Core](https://github.com/four-meme-community/openfour-docs/blob/main/developer/fork-deploy/source/bsctestnet.json) and Registry pointed to each other. Neither was paused at the end block. That does not establish any open sale.
- The same two-address filter recovered the [known MORE creation](https://testnet.bscscan.com/tx/0x5930b568de88f2a5e665d56973c0951085dd2a05b28a2563dbc6a2307f0982b3) on a separate Core outside the sample. Its vault returned phase 3, sold out, zero remaining. See the [earlier event and vault fields](../evidence/openfour-launch.json).
- The check uses a single public RPC. The positive control and interval checks cannot certify complete indexing. We verified no account eligibility and sent no transaction.

Run `node scripts/openfour-week.mjs` to validate the archive offline and `node --test tests/openfour-week.test.mjs` for regression tests. The optional `node scripts/openfour-week.mjs --replay` repeats the historical queries against PublicNode, including the positive control. It requires historical RPC access. It stops on any difference and retains the saved sample.

Run `node scripts/openfour-week.mjs --latest` for new events since the end block. It reads up to the most recent 100,000 blocks and reports any skipped range in `gapBefore`. It checks the same two addresses, confirms the historical MORE event and leaves the archive untouched. Treat any new match as a candidate. Verify the Core, sale phase, inventory, terms and wallet eligibility before calling it available.
