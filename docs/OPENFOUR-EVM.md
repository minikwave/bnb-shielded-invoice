# OpenFour · Running our bid logic in a BSC testnet call

Two [BNB Chain testnet endpoints](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) ran the same unsigned contract-creation `eth_call` at [finalized block 151599172](https://testnet.bscscan.com/block/151599172). Both returned identical 480-byte results. The [capture](../evidence/openfour-evm.json) includes the responses, block hash and hashes of the source and creation bytecode.

**Who did what.** Blockwave Labs wrote [ProbeBidBook and OpenFourBidProbe](../contracts/OpenFourBidProbe.sol). The [historical OpenFour launch](OPENFOUR_LAUNCH.md) is a public third-party example from [MORE](https://www.hackquest.io/projects/MORE). The probe reads the [Vault](https://testnet.bscscan.com/address/0xCaDb6AF7945F1adf43e90E61a76306F15C9Da801) directly, checks its Core and token, and requires phase 3 (Migrated) with zero remaining inventory. Our temporary bid book rejects a commitment against that zero balance. No bid goes to MORE.

## Observed decisions

| Round | Attempt | Solidity decision |
| --- | --- | --- |
| Closed inventory | Commit with zero units available | Closed |
| Separate synthetic round | Commit a digest for 0.4 units | Accepted |
| Synthetic | Commit again from the same caller | DuplicateCommit |
| Synthetic | Reveal before the window opens | WrongWindow |
| Synthetic | Commit after the window opens | WrongWindow |
| Synthetic | Reveal the amount plus one wei | Mismatch |
| Synthetic | Reveal the original amount | Accepted |
| Synthetic | Repeat the valid reveal | DuplicateReveal |

The raw result carries chain, height, Vault, phase, remaining units, transient caller, digest, then eight decision codes in table order. The [tests](../tests/openfour-evm.test.mjs) also recompute the digest using the existing Node commitment builder.

## Reproduce

Run from the repository root. Replay checks the saved data and source digest offline. The Node tests require the repository dependencies.

```sh
node scripts/openfour-evm.mjs --replay
node --test tests/openfour-evm.test.mjs
node scripts/openfour-evm.mjs --live
```

Live mode requires native Solidity 0.8.28 on PATH. Optionally append the compiler path after `--live`. The script compiles in memory for Paris, with optimizer runs set to 200 and the metadata hash disabled. Use `--capture` in place of `--live` only to replace the saved JSON. A new observation may use a different block. The endpoints share infrastructure and the recorded bytes rely on their responses.

**Limitations.** The temporary caller is a simulated constructor address. Each call discards both bid books. No signature, wallet, deployment, transfer, transaction hash or persisted state exists. The synthetic salt and amount are public test values. This probe demonstrates window and commitment checks with a coordinator switching phases. It provides no real bid secrecy, enforceable deadline, allocation or custody service.
