# Flap Pool Launch participation windows

**Later result.** The launcher [accepted our STRAW5 ticket](STRAW-FUNDING.md) at block 151680463. This page preserves the earlier observations.

**At 09:40:49 UTC on 31 December 2026, STRAW5 was before its published entry cutoff.** SHLD was within an estimated 30-day window. Neither result establishes that a specific account could enter. The check used public reads on BSC testnet, chain 97. It used no wallet, signature, approval, deposit or transaction submission.

## Scope

The [capture](../evidence/flap-window.json) covers the 5,000 blocks from [151657593](https://testnet.bscscan.com/block/151657593) through [151662592](https://testnet.bscscan.com/block/151662592), 09:03:14–09:40:49 UTC. It also checks the earlier SHLD creation separately. These samples cover a small part of the testnet's history.

We followed [Flap's deployment list](https://docs.flap.sh/en/flap/v2/developers/deployed-contract-addresses) and [indexing guide](https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-an-indexer). The list below comes from `FlapNewLauncherCreated` logs at the Pool Launch Portal. Every row matched its transaction and block hash, Portal registration and launcher description. The script compares the symbol, quote asset and target. It checks the [factory schema](https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-on-pool-launch) before interpreting direct creation inputs.

| Third-party creation | Block | Entry cutoff in UTC | At observation |
| --- | --- | --- | --- |
| [JJJJ](https://testnet.bscscan.com/tx/0xd866d3db26388afc9209aa3ed11bbf20fe62d7312df0064220ae218b81dd426d) | 151658353 | Unknown | Indirect creation |
| [STRAW1](https://testnet.bscscan.com/tx/0x1b232ce23cc3245c08927de24a4055092ff0ab9990587341166b542b290e2d51) | 151659759 | 2026-12-31 09:21:10 | Past cutoff |
| [STRAW2](https://testnet.bscscan.com/tx/0x1308952a67a29ae53c093c8c735bf3085613fa1e447acf0fc30f3b963fe42ae6) | 151659992 | 2026-12-31 09:22:55 | Past cutoff |
| [SEEN](https://testnet.bscscan.com/tx/0xf351f161ec7e599e2da3e3191bac36c91f8bd149fdd29cf8e3199537cb0f6531) | 151660670 | 2026-12-31 09:28:10 | Past cutoff |
| [FEW](https://testnet.bscscan.com/tx/0xd6ded420f0ebb72a88e85cdc0878360f72a535efb04d7e5637ac024c57b0f8f0) | 151660676 | 2026-12-31 09:27:38 | Past cutoff |
| [STRAW5](https://testnet.bscscan.com/tx/0x6289f6c3496f832155397d9393ed5fb9f9ac5ca7f2f936c148c14b8d754b48e7) | 151661360 | 2027-01-03 09:31:33 | Before cutoff |

JJJJ reached the Portal through another contract. Its outer input does not provide the direct creation fields used here. Entry timing remains unknown.

## STRAW5

The [launcher](https://testnet.bscscan.com/address/0x5dc57579028b8ed1705083ec72a00b2698538e65) was created at 09:31:34 UTC on 31 December. Its [factory](https://testnet.bscscan.com/address/0x1ff77902becdca7cad62554ecaa62123fc8d97ad) defines `closesAt` as an absolute time. Its `gate` field is the zero address, so the schema specifies no extra token-holding gate. The six seats count winners. The entry price is 500 units of [this testnet token](https://testnet.bscscan.com/address/0x190c989d5665a0e404b444b53cae9abcfb600157), giving a target of 3,000 units.

The [ERC-20 views](https://eips.ethereum.org/EIPS/eip-20) reported the symbol `USD`, 18 decimals and a balance of 6,000 units for the launcher at the observation block. The symbol is a test token label with no verified dollar value. Neither the balance nor the target measures remaining entries. Current phase, account eligibility and acceptance were unverified.

## SHLD

The [earlier SHLD creation](https://testnet.bscscan.com/tx/0x8eb0a79e55332216b917c745e320b2c4a1250a42ca2078acc1b4ff1149effc2b) occurred at [07:49:11 UTC on 23 December](https://testnet.bscscan.com/block/150114662). Its factory describes `saleDuration` in seconds. The input contains 2,592,000 seconds. Adding those 30 days to the creation time gives **22 January 2027 at 07:49:11 UTC**, assuming the window began at creation. The contract's exact deadline and any early closure remain unverified.

The input agrees with the [earlier fixed amount check](flap-round.md). Each commitment requires 0.5 tBNB. Both count limits are six. The 0.03 tBNB local example falls below that amount. The launcher had zero native balance in this snapshot. The balance alone cannot show how many commitments remain available.

## Reproduction

Run these checks offline from the project root with Node.js 22 or later. They use the saved observations and synthetic ABI inputs.

```sh
node scripts/flap-window.mjs
node --test tests/flap-window.test.mjs
```

The optional command `node scripts/flap-window.mjs --replay` reads the same historical range using [PublicNode](https://bsc.publicnode.com/) and prints the selected fields. It requires historical state access. The fixed end hash and a SHA-256 checksum pin the saved projection. The script does not refresh the observation time or overwrite evidence. The capture omits raw calldata, creator identities and free-form descriptions. All listed transaction hashes belong to external testnet creations.
