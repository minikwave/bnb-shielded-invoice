# OpenFour · A closed launch must allocate zero

**Third-party testnet case.** [MORE](https://www.hackquest.io/projects/MORE) published the Core, Registry and [TSLA Market 41395 token](https://testnet.bscscan.com/token/0x54cFa364f251c062cd018216Ba26fa99b5868bEE). MORE owns the example and its transaction history. Blockwave Labs contributed the read-only [adapter](../adapters/openfour-launch.mjs), inventory check and local sealed-bid experiment. There is no affiliation or claim of launch ownership.

## What the reader checked

1. We used the token's creation block from `Core.tokens` to locate the [creation receipt](https://testnet.bscscan.com/tx/0x5930b568de88f2a5e665d56973c0951085dd2a05b28a2563dbc6a2307f0982b3). Log 23 in [block 145080101](https://testnet.bscscan.com/block/145080101) matched the published [OpenFour Core ABI](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/scripts/abi/OpenFourCore.json). The reader rechecks receipt success, emitter, event signature and membership in that block.
2. At [finalized block 151525163](https://testnet.bscscan.com/block/151525163), the MORE proxies pointed to each other. The two Core proxies shared the same implementation address, as did the two Registries. The [official developer deployment](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/developer/fork-deploy/source/bsctestnet.json) supplies the comparison addresses. The [snapshot](../evidence/openfour-launch.json) lists the implementation slot values in order of official Core, MORE Core, official Registry, MORE Registry. They describe the read block only. They do not establish the implementation versions at creation or ownership of either project.
3. The adapter compares twelve event fields to Core state, including preset 1795700948232, token, vault, amounts and module addresses. The [Vault](https://testnet.bscscan.com/address/0xCaDb6AF7945F1adf43e90E61a76306F15C9Da801) identified the same Core and token. Its initial and sold balances were each 800000000000000000000000 base units. Remaining inventory was zero. The Vault reported sold out and [phase 3, Migrated](https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/contracts/libraries/OpenFourTypes.sol).

## Two local calculations

The inventory check assigned zero to every simulated bidder. The second calculation is a **counterfactual** with 2.5 synthetic units and a 0.8 cap. Its round ID binds the source chain, Core, creation transaction, log index, event data digest, token, preset, vault, initial inventory, synthetic supply and cap. The distinct domain keeps these bids separate from the inventory check. Increasing the second reveal by one wei reduced valid reveals from six to five and its allocation from 0.412047974795585316 units to zero.

No bid went on-chain. Public deterministic salts provide no secrecy. This adapter recognizes this specific historical example and rejects changes to the expected closed state. It cannot execute a launch or authorize a sale. The browser demo remains a separate simulation.

## Verify

With the repository dependencies installed, run these from the project root.

```sh
node scripts/openfour-launch.mjs --replay
node --test tests/openfour-launch.test.mjs
node scripts/openfour-launch.mjs --live
```

Replay checks the projected data and calculations offline. It cannot authenticate the source. Live mode requests the receipt and current finalized state from a [public BSC testnet RPC](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) and writes no files. Use `--capture` to save a separate snapshot under `out/openfour-launch.json`. Creator addresses, signatures, raw transactions and metadata are excluded. All reads are unsigned.
