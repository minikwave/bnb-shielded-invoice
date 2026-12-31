# OpenFour participation check · 31 December 2026 UTC

**No open BSC testnet sale was verified in this sample.** The one identifiable third-party sale had sold out. A short block sample and one page of listings leave earlier launches and other projects unresolved.

[Archived public reads](../evidence/openfour-window.json) · [Offline verifier](../scripts/openfour-window.mjs) · [Tests](../tests/openfour-window.test.mjs)

## Which sale could be checked?

[MORE](https://www.hackquest.io/projects/MORE) published the [TSLA Market 41395 example](OPENFOUR_LAUNCH.md). The [creation event](https://testnet.bscscan.com/tx/0x5930b568de88f2a5e665d56973c0951085dd2a05b28a2563dbc6a2307f0982b3) came from MORE's separate Core. Blockwave Labs performed this read-only comparison and has no demonstrated authority to conduct a sale or participate.

Nine unsigned [Vault reads](https://github.com/four-meme-community/openfour-docs/blob/main/contracts/interfaces/IOpenFourVault.sol) used the same [finalized block 151662654](https://testnet.bscscan.com/block/151662654) at 09:41:17 UTC. The [Vault](https://testnet.bscscan.com/address/0xCaDb6AF7945F1adf43e90E61a76306F15C9Da801) returned the Core, token and quote asset recorded in the [earlier event capture](../evidence/openfour-launch.json).

| Question | Evidence |
| --- | --- |
| Can the original sale allocate more tokens? | Phase 3 (Migrated), sold out, 0 remaining. Initial and sold amounts both equal 800000000000000000000000 token base units. |
| What amount did the Vault report? | `totalRaised()` was 4000000000000000000 base units of [the quote asset](https://testnet.bscscan.com/token/0x9A75c8fFf0ce5Ed6B9F0fc28ad57D0DAC34B05F6), equal to the event's `raiseAmount` target. |
| What must a bidder pay? | Unknown. The aggregate amount gives no individual bid size, minimum or payment receipt. |
| When did entry close? | Exact closing time unknown. The block time dates a closed-state observation. |
| Who can participate? | Eligibility, authorization and support for sealed bids remain unverified. No wallet, order, signature, funds or broadcast were used. |

## How far did the search reach?

- **Four.meme public listings.** The [documented search API](https://github.com/four-meme-community/four-meme-ai/blob/main/skills/four-meme-integration/references/token-query-api.md) returned 30 rows at 09:42:28 UTC for page 1, NEW, NOR, PUBLISH, descending. Each projected row had version 9, networkCode 0 and no explicit chainId. The documented filters give no chain 97 selector. We left networkCode unmapped and excluded those rows from testnet claims. The listing and block sample occurred at different times.
- **Official references.** [OpenFour](https://openfour.dev/) lists mechanisms. Its [developer deployment](https://github.com/four-meme-community/openfour-docs/blob/main/developer/fork-deploy/source/bsctestnet.json) lists three testnet presets. Neither establishes that a specific sale accepts participants. The [Classic guide](https://github.com/four-meme-community/fourmeme-docs/blob/main/docs/integration-guide.md) identifies BSC mainnet addresses.
- **Event coverage.** The [BNB Chain testnet RPC](https://docs.bnbchain.org/bnb-smart-chain/developers/json_rpc/json-rpc-endpoint/) failed to return a usable 5,000-block log batch and returned limit error −32005 for a 1,000-block request. We stopped log queries. Neither range counts as coverage. The explorer address page also returned HTTP 403.
- **Separate header check.** We read 32 consecutive block headers with `eth_getBlockByNumber` from [151662623](https://testnet.bscscan.com/block/151662623) through [151662654](https://testnet.bscscan.com/block/151662654), 09:41:03–09:41:17 UTC. Every header excluded the documented [OpenFour TokenCreated topic](https://github.com/four-meme-community/openfour-docs/blob/main/docs/integration-guide.md#101-tokencreated). This says nothing about pre-existing open sales or different event signatures.

The [Ethereum log bloom algorithm](https://github.com/ethereum/go-ethereum/blob/master/core/types/bloom9.go) places three bits per topic. For the saved event signature, the first six bytes of Keccak-256 over the raw 32-byte topic are `286b550183d1`. Masking each two-byte pair with 2047 gives positions 107, 1281 and 977. A missing bit rules out that topic in the supplied header. All three bits together imply only a possible match. The [known MORE creation block](https://testnet.bscscan.com/block/145080101) passes this positive control.

## Replay offline

```sh
node scripts/openfour-window.mjs
node --test tests/openfour-window.test.mjs
```

Use Node 22.14 or newer. The verifier checks the archived fields, parent links, positive control and arithmetic. It cannot authenticate the RPC, reconstruct full headers or update sale status. The list retains only selected network and version fields. Creator addresses, arbitrary token metadata and bidder details were omitted.
