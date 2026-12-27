# Shielded Invoice · Asset previews

Run from the project root with Node.js 22 or later. These commands need no package install, wallet or API key. Only the last command uses the network.

```sh
node --test adapters/adapters.test.mjs
node adapters/preview.mjs
node adapters/flap.mjs
```

## What was checked

| Path | Result | Evidence |
| --- | --- | --- |
| Flap Pool Launch Portal · live | The three BSC testnet RPC URLs agreed on the block hash, version, bytecode digests and implementation address. | [RPC snapshot](flap.testnet.json) |
| Four.meme Classic · local | A simulated Helper3 response supplied an asset label for an invoice preview. | [Request and response fixture](four.fixture.json) |
| Adapter tests · local | 6 Four.meme and 4 Flap checks passed with synthetic data. | [Test results](tests.tap) |

## Flap on BSC testnet

At [block 150879574](https://testnet.bscscan.com/block/150879574) on 2026-12-27 UTC, the [Pool Launch Portal](https://testnet.bscscan.com/address/0x000042108465206185A077Edc3F3fd2b49060000#code) returned `v1.3.0`. Its proxy runtime measured **2,787 bytes**. Its [implementation](https://testnet.bscscan.com/address/0x1918b818cb7b175b23e643660da77ca827b74d14#code) measured 19,040 bytes. Flap lists a separate Portal for bonding curves. [Flap deployment registry](https://docs.flap.sh/en/flap/v2/developers/deployed-contract-addresses)

[flap.mjs](flap.mjs) checks chain 97, selects the lowest finalized height reported by the three [BNB Chain endpoints](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/), then reads that block, the proxy code, the [ERC-1967 implementation slot](https://eips.ethereum.org/EIPS/eip-1967), the implementation code and `version()`. SHA-256 covers the raw runtime bytes. A new run checks a fresh block and prints JSON. The saved file stays unchanged.

These reads created no transaction. They establish the state of an existing Portal. The invoice anchor requires its own deployment receipt. Proxy upgrades can change the implementation without changing the proxy size.

## Four.meme invoice preview

The [Classic integration guide](https://github.com/four-meme-community/fourmeme-docs/blob/main/docs/integration-guide.md) lists a BSC mainnet Helper3 address. It gives no BSC testnet address. [preview.mjs](preview.mjs) therefore supplies a local reader with synthetic addresses and ABI data. No live Four.meme deployment is claimed.

```js
import { previewInvoiceAsset } from './adapters/four.mjs';

// Supply a trusted read(method, params) and a verified testnet Helper3 address.
const asset = await previewInvoiceAsset({ token, helper, read });
const invoicePreview = { asset };
```

[four.mjs](four.mjs) checks the chain and requests [getTokenInfo(address)](https://github.com/four-meme-community/fourmeme-docs/blob/main/contracts/interfaces/ITokenManagerHelper3.sol). It displays the manager version, quote asset and migration flag. Only the public token and helper addresses enter the call. A live RPC provider could associate that query with the caller's network address. Keep the response out of the invoice commitment. The adapter cannot approve, trade or settle an invoice.
