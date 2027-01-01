globalThis.capture = {
  "at": "2027-01-01T11:21:23.970Z",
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
  "filtered": {
    "http": 200,
    "chains": [
      "56"
    ],
    "rows56": 50,
    "usdtRows": [
      {
        "address": "0x55d398326f99059ff775485246999027b3197955",
        "decimals": 18
      }
    ],
    "exactAddress": true,
    "bodySHA256": "4a93608ba4d8d70df4f7e8848fc807c5d923d165b184bfc3b41241b556a60f60",
    "error": null
  },
  "all": {
    "http": 200,
    "chains": [
      "1",
      "10",
      "56",
      "137",
      "501",
      "4217",
      "4663",
      "5042",
      "8453",
      "42161",
      "5042002",
      "11155111",
      "728126428"
    ],
    "rows56": 50,
    "usdtRows": [
      {
        "address": "0x55d398326f99059ff775485246999027b3197955",
        "decimals": 18
      }
    ],
    "exactAddress": true,
    "bodySHA256": "206d8d41adf8da6c56a351f846a7abcd26054622d82e2e7d55e96e1b6885bae5",
    "error": null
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
      "deadline": "2027-01-01T11:26:24.123Z"
    },
    "routePresent": false,
    "echoMismatch": [],
    "quote": {
      "amountIn": "10000000",
      "amountOut": "102374414955310652101",
      "minAmountOut": "101350670805757545579"
    }
  },
  "chain": {
    "url": "https://bsc-dataseed.binance.org",
    "chainId": 56,
    "block": 142742578,
    "hash": "0xcb915884e30b96535e809713b94974c31f6a250660b977b60897d010d62aca8f",
    "contract": "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d",
    "symbol": "0x000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000045553444300000000000000000000000000000000000000000000000000000000",
    "decimals": "0x0000000000000000000000000000000000000000000000000000000000000012"
  },
  "completed": "2027-01-01T11:21:25.530Z"
}
