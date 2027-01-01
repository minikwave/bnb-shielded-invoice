(() => {
  'use strict'
  const usdc='0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d'
  const origin='nep141:zec.omft.near',dest='nep141:bnb-'+usdc+'.omdep.near'
  const unit=10n**18n
  const ensure=(condition,problem)=>{if(!condition)throw Error(problem)}
  function atomic(x){
    ensure(typeof x==='string' && /^(0|[1-9]\d{0,17})(\.\d{1,18})?$/.test(x),'Use up to 18 decimal places.')
    const [whole,fraction='']=x.split('.')
    const n=BigInt(whole)*unit+BigInt(fraction.padEnd(18,'0'))
    ensure(n>0n,'Enter an amount above zero.')
    return n
  }
  function display(n){
    return (String(n/unit)+'.'+String(n%unit).padStart(18,'0')).replace(/0+$/,'').replace(/\.$/,'')
  }
  function validate(d){
    const {catalog,quote,chain}=d
    ensure(catalog.http===200 && catalog.assets.length===2,'Missing token catalog')
    for(const [id,symbol,blockchain,decimals] of [[origin,'ZEC','zec',8],[dest,'USDC','bsc',18]]){
      ensure(catalog.assets.some(a=>a.assetId===id && a.symbol===symbol && a.blockchain===blockchain && a.decimals===decimals),'Unexpected token or precision')
    }
    ensure(chain.chainId===56 && chain.contract===usdc && Number.isSafeInteger(chain.block) && chain.block>0 &&
      /^0x[0-9a-f]{64}$/.test(chain.hash),'BSC contract or chain mismatch')
    const word=n=>n.toString(16).padStart(64,'0')
    ensure(chain.symbol==='0x'+word(32)+word(4)+'55534443'.padEnd(64,'0') && chain.decimals==='0x'+word(18),'USDC metadata mismatch')
    ensure(quote.http===201 && quote.routePresent===false && Array.isArray(quote.echoMismatch) &&
      quote.echoMismatch.length===0 && quote.quote,'No safe dry response')
    const r=quote.request, q=quote.quote
    ensure(r.dry===true && r.swapType==='EXACT_INPUT' && r.originAsset===origin && r.destinationAsset===dest &&
      r.amount==='10000000' && r.recipient==='0x'+'1'.repeat(40) && r.refundTo==='t1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs' &&
      r.refundType==='ORIGIN_CHAIN' && r.depositType==='ORIGIN_CHAIN' && r.recipientType==='DESTINATION_CHAIN' &&
      r.slippageTolerance===100,'Expected the synthetic public request only')
    ensure(Date.parse(d.at)<=Date.parse(d.completed) && Date.parse(r.deadline)>Date.parse(d.completed) &&
      Date.parse(r.deadline)-Date.parse(d.at)<310000,'Bad capture time or request deadline')
    ensure(q.amountIn===r.amount && [q.amountOut,q.minAmountOut].every(v=>typeof v==='string' && /^[1-9]\d{0,59}$/.test(v)),'Invalid quote units')
    const out=BigInt(q.amountOut),min=BigInt(q.minAmountOut)
    ensure(min===out*99n/100n,'Unexpected 100 bps floor')
    return {out,min,deadline:r.deadline}
  }
  function compare(d,value,now=Date.now()){
    const {out,min,deadline}=validate(d)
    const threshold=atomic(value)
    ensure(Number.isFinite(now),'Bad comparison clock')
    const status=threshold<=min?'COVERED':threshold<=out?'MARGIN':'SHORT'
    return {status,min,out,difference:min-threshold,expired:now>=Date.parse(deadline),executable:false,paid:false}
  }
  const vector='ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez'
  const contract='0x201b71b83e49efd540f20ad5eb8ba277b1766afa'
  const runtime='765494f3c1eeea5181f638b3ffd0f9ae0f59f9fd4c887606317570992600f1de'
  const zero='0'.repeat(64)
  const sample='zcash:'+vector+'?amount=0.10000000&message=TEST%20ONLY%20DO%20NOT%20PAY'
  function readZip(uri){
    // Trust only this single public test-network fixture. Never dispatch the URI.
    ensure(typeof uri==='string' && uri===sample,'Unrecognized ZIP 321 sample')
    const match=/\?amount=(\d+)\.(\d{8})&/.exec(uri)
    return BigInt(match[1])*100000000n+BigInt(match[2])
  }
  async function sha(s){
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
    return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('')
  }
  async function record(d,due='100'){
    const {min,out,deadline}=validate(d)
    ensure(readZip(d.uri).toString()===d.quote.request.amount,'Wrong budget')
    const invoice=await sha(['ZEC-COUNTER-1','TEST-REQUEST-ONLY',d.uri,atomic(due),56,usdc,d.quote.request.recipient].join('|'))
    const review=await sha(['NO-SETTLEMENT-1',invoice,origin,dest,d.chain.hash,out,min,deadline].join('|'))
    return {invoice,review}
  }
  function calls({invoice,review}){
    return {read:'0x9591a610'+review,stage:'0xa21f3c6a'+review+invoice,invalid:'0xa21f3c6a'+zero+invoice}
  }
  async function audit(d){
    const {invoice,review}=await record(d)
    const r=d.rehearsal
    ensure(r.chain===97 && r.contract===contract && r.runtime===runtime,'Unexpected anchor')
    ensure(Number.isSafeInteger(r.block) && r.block>151733592 && /^0x[0-9a-f]{64}$/.test(r.blockHash),'Unexpected anchor block')
    ensure(r.invoice===invoice && r.review===review && r.calldata===calls({invoice,review}).stage,'Wrong quote or invoice binding')
    ensure(r.before==='0x'+zero && r.after===r.before && r.result==='0x' && r.revert==='0xf1ae58d5','Testnet rehearsal failed')
    return {invoice,review}
  }
  async function makeReport(d,due){
    await audit(d)
    const evaluated=compare(d,due)
    const {invoice,review}=await record(d,due)
    return {product:'ZEC Counter',version:1,kind:'historical invoice review',invoice,review,
      coverage:evaluated.status,anchorSimulationMatches:d.rehearsal.review===review,
      transfer:false,anchored:false,paid:false,executable:false}
  }
  globalThis.desk={sample,contract,runtime,readZip,record,calls,compare,atomic,display,audit,makeReport}
})()
