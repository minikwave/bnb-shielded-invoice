# Flap Pool Launch · checking a published testnet example

**Shielded Invoice sent no transaction.** The [SHLD launcher creation](https://testnet.bscscan.com/tx/0x8eb0a79e55332216b917c745e320b2c4a1250a42ca2078acc1b4ff1149effc2b) belongs to the independent [Shielded Launch project](https://github.com/gaengji7512/flap-shielded-launch/blob/main/README.md). We use its public event and input as a compatibility test. We claim no role in its deployment, funds or participation.

## What we verified

The [capture](../evidence/flap-round.json) separates the external creation from our local simulation. We read BSC testnet (chain 97) through one public RPC on 30 December 2026 at 16:29 UTC. The [earlier three-endpoint check](FLAP-EVIDENCE.md) covers a different fixture.

| Check | Recorded observation |
| --- | --- |
| External creation at [block 150114662](https://testnet.bscscan.com/block/150114662) | The transaction succeeded at the [Pool Launch Portal](https://testnet.bscscan.com/address/0x000042108465206185A077Edc3F3fd2b49060000). The factory in the decoded `newLauncher` call matched its `FlapNewLauncherCreated` event. |
| Contract state at [block 151525296](https://testnet.bscscan.com/block/151525296) | `getLauncher` linked the [82-byte launcher](https://testnet.bscscan.com/address/0x8D85185C003399Af0c75e1946fE68C0a111c5916) to the [6,357-byte factory](https://testnet.bscscan.com/address/0xA7e901f89b46d771E83Cce30C93CEcbB431bA5DB), which returned `lf-v1`. |
| Published terms | The launcher's `description()` and the creation event agreed on SHLD, native quote asset, 3 tBNB target and 50% pool token ratio. The target is a parameter. Amount raised and current participation availability are unknown. |
| Factory and Portal gates | `enabled=false`, multiplier 10,000 bps. The feature flags were zero, including the creation pause bit. The native salt lock fee was 0.005 tBNB. A previous creation does not establish current factory enablement. |

The [official deployment list](https://docs.flap.sh/en/flap/v2/developers/deployed-contract-addresses) identifies the Portal. The [indexing guide](https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-an-indexer) defines the event and fixed-point terms. The [contract guide](https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-on-pool-launch) and [interface](https://github.com/flap-sh/FlapPoolLaunchVaultExample/blob/main/src/flap/IPortal.sol) explain the view calls.

## Fixed amount check

At [block 151661260](https://testnet.bscscan.com/block/151661260) three BSC testnet endpoints agreed on [the selected launch fields](../evidence/launch-comparison.json). The factory's `launcherDataSchema()` lists a denomination with 18 decimals, minimum and maximum commitments, and a sale duration. We compared the corresponding amount and count fields with the SHLD launcher's view calls.

| Launcher view | Result |
| --- | --- |
| `denomination()` | 500000000000000000 wei, or 0.5 tBNB per commitment |
| `minCommits()` and `maxCommits()` | 6 each |
| `description()` | The 3 tBNB target equals 6 × 0.5 tBNB. Its other selected terms still match the creation event. |

The local 0.03 tBNB example falls below the fixed denomination. It tests commitment integrity only. No one attempted a deposit in this check. We observed no on-chain acceptance or rejection. We did not establish a current commitment count, remaining capacity, deadline or eligibility. Portal still reported the factory disabled, which alone cannot settle those questions for an existing launcher.

Run the offline comparison and tests with Node 22+. The optional `--live` flag on the first command repeats public reads at a new common finalized block. The capture keeps selected Core words, schema field names, types, decimals and structured terms. It omits creator identities and free-form descriptions.

```sh
node scripts/launch-comparison.mjs
node --test tests/launch-comparison.test.mjs tests/launch-evidence.test.mjs tests/launch-readiness.test.mjs tests/review.test.mjs
```

## What our code reproduced

1. The [local helper](../src/flap-stub.mjs) re-encoded the same factory and the observed 512-byte opaque payload. The resulting calldata matched the transaction input byte for byte. The external transaction carried 0.005 tBNB. Our preview uses zero value. This checks ABI encoding only. We did not reconstruct the factory-specific payload from scratch or simulate EVM execution.
2. The [diagnostic](../scripts/flap-round.mjs) bound a synthetic participation plan to chain 97, the launcher and the public creation hash. A sample contribution of 1% of the target (0.03 tBNB) existed only as a local integer.
3. The local verifier rejected changes to the amount and round. It accepted the matching reveal once and rejected reuse of the same nullifier in memory. The public deterministic test salt provides no secrecy. The salt lock fee concerns token creation and is separate from the local commitment salt.

No participant, reveal, raw calldata or creator identity is stored in the capture. The source transaction remains public. These checks establish neither production privacy nor a deployed participation mechanism. The Four.meme flow is independent.

## Reproduce with Node.js 22+ and project dependencies

```sh
node --test tests/flap-round.test.mjs tests/flap-fixture.test.mjs tests/flap-stub.test.mjs
node scripts/flap-round.mjs
```

The tests use synthetic offline inputs. The script reads the historical transaction and receipt, then checks contract state at a finalized block. Only view functions are sent to `eth_call`. Results go to `out/flap-round.json`. The saved capture remains unchanged. The RPC must serve the original receipt and the current finalized state.
