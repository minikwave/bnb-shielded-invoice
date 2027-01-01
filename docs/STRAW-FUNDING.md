# STRAW5 on BSC testnet

**[Ticket 13 was accepted](https://testnet.bscscan.com/tx/0x3b99553a5e355e256ca678bfce58e4158763b510cf2a8276663073548657aa33).** At 11:55:05 UTC on 31 December 2026 our test wallet joined [Long Straw’s third-party draw](https://sontrh.github.io/long-straw/#/draw/0x5dc57579028b8ed1705083ec72a00b2698538e65), using Flap’s testnet portal. The earlier disconnected listing and funding simulation below predate this transaction.

## Reproduce the receipt check

```sh
node scripts/straw5-entry.mjs
node scripts/straw5-entry.mjs --replay
node --test tests/straw5-entry.test.mjs
```

The offline command checks the pinned [snapshot](../evidence/straw5-entry.json) against the launch terms. It cannot independently authenticate the blockchain. Replay reads only BSC testnet chain 97. It verifies the [approval](https://testnet.bscscan.com/tx/0x9d5fb0d4623f8643691cfd0dd0c095b8130382a32b0ffde993924839af938300) and the entry on two RPC endpoints, then uses PublicNode for historical state. A non-archive node can report missing historical state. In that case a successful receipt check alone cannot establish the later allowance.

1. The [published factory and test asset](https://github.com/sontrh/long-straw/blob/aaa5249f3b4cfe8ff7efb259eccb0abf2ee0147b/js/networks.json) match the launcher’s creation record and the USD contract.
2. A single 500 test USD debit and the launcher’s `Entered` event point to the same wallet. The emitted index was 12. The entry transaction paid 0.0002 tBNB for the carrier and 0.0002 tBNB for recipient gas. The entry gas fee itself was 0.000025976625 tBNB.
3. At block 151680474, the wallet was registered, the public key matched slot 12, 13 tickets were recorded and the unspent allowance was zero. Two nodes agreed at capture. The [launcher](https://github.com/sontrh/long-straw/blob/aaa5249f3b4cfe8ff7efb259eccb0abf2ee0147b/src/StrawLauncher.sol) was still accepting entries. Neither a winning seat, a claim nor a payout is demonstrated.

This is a test of public receipt verification against a third-party launch. It does not demonstrate a private payment, an anonymous entry or an execution of our synthetic bids. No wallet connection or ticket secret is needed to review it.

## Earlier funding study

## What the launch specifies

At [block 151668291](https://testnet.bscscan.com/block/151668291) on 31 December 2026 at 10:23:39 UTC, the scheduled cutoff was still ahead. See the [creation transaction](https://testnet.bscscan.com/tx/0x6289f6c3496f832155397d9393ed5fb9f9ac5ca7f2f936c148c14b8d754b48e7), [decoded inputs](../evidence/flap-window.json) and [new check](../evidence/straw-funding.json).

| Field | Interpretation |
| --- | --- |
| Ticket | 500 test USD, one ticket per wallet according to the description |
| Gate | Zero address. The factory specifies no extra token-holding condition. This does not establish eligibility for any particular account. |
| Entry cutoff | 3 January 2027 at 09:31:33 UTC (18:31:33 KST) |
| Seats | Six winners. Available entries are unknown. |
| Claim window | 600 seconds from the draw transaction. The entry receipt cannot establish a claim or refund. |

The description mentions a public randomness beacon and a separate wallet for a winner's claim. The description alone cannot guarantee a refund or successful claim. Do not send tokens to the launcher address as a substitute for a ticket.

### What was observed

All twelve successful calls came from distinct sender addresses. Each matched a 500-token transfer and included 0.0004 tBNB in transaction value. This is separate from gas. It does not establish a mandatory fee or a count of unique people. The launcher held 6,000 test tokens. The 3,000-token target and the balance do not tell us how many entries remain. The published record omits individual bidder addresses and ticket inputs.

## Free test tokens on chain 97

1. The [BNB Chain testnet faucet guide](https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/) lists a support bot and Discord for gas requests. Availability depends on the service. No mainnet purchase is part of this check.
2. On the [Flap testnet faucet](https://abc.flap.sh/faucet), the **USDT** card advertises 1,000 test tokens. The contract reports **USD** with 18 decimals. Its address is `0x190C989D5665a0e404B444b53CAE9AbCfb600157`. The USD1 card points to a different asset. [Flap documents permissionless minting](https://docs.flap.sh/en/flap/v2/developers/flap-infrastructures/flap-vault-ex) for this test token.
3. [A third party minted 1,000](https://testnet.bscscan.com/tx/0x013dba508edded9434eb6ffab0211cddb266cf5f4d02d848ea0e35d7e0e1fb38) directly to the calling address with zero attached native value. The receipt and Transfer log confirm the mint. They do not identify which website the caller used.

## Reproduce

Run from the project root with Node 22+. The first two commands work offline.

```sh
node scripts/straw-funding.mjs
node --test tests/straw-funding.test.mjs tests/openfour-week.test.mjs
```

- `node scripts/straw-funding.mjs --history` checks the historical records again using read-only RPC calls. It requires historical state access.
- `node scripts/straw-funding.mjs --simulate /path/to/solc` uses solc 0.8.28 to compile [the constructor](../contracts/StrawFundingCheck.sol) and run temporary creation calls at a fresh finalized block. The saved run agreed across three RPC endpoints. The script requires two matching responses, the historical launcher balance and the same compiled code. A change can invalidate the comparison.

The simulation mints 1,000 units for a temporary contract, sets an allowance of 500, then resets it to zero. The launcher balance must remain unchanged. These operations only exist inside the simulation. No token transfer, ticket call, account key or deployed contract is needed.

[72 focused tests](../evidence/participation-tests.txt) · [OpenFour search](OPENFOUR-WEEK.md)
