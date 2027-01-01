// A consistency check for this one archived order. Never authorizes a payment.
export const files = ['relay.json','zcash/receipt.json','near/receipt.json','bsc/receipt.json']
export function check([s,z,n,b]) {
  function need(ok,reason){if(!ok) throw new Error(reason)}
  const {quote:q,quoteRequest:r,signature}=s.quoteResponse,d=s.swapDetails
  const {faucet:f,deposit:t}=z, token='0x38d81431b9f76d9699af7517040d5221d9dea252'
  const recipient='0x3d71614830cf37facf4f2fb9893380937e5c12e7'
  need(s.status==='SUCCESS' && s.correlationId===s.quoteResponse.correlationId && r.dry===false
    &&r.swapType==='EXACT_INPUT'&&signature.startsWith('ed25519:'),'No completed order')
  need(r.originAsset==='nep141:zec.tp-omft.testnet'&&r.destinationAsset==='nep141:bsc-'+token+'.tp-omft.testnet'
    &&r.depositType==='ORIGIN_CHAIN' && r.recipientType==='DESTINATION_CHAIN','Route mismatch')
  need(f.tx==='062c117f34c94b350a5308156e947c66a54b6ebd4f51ad597c4b2af651f17f7d'&&t.prevTx===f.tx
    && t.prevVout===0&&f.vout===0&&t.vout===0&&f.blockHeight===4810817&&t.blockHeight===4810839,'Funding outpoint mismatch')
  need(t.tx==='e32013e741a7bd39cbfb6fec1e479663d0a34b3b3d20e3748fd779463b5313d4'
    && d.originChainTxHashes.length===1 && d.originChainTxHashes[0].hash===t.tx
    &&f.address===t.changeAddress&&r.refundTo===f.address&&t.address===q.depositAddress
    &&q.depositAddress==='tmNdTgqbUdfvsM4obaKQKy5XQLEedUc6vw7','Deposit mismatch')
  need(f.amountZat==='12500000' && t.feeZat==='10000' && t.changeZat==='12090000'
    && [t.amountZat,d.amountIn,d.depositedAmount,q.amountIn,r.amount].every(x=>x==='400000')
    && BigInt(f.amountZat)===BigInt(t.amountZat)+BigInt(t.changeZat)+BigInt(t.feeZat),'Zcash amount mismatch')
  need(Date.parse(s.quoteResponse.timestamp)<=Date.parse(t.blockTime) && Date.parse(t.blockTime)<=Date.parse(r.deadline)
    && r.deadline===q.deadline,'Deposit outside quote window')
  need(n.network==='NEAR testnet' && n.tx==='3T1Jk8miFkNDpANy8a8k62dFnuUbRfC8wCyGEd5fgF3s'
    && d.nearTxHashes.includes(n.tx)&&n.method==='execute_intents'&&n.status==='SuccessValue'
    &&n.finality==='FINAL'&&n.account===s.tidepool.intentsAccount&&d.intentHashes.includes(n.intent),'NEAR execution mismatch')
  need(n.tokenDiff[r.originAsset]==='-'+t.amountZat && n.tokenDiff[r.destinationAsset]===n.withdrawalRaw
    && n.withdrawalRaw===d.amountOut && d.withdrawFee==='0','NEAR amounts disagree')
  need(b.chainId===97 && b.token===token && b.decimals===6,'Wrong network or token')
  const hashes=d.destinationChainTxHashes.map(x=>x.hash).filter(x=>/^0x[a-f0-9]{64}$/.test(x))
  need(hashes.length===1&&hashes[0]===b.tx&&b.tx==='0xa9625e14e43a2fa189a8389e199d55a117f268156dd7e31f614e00fb06f3ec87'
    &&b.block==='151887322'&&b.logIndex==='3','Payout transaction mismatch')
  need([r.recipient,n.recipient,b.recipient].every(x=>x.toLowerCase()===recipient),'Recipient mismatch')
  need(q.amountOut==='4076912'&&q.minAmountOut==='4036142'&&b.minimumRaw===q.minAmountOut
    &&BigInt(b.amountRaw)>=BigInt(q.minAmountOut),'Quote floor mismatch')
  need(b.amountRaw===n.withdrawalRaw&&b.amountRaw==='4075319','Withdrawal and credit differ')
  need(b.beforeRaw==='0'&&b.afterRaw===b.amountRaw&&b.nodes.length===2&&
    new Set(b.nodes.map(a=>new URL(a.url).hostname)).size===2&&b.nodes.every(a=>BigInt(a.finalizedHeight)>=BigInt(b.block))
    && b.nodes.some(a=>a.state.kind==='historical-delta'&&a.state.height===b.block&&
      a.state.beforeRaw===b.beforeRaw&&a.state.afterRaw===b.afterRaw),'Balance evidence incomplete')
  return {credit:b.amountRaw, aboveMinimum:String(BigInt(b.amountRaw)-BigInt(q.minAmountOut))}
}
