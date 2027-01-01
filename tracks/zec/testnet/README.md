# Verify the testnet swap

[Open the transaction review](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/testnet/) · [Two-minute demo](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/video/) · [Local setup](../README.md)

On 1 January 2027 UTC, ZEC Counter exchanged **0.004 TAZ for 4.075319 test USDC** through [Tidepool](https://www.usetidepool.tech/docs/guides/bridge-zcash-testnet), an independent custodial relay. The signed quote estimated 4.076912 with a minimum of 4.036142. The recipient received 0.039177 above that minimum.

| Record | Independent check |
|---|---|
| [Zcash](zcash/receipt.json) | [Faucet output 0](https://api.testnet.zecblock.com/v1/transactions/062c117f34c94b350a5308156e947c66a54b6ebd4f51ad597c4b2af651f17f7d) funded the [deposit](https://api.testnet.zecblock.com/v1/transactions/e32013e741a7bd39cbfb6fec1e479663d0a34b3b3d20e3748fd779463b5313d4). The 0.125 TAZ input covered the 0.004 deposit, 0.0001 fee and 0.1209 change. The relay address matches the quote. |
| [NEAR](near/receipt.json) | The [final execution](https://testnet.nearblocks.io/txns/3T1Jk8miFkNDpANy8a8k62dFnuUbRfC8wCyGEd5fgF3s) debited 400,000 units of the Zcash asset and credited 4,075,319 units of the BSC asset. The withdrawal memo names the BSC recipient. |
| [BNB Smart Chain](bsc/receipt.json) | Two RPCs agreed on the [finalized transfer](https://testnet.bscscan.com/tx/0xa9625e14e43a2fa189a8389e199d55a117f268156dd7e31f614e00fb06f3ec87) at block 151,887,322, log 3. On chain 97 the [test token](https://www.usetidepool.tech/docs/guides/bridge-bsc-testnet) uses six decimals. PublicNode showed the recipient balance change from 0 to 4,075,319 base units. BNB Chain supplied a later balance only. |

[The browser comparison](match.mjs) checks the saved chain records against [the relay response](relay.json). Try **Wrong recipient** and **One unit short**. An altered copy can still clear the quoted minimum yet disagree with the executed amount. A match establishes consistency among the files. The browser does not authenticate their origin.

## Read the chains again

Run these optional commands from `tracks/zec` with Node 24. Each queries public services and prints JSON. No signer, key, deposit or new trade is needed.

```sh
node testnet/zcash/verify.mjs
node testnet/near/verify.mjs
node testnet/bsc/verify.mjs 0xa9625e14e43a2fa189a8389e199d55a117f268156dd7e31f614e00fb06f3ec87 4036142 --pruned-bnb
```

Zcash uses one public explorer. NEAR uses an archival RPC. The [BSC flag](bsc/README.md) allows a later BNB Chain balance while still requiring PublicNode’s historical balance change. Providers may see your IP and the requested identifiers. Pruning, a later spend or a network error may prevent rechecking the saved result.

## Verify the quote signature

The optional SDK check uses the saved `quoteResponse`. Install the pinned dependencies from the npm registry, then run the local verifier from `tracks/zec`.

```sh
cd testnet/signature
npm ci --ignore-scripts --no-fund --no-audit
node check.cjs
cd ../..
```

[Tidepool’s maker key](https://www.usetidepool.tech/docs/guides/verify-quote-signatures) is `ed25519:U1Mu4u1nHnHmgABpCkfDGXt2FZj8k29UGqhkMAu4iWY`. The signature covers selected quote fields. Execution status and chain receipts require separate checks.

This transparent testnet route exposes public addresses. It demonstrates a test-token payout without demonstrating shielded settlement, a wallet integration or mainnet value. It has no effect on the [separate invoice preview](../README.md#invoice-preview).
