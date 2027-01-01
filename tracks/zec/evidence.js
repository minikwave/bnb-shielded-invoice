globalThis.evidence = {
  "at": "2027-01-01T12:19:30.120Z",
  "uri": "zcash:ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez?amount=0.10000000&message=TEST%20ONLY%20DO%20NOT%20PAY",
  "catalog": {
    "http": 200,
    "assets": [
      {
        "assetId": "nep141:zec.omft.near",
        "decimals": 8,
        "symbol": "ZEC",
        "blockchain": "zec"
      },
      {
        "assetId": "nep141:bnb-0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d.omdep.near",
        "decimals": 18,
        "symbol": "USDC",
        "blockchain": "bsc"
      }
    ]
  },
  "chain": {
    "url": "https://bsc-dataseed.binance.org",
    "chainId": 56,
    "block": 142750323,
    "hash": "0x4e0dc65e45acb07ffacd264ad1f9306e2e866d53144c6596f2a67016fe9bcae8",
    "contract": "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d",
    "symbol": "0x000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000045553444300000000000000000000000000000000000000000000000000000000",
    "decimals": "0x0000000000000000000000000000000000000000000000000000000000000012"
  },
  "quote": {
    "http": 201,
    "request": {
      "dry": true,
      "swapType": "EXACT_INPUT",
      "originAsset": "nep141:zec.omft.near",
      "destinationAsset": "nep141:bnb-0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d.omdep.near",
      "amount": "10000000",
      "slippageTolerance": 100,
      "depositType": "ORIGIN_CHAIN",
      "recipientType": "DESTINATION_CHAIN",
      "recipient": "0x1111111111111111111111111111111111111111",
      "refundType": "ORIGIN_CHAIN",
      "refundTo": "t1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs",
      "deadline": "2027-01-01T12:24:30.320Z"
    },
    "routePresent": false,
    "echoMismatch": [],
    "quote": {
      "amountIn": "10000000",
      "amountOut": "102294680303408209334",
      "minAmountOut": "101271733500374127240"
    }
  },
  "completed": "2027-01-01T12:19:32.058Z",
  "rehearsal": {
    "url": "https://bsc-testnet-dataseed.bnbchain.org",
    "chain": 97,
    "block": 151875346,
    "blockHash": "0xf659323e2ff6d8242f2d5cd68faf132aaf01110bdfbc7c519973679cc031e03a",
    "contract": "0x201b71b83e49efd540f20ad5eb8ba277b1766afa",
    "runtime": "765494f3c1eeea5181f638b3ffd0f9ae0f59f9fd4c887606317570992600f1de",
    "invoice": "258814eb5bf1e881cda6e64522745403c0ba9e44095a0d6c74a5c2ba2e166c71",
    "review": "b43f419c777ffb9a8d66d0792342f8ee6553711b7939688a05cbf619edb1a3f4",
    "calldata": "0xa21f3c6ab43f419c777ffb9a8d66d0792342f8ee6553711b7939688a05cbf619edb1a3f4258814eb5bf1e881cda6e64522745403c0ba9e44095a0d6c74a5c2ba2e166c71",
    "before": "0x0000000000000000000000000000000000000000000000000000000000000000",
    "result": "0x",
    "revert": "0xf1ae58d5",
    "after": "0x0000000000000000000000000000000000000000000000000000000000000000"
  }
}
