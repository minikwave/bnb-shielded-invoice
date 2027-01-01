# ZEC Counter

**Shielded Labs × NoirWallet · Bringing ZEC to BNB Chain**

A merchant accepts BSC USDC. Their customer has native ZEC. A swap quote looks high enough to pay a 102 USDC invoice. Should the merchant accept that budget?

ZEC Counter answers that question before the payer connects a wallet. A ZIP 321 test request provides a budget of 0.1 ZEC. We requested a public dry estimate, matched the destination token with its BSC contract and compared the invoice to the lower bound. The route estimated 102.294680303408209334 USDC, but its minimum was only 101.271733500374127240. The merchant can spot the shortfall before agreeing to the route.

The [demo](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/) lets judges compare three invoices and export a review. The 100 USDC example binds the quote and invoice to a pair of hashes. Two read-only simulations against an existing BSC testnet contract accepted that pair and rejected a zero hash. Neither simulation wrote state.

The exported review omits the raw invoice and addresses. The synthetic example remains guessable. The merchant always sees **Unpaid**. This is an end-to-end budget review with no Zcash transfer, wallet connection, private settlement or USDC delivery. The existing anchor and quote checks come from our Shielded Invoice work. The request-to-review workflow, binding and export are new.

[Watch the walkthrough](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/video/) · [Run the tests and fresh checks](README.md) · [Primary capture](evidence.js) · [Independent replay](recheck.json)
