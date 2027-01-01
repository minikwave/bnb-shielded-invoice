# Relay Review

**A payroll rehearsal for private USDT transfers on BNB Chain.** A finance operator can check a budget and a reply identifier, then export a decision without putting names, salaries or wallet addresses in a review ticket.

[Interactive app](https://minikwave.github.io/bnb-shielded-invoice/tracks/hinkal/) · [Captioned walkthrough](https://minikwave.github.io/bnb-shielded-invoice/tracks/hinkal/video/) · [Observations](./evidence.json) · [Pitch](./PITCH.md)

**Scope as of 1 January 2027.** Three public Hinkal API reads and two BNB Chain RPC observations are real. The payroll, fee reserve and response checks use local samples. No session, fee quote, signature, private transfer, payment or new deployment was created. The [Hinkal track](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) requires an end-to-end private flow on BNB Chain mainnet. This prototype does not satisfy that condition.

## Run from this directory

Use Node.js 22 or 24 and Python 3. No packages, wallet or environment variables are required.

```sh
node --test test.mjs
python -m http.server 8180 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8180/). Serve JavaScript modules as JavaScript and keep `evidence.json` beside the page. The app only fetches that same-origin record. It never makes a wallet request. Use fictional amounts for the entire walkthrough.

1. Start with 420 USDT in net pay, 425 available and a local reserve of 1.50. The resulting margin is 3.50 USDT.
2. Open **Mainnet evidence**. Inspect a historical protocol call. It is unrelated to the fictional payroll.
3. Choose **Low budget**. A 421 USDT limit leaves a 0.50 shortfall. This suppresses the transfer preview.
4. Choose **Wrong reply**. After the low-budget preset, this restores the 425 example and rejects an unrelated mock response even though it carries a success flag.
5. Choose **Matching reply**. Only the simulated request identifier matches. The funds remain unpaid.
6. Open **Preview private report** and download the JSON locally. Change any amount and repeat. The result returns to an untested state until another reply is simulated.

## Recheck live public records

```sh
node observe.mjs --check
```

The command uses three [Hinkal information endpoints](https://hinkal.io/docs/hinkal-api-description-overview) and read-only Ethereum JSON-RPC calls. It requires network access and leaves the saved evidence unchanged. A fresh run can report a later finalized height or fail if a directory, node or network has changed. The offline assertions inspect consistency of a saved record. They cannot establish authenticity in isolation. Run this live check for independent corroboration.

To inspect a different **already public** direct call to the same contract, supply its lowercase 32-byte transaction hash after `--check`. Both RPC providers will receive the hash and the requester's network information. Direct calls with no core logs, indirect calls and receipts outside the providers' available history are outside the supported scope. An unsuccessful check cannot prove nonpayment.

| Read | What was compared on 2027-01-01 |
|---|---|
| [Chain directory](https://api.hinkal.io/supported-chains) | BNB Chain, ID 56 |
| [Contract directory](https://api.hinkal.io/contract-addresses) | [Core](https://bscscan.com/address/0x7cb60446d7635C68EDf1c568cac74A1f98c1Cfa4) and [helper](https://bscscan.com/address/0x22EC8949E47795E01A8e42D60f7681075071fD95) |
| [Token directory](https://api.hinkal.io/supported-tokens?chainId=56) | [USDT](https://bscscan.com/address/0x55d398326f99059ff775485246999027b3197955) symbol, address, chain and 18 decimals |
| BNB Chain dataseed and PublicNode | Both returned the same bytecode for those three addresses at block 142750425. Both read the listed token's symbol and decimals. |
| [Third-party reference](https://bscscan.com/tx/0x61e6c25a78b6dc80cd82e14cc18586feb175bb3d3c5e1816df420f23a2c08fb1) | Successful direct call to the core at block 142744541. Both nodes agreed on block hash, transaction position and two core logs. |

Bytecode agreement checks deployment presence and provider consistency. It does not verify source code or contract safety. The example belongs to an unrelated third party. It demonstrates network activity only. No inference about its participants, token, amount, transfer type or purpose is made. The saved record excludes log payloads and sender data. A public transaction hash still links to an explorer.

## Integration and boundaries

- `observe.mjs` is a read-only CLI. It checks the Hinkal API success flags, token identity and deployed addresses, then uses a fixed set of read calls against two providers. It can write a new evidence file with `--record` in an empty copy that has no saved evidence. It refuses to overwrite an existing file.
- `review.mjs` converts decimal strings to USDT base units with integers. Its unsendable preview follows the [Hinkal transfer fields](https://hinkal.io/docs/hinkal-api-api-reference-transfer) for a shielded-to-shielded payout on chain 56. A dummy recipient and dummy nonce keep this local. The fee reserve is an internal budget input. It does not populate a live fee quote.
- `desk.mjs` replays the observations and lets the reviewer simulate a nonce match or mismatch. The API's real transaction hash and authentication are deliberately absent. No on-chain confirmation follows a mock match.
- `disclose` exports a small allowlist of fields. It omits all amounts, account information, identifying references and hashes. The report reveals network, asset and decision. It is unsigned, unencrypted and unsuitable as a payment receipt. Anyone viewing the input screen can see the samples.
- A production integration would require authorized [Hinkal sessions](https://hinkal.io/docs/hinkal-api-description-authentication), validated private recipient information, a real balance and fee check, an approved signed operation and independent reconciliation with the recipient. Those operations are outside this app.

## Provenance

This standalone directory expands the earlier Shielded Invoice token-directory experiment. It reuses the chosen BNB Chain USDT address and Hinkal directory research. The payroll checks, paired RPC readback, sample response controls, report and interface are independent of the parent application. No parent service or contract is required.
