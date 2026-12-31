# STRAW5 ticket terms and test funding

**The test token was available. We could not verify a working way to enter.** The [official Flap listing](https://abc.flap.sh/board?tab=launch-pages) led to [Practice Straw 5 on BSC testnet](https://abc.flap.sh/launcher/0x5dc57579028b8ed1705083ec72a00b2698538e65?chain=bnb-testnet&lang=en). With no wallet connected, the chain-specific page displayed the description and creation details. We saw no ticket control there and could not verify a separate entry interface. A wallet connection might change that view. No account was connected, no live approval was granted and no transaction was sent.

## What the launch specifies

At [block 151668291](https://testnet.bscscan.com/block/151668291) on 31 December 2026 at 10:23:39 UTC, the scheduled cutoff was still ahead. See the [creation transaction](https://testnet.bscscan.com/tx/0x6289f6c3496f832155397d9393ed5fb9f9ac5ca7f2f936c148c14b8d754b48e7), [decoded inputs](../evidence/flap-window.json) and [new check](../evidence/straw-funding.json).

| Field | Interpretation |
| --- | --- |
| Ticket | 500 test USD, one ticket per wallet according to the description |
| Gate | Zero address. The factory specifies no extra token-holding condition. This does not establish eligibility for any particular account. |
| Entry cutoff | 3 January 2027 at 09:31:33 UTC (18:31:33 KST) |
| Seats | Six winners. Available entries are unknown. |
| Claim window | Configured as 600 seconds. We did not establish the start time, verify a proof or test the refund path. |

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
