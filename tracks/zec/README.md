# ZEC Counter

[Trace the swap](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/testnet/) · [Try the invoice desk](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/) · [Two-minute demo](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/video/) · [Pitch](PITCH.md)

How much can a merchant safely expect from a Zcash swap, and how much actually reached BNB Smart Chain? ZEC Counter lets a merchant check both questions. The two examples use different orders and networks.

| Example | What to check | Outcome |
|---|---|---|
| [Completed testnet swap](testnet/README.md) | We exchanged **0.004 TAZ** through Tidepool. Follow the transparent Zcash deposit through NEAR testnet to the BSC testnet recipient. | **4.075319 test USDC** arrived, 0.039177 above the quoted minimum and 0.001593 below the estimate. |
| [Invoice preview](#invoice-preview) | A customer budgets 0.1 ZEC for a 102 USDC invoice. A historical mainnet dry quote estimated 102.294680… with a minimum of only 101.271733… | The minimum falls short. The invoice stays **Unpaid**. |

The browser replays saved records. No wallet, credentials or transfers are needed. The testnet swap used an independent custodial relay and public addresses. No mainnet funds moved. There was no shielded payment or connected NoirWallet session.

## Run locally

From `tracks/zec`, use Node.js 24, Python 3 and a modern browser. These checks need no package installation.

```sh
node --test test.mjs testnet/test.mjs testnet/zcash/test.mjs testnet/bsc/test.mjs
python -m http.server 8076 --bind 127.0.0.1
```

Open [the testnet receipt](http://127.0.0.1:8076/testnet/) over HTTP so the browser can load the JSON files. Follow **Zcash → NEAR → BNB Chain**. Under **Check a receipt**, compare the recorded credit with a wrong recipient and a one-unit shortfall. The browser checks consistency. For the public chain queries and optional SDK signature check, see [Verify the testnet swap](testnet/README.md).

## Invoice preview

Open [the invoice desk](http://127.0.0.1:8076/). The mainnet quote uses 18-decimal BSC USDC. The separate testnet swap uses a six-decimal test token. Neither record can settle the other.

1. **ZEC request** shows a [ZIP 321](https://zips.z.cash/zip-0321) Sapling test vector with a synthetic budget. The parser accepts exactly one test request and derives 10,000,000 zatoshi. It does not implement general address validation or open a wallet.
2. **Route** compares an editable local invoice with the saved minimum and estimate. Try 100, 102 and 103 USDC to see all three decisions. A vertical marker covers the chart interval 100–103. Other amounts still use exact integer arithmetic.
3. **BSC check** replays a read-only contract rehearsal of the original 100 USDC case. Compare the valid review and the zero-hash rejection. Changing the invoice does not generate a new network call.
4. **Report** binds the selected amount and quote to a review. Export the JSON and compare the recorded fingerprints. A one-unit change in the eighteenth decimal changes both fingerprints. Only the original normalized value matches the saved rehearsal.

### Recheck the invoice preview

| Capture on 1 January 2027 UTC | Result |
|---|---|
| [Primary evidence](evidence.js), completed 12:19:32 | 1Click HTTP 201, BSC [142750323](https://bscscan.com/block/142750323) and BSC testnet [151875346](https://testnet.bscscan.com/block/151875346) |
| [Second observation](recheck.json), 12:21:58 | Other RPC endpoints checked USDC metadata and replayed the same calldata at [142750649](https://bscscan.com/block/142750649) and [151875671](https://testnet.bscscan.com/block/151875671). No second quote was used. |

To recheck the stored review against newly finalized blocks, run the first command. The second command independently requests a fresh public dry quote with fixed sample data before repeating the checks. Run these commands separately, only if network access is desired. Both print to stdout and leave the saved files intact.

```sh
node observe.mjs --recheck
node observe.mjs --read-only
```

The [capture script](observe.mjs) calls public endpoints visible in its source. RPC providers and 1Click can see requests and the caller's IP. Service limits and rate changes can affect new runs. A later block, budget shortfall or different price is possible. Neither command uses a private credential, a signer or a transaction endpoint.

### How the route is checked

- The testnet Zcash address stays in the local request. Only the **numeric budget** is reused across networks. The [1Click](https://docs.near-intents.org/integration/distribution-channels/1click-api/about-1click-api) mainnet estimate requests native ZEC as input and BSC USDC as output under `dry: true`. It passes a synthetic transparent refund address and dummy EVM recipient. Neither address should receive funds. The stored response had no deposit route and the echoed request fields matched.
- The [token catalog](https://1click.chaindefuser.com/v0/tokens) identifies ZEC with eight decimals. BSC chain ID 56, the [USDC contract](https://bscscan.com/token/0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d), its symbol and 18 decimals are checked independently. The historical expected amount is 102.294680303408209334. The minimum is the integer floor of 99% of output in atomic units. No floating-point values enter the decision.
- A quote deadline is a request boundary, never evidence of settlement. A successful check remains unpaid even before expiry. The replay is historical and never executable.

### What the contract checks

[ShieldedInvoiceAnchor on BSC testnet](https://testnet.bscscan.com/address/0x201b71b83e49efd540f20ad5eb8ba277b1766afa#code) is the existing Blockwave Labs contract. The script compares its 433-byte runtime with a fixed SHA-256 reference, reads the timestamp, simulates `anchor(review, invoice)` with `eth_call`, checks that zero reverts with `ZeroHash()` and reads the unchanged timestamp. No transaction hash exists for an eth_call. The contract accepts digest pairs without authenticating payments.

The [review logic](desk.js) uses SHA-256 over UTF-8 fields separated by a single vertical bar. The invoice binds a domain, test marker, original request URI, atomic due amount, destination chain, token contract and sample recipient. The review binds a separate domain, invoice digest, route assets, metadata block hash, estimated output, minimum and request deadline. Both digests are lowercase hexadecimal without a prefix. These are application-specific records, separate from ZIP 321. Tests independently reconstruct the values and ABI argument order.

The report omits raw amounts and addresses, but its deterministic hashes can reveal a guessable amount by enumeration. Use public samples only. Local evidence checks detect inconsistent fields. They do not certify the origin of saved files.

## Reuse and limits

The standalone app extends earlier Blockwave Labs [Shielded Invoice](https://github.com/minikwave/bnb-shielded-invoice) research on request hashes and a route checker. It reuses the public testnet anchor and the quote collection and comparison logic. The ZIP 321 budget binding, merchant workflow, two-domain review format, repeated contract rehearsal and export are specific to this project. No launch, Hinkal or AnomaPay component is needed. The testnet flow adds a signed quote, three independent chain checks and an interactive receipt comparison. [Track requirements](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) · [License](../../LICENSE).
