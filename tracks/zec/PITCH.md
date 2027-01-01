# ZEC Counter

**Shielded Labs × NoirWallet · Bringing ZEC to BNB Chain**

A customer starts with Zcash. A merchant needs USDC on BNB Smart Chain. When the swap service reports success, what can the merchant verify?

[Trace a completed testnet swap](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/testnet/). We sent **0.004 TAZ** to Tidepool’s quoted deposit address. The [Zcash deposit](https://api.testnet.zecblock.com/v1/transactions/e32013e741a7bd39cbfb6fec1e479663d0a34b3b3d20e3748fd779463b5313d4) spent a faucet output. A [NEAR testnet withdrawal](https://testnet.nearblocks.io/txns/3T1Jk8miFkNDpANy8a8k62dFnuUbRfC8wCyGEd5fgF3s) named the recipient, and the [BSC testnet transfer](https://testnet.bscscan.com/tx/0xa9625e14e43a2fa189a8389e199d55a117f268156dd7e31f614e00fb06f3ec87) credited that address with **4.075319 test USDC**. The payout beat the quoted minimum but missed the estimate. Change the recipient or reduce the recorded credit by one base unit to see the receipt check fail.

The [invoice desk](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/) shows why this matters before checkout. A separate ZIP 321 example budgets 0.1 ZEC. A historical dry quote estimates 102.29 USDC with a quoted minimum of 101.27. The merchant sees a shortfall against a 102 USDC invoice. That preview remains unpaid.

The testnet swap used a custodial relay and transparent addresses. We claim no shielded transfer, NoirWallet connection or mainnet payment. The desk reuses our Shielded Invoice anchor and quote checks. ZEC Counter adds the merchant review, export and cross-chain receipt comparison.

[Watch two minutes](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/video/) · [Run locally](README.md) · [Recheck the evidence](testnet/README.md)
