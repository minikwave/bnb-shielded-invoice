import {createHash} from 'node:crypto'
import {writeFile,access} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const endpoint='https://1click.chaindefuser.com/v0/'
const hEndpoint='https://api.hinkal.io/supported-tokens'
const usdc='0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d'
const usdt='0x55d398326f99059ff775485246999027b3197955'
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
  return {dry:true,swapType:'EXACT_INPUT',originAsset:zec,destinationAsset:bsc,amount:'10000000',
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
async function hinkal(filtered){
  const r=await fetch(hEndpoint+(filtered?'?chainId=56':''),options())
  const txt=await r.text()
  let obj
  try{obj=JSON.parse(txt)}catch{return {http:r.status,format:'non-JSON'}}
  const tokens=obj?.tokens
  const chains=Object.keys(tokens??{}).filter(k=>/^\d{1,12}$/.test(k))
  const entries=Array.isArray(tokens?.['56'])?tokens['56']:[]
  const usdtRows=entries.filter(x=>String(x.symbol).toUpperCase()==='USDT').map(x=>({
    address:/^0x[0-9a-f]{40}$/i.test(x.erc20TokenAddress)?x.erc20TokenAddress.toLowerCase():null,decimals:x.decimals??null}))
  return {http:r.status,chains,rows56:entries.length,usdtRows,
    exactAddress:usdtRows.some(t=>t.address===usdt),bodySHA256:sha(txt).toString('hex'),
    error:r.ok?null:String(obj.error??obj.message??'request rejected').replace(/[^a-z0-9 ,.:_-]/gi,'').slice(0,160)}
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
async function main(){
  const file=new URL('capture.js',import.meta.url)
  const missing=await access(file).then(()=>false,e=>e.code==='ENOENT')
  assert(missing,'Capture already present. Use node --test test.mjs for offline verification.')
  const at=new Date().toISOString()
  const calls={catalog:catalog(),filtered:hinkal(true),all:hinkal(false),quote:dryRun(),
    chain:metadata('https://bsc-dataseed.binance.org').catch(()=>metadata('https://bsc-dataseed.bnbchain.org'))}
  const result={at}
  for(const [i,r] of (await Promise.allSettled(Object.values(calls))).entries()){
    result[Object.keys(calls)[i]]=r.status==='fulfilled'?r.value:{status:'Unavailable'}
  }
  result.completed=new Date().toISOString()
  await writeFile(file,'globalThis.capture = '+JSON.stringify(result,null,2).replaceAll('<','\\u003c')+'\n',{flag:'wx'})
  console.log(JSON.stringify(result,null,2))
}
if(fileURLToPath(import.meta.url)===process.argv[1] && process.argv[2]==='--capture-once')await main()
