# Zcash testnet receipt

Run `node --test test.mjs` with Node 24 to check two saved ZecBlock responses and the rejection cases. Run `node verify.mjs` to query the same two public transaction IDs on the [ZecBlock testnet API](https://api.testnet.zecblock.com/v1/transactions/e32013e741a7bd39cbfb6fec1e479663d0a34b3b3d20e3748fd779463b5313d4). The command prints a receipt using a new check time and makes no transfers.

The [funding transaction](https://api.testnet.zecblock.com/v1/transactions/062c117f34c94b350a5308156e947c66a54b6ebd4f51ad597c4b2af651f17f7d) delivered 12,500,000 zatoshi to a transparent test address. Its output 0 funded the deposit's only input. The deposit paid the relay 400,000 zatoshi, returned 12,090,000 zatoshi in change and paid a 10,000 zatoshi network fee. The deposit used transparent addresses. Its change is recorded at transaction time and may subsequently be spent.

The two raw files contain only the public API data objects. The check binds both block hashes, amounts, addresses and the funding outpoint to this example. It relies on one explorer and does not verify consensus, certify the identity of the faucet, or establish receipt on BSC. No wallet or credentials are needed.
