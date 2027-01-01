# Following a guest bid through OpenBell

[Interactive review](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#openbell) · [Film at 01:36](https://minikwave.github.io/bnb-shielded-invoice/video/#openbell) · [Saved observations](../evidence/openbell-guest.json) · [Verifier](../scripts/openbell-guest.mjs)

On 31 December 2026 we entered a practice auction on **BSC testnet, chain 97**. Our guest placed one buy order. The [OpenBell guest flow](https://github.com/sidecoo/openbell/blob/d673ded217b15ee83f0308b80842b8daf1d3c82b/scripts/live-chain97/verify-guest-loop.mjs) supplied two automated counterparties and handled settlement. OpenBell runs its [own OpenFour Core](https://testnet.bscscan.com/address/0x9b5f27951ce989dee426ac236f0d8880f7280f12). The three orders came from this demonstration, so they cannot measure organic demand.

Shielded Invoice reconstructs the public trail. OpenBell ran the auction. We used free test assets. The six-bid simulator operates separately, as does the [Long Straw ticket](STRAW-FUNDING.md).

## Six checkpoints for one order

These links cover selected steps, including service transactions. Each link opens a successful transaction on the testnet explorer.

| Time (UTC) | Block | Transaction | What to check |
| --- | ---: | --- | --- |
| 12:14:25 | 151683035 | [launch](https://testnet.bscscan.com/tx/0xb9cf3747a66388170e471595613401b67f38c35b353607632776765c6822bc80) | OpenBell registered the auction and its token. |
| 12:15:06 | 151683126 | [submitBuy](https://testnet.bscscan.com/tx/0xb018daf89e9160861a40cc26b8cff393ce8ae78d009174aeb5a3f89413d4608b) | The sender placed buy order 0. Its owner matches the owner in the order book. |
| 12:17:22 | 151683427 | [settle](https://testnet.bscscan.com/tx/0x1725487c9e22e931f62d78cd0f6aeaf1fd63a1c3acb6486f30579c4b216bb5cf) | The auction settled batch 1 with three orders. |
| 12:17:46 | 151683480 | [execute](https://testnet.bscscan.com/tx/0xb4ef6448b59d0273a2eab5e02e8a8823f610eca26f17866d581d191efdc5d074) | The book emitted `Bought`. Its OpenFour Core emitted `TradeExecuted` for the same token, using preset 9200002. |
| 12:17:52 | 151683493 | [prepareClaim](https://testnet.bscscan.com/tx/0x56d8664715b4f9239128ac19c0136f3ce0c7869e920791f67d16b72b41ad16e7) | The book prepared order 0 for its claim. |
| 12:17:55 | 151683499 | [claim](https://testnet.bscscan.com/tx/0x33bc2e1c26ed5d4de64695c74cab19e492e1aa29f111308fe99d054344ef9e9b) | The call included order 0. The book emitted `Claimed(0, false)` and marked that receipt as claimed. |

### What could another reviewer establish?

At [block 151684003](https://testnet.bscscan.com/block/151684003), PublicNode and BNB Chain agreed on the finalized block hash, the six transaction receipts, the auction’s `EXECUTED` phase and the claimed flag of order 0. PublicNode also returned the historical state below. The second endpoint did not serve these three historical contract reads at capture.

| After | Block | `receipt(0).claimed` |
| --- | ---: | --- |
| Guest submission | 151683126 | false |
| Batch execution | 151683480 | false |
| Claim | 151683499 | true |

The second argument in `Claimed(0, false)` is `refundOnly`. It does not reveal a fill quantity. The public events establish a batch purchase and a claim. The original guest session decrypted its receipt locally and reported a positive fill. We preserve that observation separately as `localObservation.hasFill`. A public replay cannot independently establish it. We publish no decrypted amounts, private keys or live guest credentials. Anyone following the explorer links can see the public sender.

## Reproduce without a wallet

From the source branch, use Node 24. The default command checks the saved data and digest offline. The tests cover the receipt checker and the links in the review.

```sh
node scripts/openbell-guest.mjs
node --test tests/openbell-guest.test.mjs tests/review.test.mjs
```

For an independent network check, run `node scripts/openbell-guest.mjs --replay`. This makes read-only calls to public BSC testnet nodes. Historical state requires an archive provider. A missing historical response leaves that check unresolved. Neither command runs the guest auction, requests funds, places an order or claims again.
