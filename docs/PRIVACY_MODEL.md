# What the demonstration discloses

| Observer | Visible | Limit |
| --- | --- | --- |
| Merchant, payer, anyone with the full invoice link | Amount, recipient, description and terms | The URL fragment stays out of a normal HTTP request. It is encoded, readable by page scripts and shareable by copying the link |
| Receipt reader | Invoice ID, criteria hash, synthetic txid, timestamps, receipt and disclosure hashes | Reused identifiers, timing and guessable terms can link records. Only the separate disclosure includes a random salt |
| Chosen reviewer | Invoice ID, amount, recipient and salt if disclosed | The reviewer can share these again. This dry run checks the envelope in memory and discards it |
| Chain observer after a future broadcast | Two hashes, anchorer address, block metadata and time | The public sender may identify a participant. First publication is permissionless |
| Testnet RPC today | Network metadata, public contract code, two synthetic hashes and Portal queries | The RPC can associate requests with one source |
| Launch simulation viewer | Public commitments, then synthetic reveals and allocations | The recording includes the answers. Hiding fields in the browser illustrates stages only |

### Receipt interpretation

`criteriaHash` uses Keccak-256 over canonical JSON terms. `receiptHash` covers the receipt core, excluding the attached BNB record. The separate disclosure commitment includes a random 16-byte salt. The receipt validator rejects explicit private fields. The report contains synthetic data only.

A wallet mock returns an invented txid. A simulated successful lookup may display `VERIFIED` in the lookup step but the final `verified` flag remains false. Even a real explorer confirmation alone could not prove the amount or hidden recipient. The contract verifies neither the underlying payment nor who owns the invoice.

Do not use the demo with real addresses, invoices, launch bids or balances. It does not implement private delivery, production custody, bidder identity protection, private network routing or anonymous settlement.
