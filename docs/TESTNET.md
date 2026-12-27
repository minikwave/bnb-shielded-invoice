# BSC testnet execution record

**Result**  The [original contract](../contracts/ShieldedInvoiceAnchor.sol) and [probe](../test/Probe.sol) ran under `eth_call`. Both [BSC RPCs](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) identified chain 97. The lower finalized height was [150882073](https://testnet.bscscan.com/block/150882073). The calls created temporary state only. No testnet signer or tBNB was available, so deployment and explorer source verification are pending.

## Check the result

1. Compile the original source with `forge build`. The [profile](../foundry.toml) selects Solidity 0.8.28, Paris, 200 optimization runs and no bytecode hash metadata. The project uses the unchanged contract from the original archive.
2. Read [the example receipt](../report/dryrun.receipt.json). The [calldata builder](../src/bnb-anchor.mjs) encodes its receipt hash and criteria hash as the two arguments. `node scripts/anchor.mjs` rejects a non-simulated receipt or a chain mismatch.
3. The first creation call returns runtime code. Both endpoints matched the local 433 bytes exactly. The live estimate was 148,007 gas units. No fee was paid.
4. The second creation call runs the probe. It creates a registry, anchors the two synthetic hashes and checks the timestamp equals the selected block's time. It also confirms that changing the criteria hash cannot overwrite the same receipt key and that a zero receipt fails. These checks are temporary. The local [contract tests](../evidence/forge.txt) separately verify the event, zero criteria, another sender and nonpayable behavior.
5. Inspect [the saved JSON](../evidence/anchor-simulation.json). The seven ABI words of `rawProbeReturn` are chain ID, block number, receipt hash, invoice criteria hash, temporary timestamp, duplicate accepted (0) and zero accepted (0). Both the transaction hash and deployment address are null. The block URL is a reference to chain state.

The [Flap proxy](https://testnet.bscscan.com/address/0x000042108465206185A077Edc3F3fd2b49060000#code) belongs to Flap. Its independently observed 2,787 bytes have no bearing on the anchor deployment. [Portal and implementation digests](../adapters/flap.testnet.json)

## Future deployment verification

A separately controlled BSC testnet signer with tBNB would be needed for a persistent deployment and a second call to anchor an example receipt. The Solidity source itself has no chain restriction. Confirm chain ID 97 on both signer and RPC, use only [testnet gas](https://docs.bnbchain.org/docs/bsc-faucet/), and keep all keys and wallet exports outside the repository. This package has no broadcast command.

After a direct creation with zero value, a public transaction hash can be checked using the read-only command below.

```sh
node scripts/anchor.mjs --receipt "$TESTNET_TX_HASH"
```

It checks finality, success, canonical block, transaction input, value and exact deployed runtime via both endpoints before producing transaction and contract URLs. No live receipt exists yet for this branch. Verify published source separately on BscScan. For the subsequent anchor transaction, compare the contract, receipt hash, criteria hash, indexed sender and event timestamp against the expected receipt and query `anchoredAt(receiptHash)`. Never treat an unrelated hash or a simulated ZEC identifier as a payment.
