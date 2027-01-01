# Flap Pool Launch · BSC testnet preflight

**The Portal is deployed. The sample launcher factory has no runtime code.** This is a separate preview in Shielded Invoice. It does not execute the Four.meme allocation or launch a pool.

[Three public RPC endpoints](../evidence/flap-fixture.json) agreed on BSC testnet (chain 97) at [block 151520225](https://testnet.bscscan.com/block/151520225). We compared the results with [the earlier snapshot at block 150879574](../adapters/flap.testnet.json).

| Read | Result at the common finalized block |
| --- | --- |
| [Pool Launch Portal](https://testnet.bscscan.com/address/0x000042108465206185A077Edc3F3fd2b49060000#code) | v1.3.0, 2,787 bytes. Proxy bytecode hash, implementation address and implementation bytecode hash unchanged. |
| [Demo factory](https://testnet.bscscan.com/address/0x000000000000000000000000000000000000dEaD) | 0 bytes of runtime code at the placeholder used by [dryrun-round-1](../scripts/flap-plan-run.mjs). |
| `launcherFactoryMultiplier(address)` | `enabled = false`, `multiplierBps = 10000`. The [Flap contract guide](https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-on-pool-launch) defines 10,000 as the unreduced floor multiplier. This value is independent of enablement. |

The sample commitment and launch calldata remain local. A real round would need a deployed factory. Mainnet enablement is a separate requirement. The read neither attempts a launch nor tests a transaction revert. No signer, funds or transaction hash were involved.

## Reproduce with Node.js 22+

```sh
node --test tests/flap-fixture.test.mjs
node scripts/flap-fixture.mjs
```

The tests use offline fixtures. The second command reuses the [Portal checker](../adapters/flap.mjs), then checks the same block hash, factory code and view result on all three RPC URLs. It writes `out/flap-fixture.json` on success. The original snapshots stay unchanged. Future blocks may show different values.
