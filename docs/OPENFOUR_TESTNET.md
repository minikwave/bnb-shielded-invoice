# Four.meme · Public BSC testnet reads and a local sealed bid

At [block 151519759](https://testnet.bscscan.com/block/151519759) on **30 Dec 2026, 15:47:26 UTC**, the [OpenFour development Registry](https://testnet.bscscan.com/address/0xE5014c0616e528B0ABF7CC120A58032c1FbE7060) and [Core](https://testnet.bscscan.com/address/0xd6DAC7815A3B007822E0829bcDB3f193041285Db) pointed to each other. Neither reported a pause. Six unsigned `eth_call` responses at that finalized block are in the [record](../evidence/openfour-testnet.json).

The Registry resolved **Bonding V1** (1778027615722) with both active and create-enabled flags. The token, vault, curve, trade and migration module IDs matched the [published testnet configuration](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/developer/fork-deploy/source/bsctestnet.json). All five implementation addresses were nonzero. As a negative control, Core returned `exists=false` for our [synthetic token](../adapters/openfour.fixture.json).

The [adapter](../adapters/openfour-testnet.mjs) includes the block hash, Registry, Core and hash of the preset response in a local round ID alongside the synthetic launch and rules. This yields a separate set of six deterministic example bids. The original browser demo stays reproducible with its own fixed seed and round ID.

| Local experiment | Valid reveals | Bid 2 allocation | Unallocated |
| --- | ---: | ---: | ---: |
| Baseline | 6 | 0.281073132085867565 | 0 |
| Increase bid 2 reveal by one wei | 5 | 0 | 0.277762666164748186 |

## Reproduce from the repository root

```sh
npm ci --ignore-scripts --no-audit --no-fund
node scripts/openfour-testnet.mjs
node --test tests/openfour-testnet.test.mjs
```

Replay checks the saved request targets, calldata, decoded results and local arithmetic offline. The snapshot relies on a [public BNB Chain RPC](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/). Replay cannot authenticate a provider's response. To record a fresh finalized block in `out/openfour-testnet.json` while keeping the archived evidence, run `node scripts/openfour-testnet.mjs --capture`. Each block yields a different round ID and potentially different allocations. The table above describes the original block.

Only contract reads used the testnet. The preset does not enforce our sealed bid rules. Bids, salts, allocations and all launch events are synthetic and public. No wallet, signature, transaction, token creation, custody or payment was involved. A deployed integration still needs a genuine launch event, inventory and phase checks, authenticated commitments, private salts and enforced deadlines.

## Repeat at a later block

At [block 151520387](https://testnet.bscscan.com/block/151520387) the [second capture](../evidence/openfour-followup.json) returned the same Registry, Core, preset ID and module addresses. The new block produced a different round ID. Bid 2 received 0.503973075085113723 units before the one-wei change and zero after. This time the remaining valid requests filled the 2.5 units. The local rule rejects the altered bid in both rounds. It does not guarantee that every round exhausts the supply.

Run `node --test tests/openfour-testnet.test.mjs` to verify both captures offline. The live command saves a separate file in `out/`.
