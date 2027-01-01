# Relay Review

**Hinkal · Private transactions on BNB Chain**

A payroll operator receives a question about a private payment. Posting a salary spreadsheet in a support channel would expose the very details the team wants to protect. A block explorer alone cannot tell the reviewer which employee was paid.

Relay Review helps the operator share a narrow answer. It checks a fictional USDT payout against a local fee reserve, catches an unrelated success reply and exports the decision without amounts, names, addresses or transaction hashes. A reviewer can distinguish a successful rehearsal from a completed payment.

## What to try

Open the [demo](https://minikwave.github.io/bnb-shielded-invoice/tracks/hinkal/) or [watch the walkthrough](https://minikwave.github.io/bnb-shielded-invoice/tracks/hinkal/video/). Select **Mainnet evidence** to see two nodes agree on a historical Hinkal call. Choose **Low budget** to see a 0.50 USDT shortfall, then compare **Wrong reply** and **Matching reply**. Download the decision and check which details stayed local.

## Evidence and limits

We read Hinkal's public chain, token and contract directories and checked deployed code on BNB Chain. A standalone command can inspect a public direct call to Hinkal's core. The saved example is a third-party observation with no connection to the sample payroll.

The private transfer and response are simulations. We have no private mainnet transaction of our own. No funds moved. The mandatory Hinkal mainnet flow remains outstanding. See [reproduction instructions](./README.md) for scope and checks.
