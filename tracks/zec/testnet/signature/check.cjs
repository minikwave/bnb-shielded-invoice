const {verifyQuoteSignature}=require('@defuse-protocol/one-click-sdk-typescript')
const assert=require('node:assert/strict')
const q=require('../relay.json').quoteResponse
// Tidepool's published testnet maker key. Public verification only.
const key='ed25519:U1Mu4u1nHnHmgABpCkfDGXt2FZj8k29UGqhkMAu4iWY'
assert.equal(verifyQuoteSignature(q,key),true)
const bad=structuredClone(q)
bad.quote.depositAddress=q.quoteRequest.refundTo
assert.equal(verifyQuoteSignature(bad,key),false)
console.log('PASS: captured quote signature valid, edited deposit address rejected')
