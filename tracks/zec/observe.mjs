import {createHash} from 'node:crypto'
import './desk.js'
import assert from 'node:assert/strict'

const endpoint='https://1click.chaindefuser.com/v0/'
const usdc='0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d'
const zec='nep141:zec.omft.near', bsc='nep141:bnb-'+usdc+'.omdep.near'
const sha=data=>createHash('sha256').update(data).digest()
const options=()=>({redirect:'error',credentials:'omit',signal:AbortSignal.timeout(11000)})
const numbers=x=>/^\d{1,60}$/.test(x)?String(x):null
export function dummy(){
  // Mainnet transparent P2PKH version and twenty zero bytes. No key or wallet.
  const data=Buffer.concat([Buffer.from('1cb8','hex'),Buffer.alloc(20)])
  const framed=Buffer.concat([data,sha(sha(data)).subarray(0,4)])
  let n=BigInt('0x'+framed.toString('hex')), out=''
  const alphabet='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
  while(n){out=alphabet[Number(n%58n)]+out;n/=58n}
  return out
}
export function request(deadline){
  return {dry:true,swapType:'EXACT_INPUT',originAsset:zec,destinationAsset:bsc,amount:globalThis.desk.readZip(globalThis.desk.sample).toString(),
    slippageTolerance:100,depositType:'ORIGIN_CHAIN',recipientType:'DESTINATION_CHAIN',
    recipient:'0x'+'1'.repeat(40),refundType:'ORIGIN_CHAIN',refundTo:dummy(),deadline}
}
async function catalog(){
  const r=await fetch(endpoint+'tokens',options())
  const records=await r.json()
  const assets=records.filter(t=>t.assetId===zec||t.assetId===bsc).map(({assetId,decimals,symbol,blockchain})=>({assetId,decimals,symbol,blockchain}))
  return {http:r.status,assets}
}
async function dryRun(){
  const req=request(new Date(Date.now()+5*60_000).toISOString())
  assert.equal(req.dry,true)
  const r=await fetch(endpoint+'quote',{...options(),method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(req)})
  const data=await r.json()
  const q=data.quote??{}, echo=data.quoteRequest??{}
  const routePresent=!!(q.depositAddress||q.depositMemo||q.chainDepositAddresses||data.depositAddress)
  const result={http:r.status,request:req,routePresent,echoMismatch:Object.keys(req).filter(k=>req[k]!==echo[k])}
  if(r.ok&&!routePresent)result.quote={amountIn:numbers(q.amountIn),amountOut:numbers(q.amountOut),minAmountOut:numbers(q.minAmountOut)}
  if(!r.ok)result.status=String(data.code??data.statusCode??r.status).replace(/[^A-Z0-9_-]/gi,'').slice(0,40)
  return result
}
async function metadata(url){
  async function rpc(method,params=[]){
    const r=await fetch(url,{...options(),method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
    const data=await r.json()
    assert(r.ok && data.id===1 && data.result!=null)
    return data.result
  }
  const chainId=Number(await rpc('eth_chainId'))
  assert.equal(chainId,56)
  const h=await rpc('eth_getBlockByNumber',['finalized',false])
  const [symbol,decimals]=await Promise.all(['0x95d89b41','0x313ce567'].map(data=>rpc('eth_call',[{to:usdc,data},h.number])))
  assert.equal((await rpc('eth_getBlockByNumber',[h.number,false])).hash,h.hash)
  assert(/^0x[0-9a-f]{192}$/.test(symbol)&&/^0x[0-9a-f]{64}$/.test(decimals))
  return {url,chainId,block:Number(h.number),hash:h.hash,contract:usdc,symbol,decimals}
}
async function rehearse(d,url='https://bsc-testnet-dataseed.bnbchain.org'){
  const {contract,record,calls}=globalThis.desk
  const {invoice,review}=await record(d)
  const data=calls({invoice,review})
  async function rpc(method,params=[],expectError=false){
    const r=await fetch(url,{...options(),method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
    const obj=await r.json()
    assert(r.ok&&obj.id===1)
    if(expectError){assert(obj.error?.data,'expected revert data');return obj.error.data}
    assert(obj.result!=null, 'RPC failed for '+method)
    return obj.result
  }
  const chain=Number(await rpc('eth_chainId'))
  assert.equal(chain,97)
  const h=await rpc('eth_getBlockByNumber',['finalized',false])
  const code=await rpc('eth_getCode',[contract,h.number])
  const runtime=sha(Buffer.from(code.slice(2),'hex')).toString('hex')
  assert.equal(runtime,globalThis.desk.runtime)
  const call=(data,invalid=false)=>rpc('eth_call',[{to:contract,data},h.number],invalid)
  const before=await call(data.read)
  const result=await call(data.stage)
  const revert=await call(data.invalid,true)
  const after=await call(data.read)
  assert.equal(h.hash,(await rpc('eth_getBlockByNumber',[h.number,false])).hash)
  return {url,chain,block:Number(h.number),blockHash:h.hash,contract,runtime,invoice,review,calldata:data.stage,before,result,revert,after}
}
async function main(){
  const at=new Date().toISOString()
  const [tokens,chain,quote]=await Promise.all([catalog(),metadata('https://bsc-dataseed.binance.org'),dryRun()])
  const d={at,uri:globalThis.desk.sample,catalog:tokens,chain,quote}
  d.completed=new Date().toISOString()
  d.rehearsal=await rehearse(d)
  d.completed=new Date().toISOString()
  await globalThis.desk.audit(d)
  console.log('globalThis.evidence = '+JSON.stringify(d,null,2).replaceAll('<','\\u003c'))
}
if(process.argv.length===3 && process.argv[2]==='--read-only') await main()
if(process.argv.length===3 && process.argv[2]==='--recheck'){
  await import('./evidence.js')
  const d=globalThis.evidence
  await globalThis.desk.audit(d)
  const [chain,rehearsal]=await Promise.all([
    metadata('https://bsc-dataseed.bnbchain.org'),
    rehearse(d,'https://bsc-testnet.bnbchain.org')
  ])
  for(const key of ['chainId','contract','symbol','decimals'])assert.equal(chain[key],d.chain[key])
  for(const key of ['chain','contract','runtime','calldata','before','after','result','revert'])assert.equal(rehearsal[key],d.rehearsal[key])
  console.log(JSON.stringify({observed:new Date().toISOString(),sameStoredReview:true,freshQuote:false,chain,rehearsal},null,2))
}
