# What the demonstration discloses

### Four.meme launch review

The browser hides amounts at the start solely to illustrate a workflow. Anyone can inspect all six synthetic bids in the bundled data. Node recorded the commitment checks. The browser recalculates shares and verifies supply and cap limits.

In a proposed launch, the bidder would keep the bid and fresh salt private until the reveal window. A public commitment can still expose a wallet address and timing. Revealing makes the amount public. Reusing a wallet can link multiple launches, and multiple wallets can defeat a per-wallet cap. The [OpenFour fixture](FOURMEME_SIM.md) tests a proposed launch binding only.

### Guest auction and draw receipts

The hosted review uses saved records. Opening an explorer link exposes the transaction sender, time and contract interactions to the reader. A one-time guest address still leaves a public history.

For [OpenBell](OPENBELL.md), the batch purchase and the claim flag are public. Only the original guest session decrypted the individual receipt. The archive reports the yes/no result of that local check and omits decrypted quantities. A reviewer cannot infer the guest’s share from the batch purchase or the refund flag.

For [STRAW5](STRAW-FUNDING.md), the entry transaction identifies the entry wallet and a public ticket key. The replay contains no ticket secret or payout address. The two third-party examples have independent outcomes.

### Separate invoice and network examples

| Observer | Visible | Limit |
| --- | --- | --- |
| Merchant, payer, anyone with the full invoice link | Amount, recipient, description and terms | The URL fragment stays out of a normal HTTP request. It is encoded, readable by page scripts and shareable by copying the link |
| Receipt reader | Invoice ID, criteria hash, synthetic txid, timestamps, receipt and disclosure hashes | Reused identifiers, timing and guessable terms can link records. Only the separate disclosure includes a random salt |
| Chosen reviewer | Invoice ID, amount, recipient and salt if disclosed | The reviewer can share these again. This dry run checks the envelope in memory and discards it |
| Chain observer of the recorded BSC testnet anchor | Two hashes, anchorer address, block metadata and time | The public sender may identify a participant. First publication is permissionless |
| Testnet RPC today | Network metadata, public contract code, two synthetic hashes and Portal queries | The RPC can associate requests with one source |

### Receipt interpretation

`criteriaHash` uses Keccak-256 over canonical JSON terms. `receiptHash` covers the receipt core, excluding the attached BNB record. The separate disclosure commitment includes a random 16-byte salt. The receipt validator rejects explicit private fields. The report contains synthetic data only.

A wallet mock returns an invented txid. A simulated successful lookup may display `VERIFIED` in the lookup step but the final `verified` flag remains false. Even a real explorer confirmation alone could not prove the amount or hidden recipient. The contract verifies neither the underlying payment nor who owns the invoice.

Do not use the demo with real addresses, invoices, launch bids or balances. It does not implement private delivery, production custody, bidder identity protection, private network routing or anonymous settlement.
