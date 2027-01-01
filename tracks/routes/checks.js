(() => {
  'use strict'
  const usdc='0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d'
  const usdt='0x55d398326f99059ff775485246999027b3197955'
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
  function catalogCheck(d,proof){
    const base='https://api.hinkal.io/supported-tokens'
    ensure(Array.isArray(proof) && proof.length===2,'Need both Hinkal catalogs')
    for(const [i,c] of [d.filtered,d.all].entries()){
      const p=proof[i]
      ensure(c.http===200 && p.http===200 && p.url===base+(i===0?'?chainId=56':'') &&
        c.chains.includes('56') && (i===0?c.chains.length===1:c.chains.length>1) &&
        c.rows56===p.rows56 && c.rows56>0 && /^[a-f0-9]{64}$/.test(c.bodySHA256) && c.bodySHA256===p.bodySHA256,'Catalog sources disagree')
      ensure(c.exactAddress===true && c.usdtRows.length===1 && c.usdtRows[0].address===usdt &&
        c.usdtRows[0].decimals===18 && p.clean.erc20TokenAddress.toLowerCase()===usdt &&
        p.clean.symbol==='USDT' && p.clean.decimals===18,'BNB USDT contract mismatch')
    }
    ensure(d.filtered.rows56===d.all.rows56,'Chain 56 counts differ')
    return {rows:d.all.rows56,contract:usdt,listed:true,authorized:false,executed:false}
  }
  globalThis.routeChecks={atomic,display,validate,compare,catalogCheck}
})()
