# ShieldedInvoiceAnchor on BSC testnet

The [contract](https://testnet.bscscan.com/address/0x201b71b83e49efd540f20ad5eb8ba277b1766afa#code) records a timestamp for a synthetic receipt. The two hashes come from [our mock invoice](../report/dryrun.receipt.json). The earlier dry-run file still shows the state before broadcast. The separate [chain record](../evidence/anchor-testnet.json) contains the finalized result.

| Action | Chain 97 | What to inspect |
| --- | --- | --- |
| Deploy our [contract](../contracts/ShieldedInvoiceAnchor.sol) | [Block 151733592](https://testnet.bscscan.com/tx/0xa0ab9ab44084a25ebc9427ce40c9dcf5a8de29f2fe5b3b776f40a54caa3c3a13) | Contract creation with zero value and 433 bytes of runtime code |
| Record the synthetic receipt | [Block 151733763](https://testnet.bscscan.com/tx/0x71933306b48e96ef77d653a580bf74ae38c8510c47a4164c20122904bc6bc172) | One ReceiptAnchored event and the timestamp 2026-12-31 18:35:34 UTC |

## Source verification

On 1 January 2027 KST, [BscScan displayed Exact Match](https://testnet.bscscan.com/address/0x201b71b83e49efd540f20ad5eb8ba277b1766afa#code) for ShieldedInvoiceAnchor. The [Standard JSON input](./ShieldedInvoiceAnchor.standard.json) contains just this MIT-licensed Solidity file and its compiler settings. We used solc 0.8.28+commit.7893614a, Paris, 200 optimizer runs, no metadata hash and no constructor arguments. Source matching establishes which code runs at this address. It cannot prove a payment.

[Replay the recorded evidence](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#testnet) · [Watch from 01:50](https://minikwave.github.io/bnb-shielded-invoice/video/#testnet)

## Verify without a wallet

Use Node 22 or newer and Foundry. The [build profile](../foundry.toml) sets Solidity 0.8.28, Paris, optimizer 200 and no metadata hash. Run the following commands at the repository root. The final command needs internet access for read-only queries to the two public BSC testnet RPC endpoints.

```sh
npm ci --ignore-scripts --no-audit --no-fund
forge test
node --test tests/verify-testnet-anchor.test.mjs
node scripts/verify-testnet-anchor.mjs 0xa0ab9ab44084a25ebc9427ce40c9dcf5a8de29f2fe5b3b776f40a54caa3c3a13 0x71933306b48e96ef77d653a580bf74ae38c8510c47a4164c20122904bc6bc172
```

The [verification script](../scripts/verify-testnet-anchor.mjs) checks chain 97, finality, canonical block membership, creation code, address and deployed runtime. It compares the second transaction's inputs and event against the original receipt hash and criteria hash and verifies the timestamp against both the block header and `anchoredAt(receiptHash)`. The two nodes must agree. The saved read height can differ from a fresh check.

## What the timestamp proves

A sender published a particular hash by the block time. The sender and both hashes are visible. Anyone can register a hash first. An anchor alone cannot prove authorship, payment or settlement. Do not publish hashes of sensitive, easily guessed inputs.

The [earlier simulation](../evidence/anchor-simulation.json) used temporary calls at block 150882073. Our separate [OpenFour bid probe](OPENFOUR-EVM.md) and the six synthetic bids remain simulations. The OpenBell practice auction and Long Straw draw are third-party testnet applications. Our anchor does not run them. No ZEC, Hinkal or mainnet activity was required. The repository's demo remains read-only.
