# Two-minute recording · Shielded Invoice Settlement

Prepare [the browser replay](../demo/index.html), [the public receipt](../report/dryrun.receipt.json), [the testnet simulation](../evidence/anchor-simulation.json) and [the Portal evidence](../adapters/flap.testnet.json). Use a 16:9 capture. Keep the simulation labels visible. The examples are separate.

| Time | Screen | Narration |
| --- | --- | --- |
| 0:00–0:15 | Show **Sealed bids** and the round rules | A launch team wants to show that its allocation is fair without publishing bids before the reveal. Here are six synthetic entries competing for two and a half units. Each bidder can receive at most zero point eight. |
| 0:15–0:32 | Point to the commitment and click **Reveal bid** | Each bidder commits to the round, wallet, amount and a salt. We recompute the commitment at reveal. This example matches. All six bids are valid, and the simulator applies the public allocation rule. |
| 0:32–0:49 | Click **Tamper +1 wei** | Watch the second bid. We changed a single wei. Its disclosure fails, five valid entries remain, and the altered bid receives zero. The local simulator produced both outcomes. This page replays them. |
| 0:49–1:03 | Click **Reset round** and expand the asset preview | This token label comes from our Four.meme Classic adapter. The response is synthetic. Our next step is to bind commitments to a verified OpenFour launch. We bought no tokens. |
| 1:03–1:23 | Select **Public anchor** and show the corresponding receipt hashes | The treasury has a second review problem. How can it show an invoice record without publishing billing terms? A mock NoirWallet payment produces a receipt. The receipt hash and invoice commitment go into the proposed BNB anchor. |
| 1:23–1:44 | Show the testnet JSON, runtime match, timestamp and null deployment fields | We ran the original Solidity contract in temporary state on two BSC testnet nodes. Both returned the same code and timestamp. A second write for the same receipt was rejected. No transaction was broadcast. |
| 1:44–2:00 | Return to the Portal read and locked footer | We also checked the existing Flap Portal on three nodes. That confirms its code is there. The demo has no launch or payment settlement. Anyone can replay both examples without a wallet. |
