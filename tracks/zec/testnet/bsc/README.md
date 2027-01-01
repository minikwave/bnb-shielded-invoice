# BSC testnet USDC receipt check

## Recorded payout

The [BSC testnet transfer](https://testnet.bscscan.com/tx/0xa9625e14e43a2fa189a8389e199d55a117f268156dd7e31f614e00fb06f3ec87) at block 151887322 credited **4.075319 test USDC**, above the supplied minimum of 4.036142. Both RPC endpoints agreed on the receipt, sender (the Tidepool vault), amount and block. [Saved observations](receipt.json) · [26 offline tests](tests.txt)

```sh
node verify.mjs 0xa9625e14e43a2fa189a8389e199d55a117f268156dd7e31f614e00fb06f3ec87 4036142 --pruned-bnb
```

The BNB endpoint could not serve historical state. With this explicit flag, PublicNode must still show the exact change from 0 to 4075319 raw units at the payout block. The BNB endpoint checks the receipt and decimals, then requires at least the credited amount to remain at its latest finalized head. It observed 4075319 at block 151887838. That later balance cannot establish the historical delta on its own. Moving the tokens, an RPC pruning the required data or a service interruption can prevent a later replay.

## Strict mode

Node 22+, no dependencies. From this folder run the offline checks, then replace both arguments below with the **BSC payout transaction hash** and the **minimum raw output from the corresponding quote**. Six decimals means 1 test USDC equals 1000000 raw units.

```sh
node --test test.mjs
node verify.mjs <0xBscPayoutHash> <minimumRaw>
```

The script uses public reads against BNB Chain and PublicNode on chain 97. Both must report a successful receipt in a finalized canonical block, one [ERC-20 Transfer](https://eips.ethereum.org/EIPS/eip-20) to `0x3d71614830cf37facf4f2fb9893380937e5c12e7` from the [Tidepool test USDC contract](https://www.usetidepool.tech/docs/guides/bridge-bsc-testnet) `0x38d81431b9f76d9699af7517040d5221d9dea252`, six token decimals and the same amount and balance increase. A separate movement in that block can make the check inconclusive. Finalized tips may differ. If unverified, wait for finality or inspect RPC availability and historical state. Never infer a failed payment from a failed check.

Success prints JSON. The result supports only a BSC test-token credit. Match it separately to the [testnet relay](https://www.usetidepool.tech/docs/guides/bridge-zcash-testnet) record, recipient and source transaction. A matching credit alone does not prove a Zcash origin or seller authorization. RPCs see the requested transaction and address. No wallet, private key or signing operation is required.
