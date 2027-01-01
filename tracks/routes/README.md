# Receipt check · ZEC to BSC

Could a 0.1 ZEC estimate cover a USDC invoice on BNB Smart Chain? This offline tool compares a requested amount with the expected output and the lower bound of one public dry run. A second, independent check verifies whether Hinkal listed BNB USDT.

## Try it

Open [index.html](index.html) in a browser. The page reads only local files and blocks network connections. Change the invoice amount or use the three preset comparisons.

| Invoice in BSC USDC | Saved comparison |
|---|---|
| 101.350670805757545579 | Exactly at the quoted minimum |
| 101.350670805757545580 | One atomic unit above the minimum, still under the expected output |
| 102.374414955310652102 | One atomic unit above the expected output |

No comparison proves payment. Never fund either synthetic address. This exercise is separate from the earlier ZIP 321 request-hash tests and uses no personal wallet.

## Verify offline

Run from this directory with Node.js 22 or later. No installation is needed.

```sh
node --test test.mjs
```

The nine tests reconstruct the dummy request, validate destination metadata, check integer rounding and exercise the result boundaries. They also reject modified evidence and compare two Hinkal token catalogs. [Validation logic](checks.js) · [Tests](test.mjs)

## Recorded on 1 January 2027 UTC

**ZEC to BSC USDC.** The [1Click catalog](https://1click.chaindefuser.com/v0/tokens) reported 8 decimals for ZEC and 18 for BSC USDC. We requested one public [dry estimate](https://github.com/defuse-protocol/one-click-sdk-rs/blob/master/docs/QuoteRequest.md) for 10,000,000 zatoshi with a 100 bps tolerance. The request used a synthetic all-ones EVM recipient and a transparent Zcash refund test vector. Its Base58Check payload contains the mainnet P2PKH prefix and twenty zero bytes. No signing key was generated.

The HTTP 201 response echoed all request fields and contained no deposit address. The expected output was 102.374414955310652101 USDC. At 18 decimals, rounding down 99% of that output gives the recorded minimum. The request deadline was 11:26:24 UTC. This historical estimate carries no claim of availability, shielding, delivery or settlement. The initial request without a refund address had returned HTTP 400. The [saved capture](capture.js) covers the corrected request only.

**Destination check.** The verifier compared the [BSC USDC contract](https://bscscan.com/token/0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d) with its catalog identifier. Read-only calls at [block 142,742,578](https://bscscan.com/block/142742578) on chain 56 returned the ABI values for `USDC` and 18 decimals. The RPC block hash matched before and after the calls.

**Hinkal BNB USDT.** Both the [filtered](https://api.hinkal.io/supported-tokens?chainId=56) and [complete](https://api.hinkal.io/supported-tokens) catalogs returned HTTP 200 and 50 entries for chain 56. Both listed 18-decimal USDT at `0x55d398326f99059ff775485246999027b3197955`. The [API parameter examples](https://hinkal.io/docs/hinkal-api-api-reference-supported-tokens) omit 56, while the [network list](https://hinkal.io/docs/ecosystem-supported-chains) includes BNB. These observations establish catalog support only.

The first parser looked for `address`. The API uses `erc20TokenAddress`. One repeat of each public GET produced the same corresponding response-body SHA-256. The normalized fields in [capture.js](capture.js) use the corrected mapping from [the second observations](catalog.js). Only relevant fields and body digests were retained. Digests do not authenticate a local file.

USDT is independent of the USDC estimate. Hinkal [requires wallet authorization](https://hinkal.io/docs/hinkal-api-getting-started) for execution. This tool has no signer, session, JWT, approval, deposit, swap or payout function. The private transaction flow on BNB mainnet remains unverified.

## Capture script

[observe.mjs](observe.mjs) documents the exact public calls. The script does nothing without its explicit capture flag and refuses to run a capture when the saved file is present. The only quote path fixes `dry: true`, two dummy addresses and a fixed amount. The test suite and HTML never invoke it. Fresh quotes can differ from these historical values.
