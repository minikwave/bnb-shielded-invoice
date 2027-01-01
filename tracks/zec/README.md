# ZEC Counter

[Try the invoice desk](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/) · [Walkthrough](https://minikwave.github.io/bnb-shielded-invoice/tracks/zec/video/) · [Pitch](PITCH.md)

A merchant charges 102 USDC on BNB Smart Chain. The payer has 0.1 ZEC. The historical quote expected more than 102, but its minimum was only 101.271733500374127240. ZEC Counter catches that gap before anyone releases goods, then lets the merchant share a review that explicitly keeps the invoice unpaid.

**Scope.** A complete pre-payment review uses a test-only ZIP 321 request, a recorded public native ZEC quote, two BSC contract checks and a local decision. The browser is a replay. There was no payment, shielded transfer, swap execution, signed transaction or persisted anchor. The [track](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) asks for a verifiable end-to-end use case. The acceptance of a pre-payment flow without settlement remains unconfirmed.

## Run independently

Use the files in this folder, Node.js 24 and a modern browser. No package install or environment variables are needed.

```sh
node --test test.mjs
python -m http.server 8076 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8076/). The static app also works directly from index.html in Chrome. Web Crypto needs a secure context. No external calls, wallet connection or payment action are available in the app.

1. **ZEC request** shows a [ZIP 321](https://zips.z.cash/zip-0321) Sapling test vector with a synthetic budget. The parser accepts exactly one test request and derives 10,000,000 zatoshi. It does not implement general address validation or open a wallet.
2. **Route** compares an editable local invoice with the saved minimum and estimate. Try 100, 102 and 103 USDC to see all three decisions. A vertical marker covers the chart interval 100–103. Other amounts still use exact integer arithmetic.
3. **BSC check** replays a read-only contract rehearsal of the original 100 USDC case. Compare the valid review and the zero-hash rejection. Changing the invoice does not generate a new network call.
4. **Report** binds the selected amount and quote to a review. Export the JSON and compare the recorded fingerprints. A one-unit change in the eighteenth decimal changes both fingerprints. Only the original normalized value matches the saved rehearsal.

## Verify without a wallet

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

The standalone app extends earlier Blockwave Labs [Shielded Invoice](https://github.com/minikwave/bnb-shielded-invoice) research on request hashes and a route checker. It reuses the public testnet anchor and the quote collection and comparison logic. The ZIP 321 budget binding, merchant workflow, two-domain review format, repeated contract rehearsal and export are specific to this project. No launch, Hinkal or AnomaPay component is needed. This version uses the ZIP 321 format and native ZEC route. It does not claim a connected NoirWallet session. See [license](LICENSE).
