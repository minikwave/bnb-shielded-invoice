import {writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import { AbiCoder } from 'ethers'

export const portal='0x000042108465206185a077edc3f3fd2b49060000'
export const launcher='0x5dc57579028b8ed1705083ec72a00b2698538e65'
export const factory='0x1ff77902becdca7cad62554ecaa62123fc8d97ad'
const word=x=>x.slice(2).padStart(64,'0')
export const reads={
  registration:[portal,'0x12522885'+word(launcher)],
  multiplier:[portal,'0xa42ee793'+word(factory)],
  version:[factory,'0xa7b32ef0'],
  description:[launcher,'0x7284e416'],
  count:[launcher,'0x89f3beb6'],
  stage:[launcher,'0xc040e6b8'],
  claims:[launcher,'0x8da4d3c9'],
  seatsTaken:[launcher,'0x6b81562d'],
  cohort:[launcher,'0xcd7b5d17'+word('0x0')+word('0xd')]
}
const nodes=['https://bsc-testnet.bnbchain.org','https://bsc-testnet-dataseed.bnbchain.org','https://bsc-testnet-rpc.publicnode.com']
const hex=n=>'0x'+n.toString(16)
async function query(url,method,params) {
  assert(nodes.includes(url))
  assert(['eth_chainId','eth_getBlockByNumber','eth_call'].includes(method))
  if(method==='eth_call')assert(Object.values(reads).some(([to,data])=>JSON.stringify(params[0])===JSON.stringify({to,data})))
  const r=await fetch(url,{method:'POST',redirect:'error',headers:{'content-type':'application/json'},
    body:JSON.stringify({id:1,jsonrpc:'2.0',method,params}),signal:AbortSignal.timeout(8000)})
  assert(r.ok,'HTTP '+r.status)
  const b=await r.json()
  assert(!b.error && b.id===1 && b.result!=null,method+' unavailable')
  return b.result
}
const call=(url,[to,data],at)=>query(url,'eth_call',[{to,data},hex(at)])
async function header(url,at) {
  assert.equal(await query(url,'eth_chainId',[]),'0x61')
  const h=await query(url,'eth_getBlockByNumber',[at,false])
  assert(/^0x[a-f0-9]{64}$/.test(h.hash))
  if(at!=='finalized')assert.equal(h.number,at)
  return {block:Number(h.number),hash:h.hash,time:new Date(Number(h.timestamp)*1000).toISOString()}
}
function asString(x){
  assert(/^0x([0-9a-f]{64}){2,64}$/.test(x))
  const buf=Buffer.from(x.slice(2),'hex'),n=Number('0x'+x.slice(66,130))
  assert.equal(BigInt(x.slice(0,66)),32n)
  assert.equal(buf.length,64+32*Math.ceil(n/32))
  assert(buf.subarray(64+n).every(byte=>byte===0))
  return buf.subarray(64,64+n).toString('utf8')
}
function uint(x){assert(/^0x[a-f0-9]{64}$/.test(x));const n=Number(x);assert(Number.isSafeInteger(n));return n}
export function decode(raw){
  assert.equal(raw.registration,'0x'+word(factory))
  assert.equal(asString(raw.version),'lf-v1')
  assert(/^0x[0-9a-f]{128}$/.test(raw.multiplier))
  const enabled=uint(raw.multiplier.slice(0,66)), bps=uint('0x'+raw.multiplier.slice(66))
  assert(enabled<=1 && bps<=10000)
  const {v,symbol,quoteToken,targetRaise,poolTokenRatio}=JSON.parse(asString(raw.description))
  assert.deepEqual([v,symbol,quoteToken,targetRaise,poolTokenRatio],[1,'STRAW5','0x190c989d5665a0e404b444b53cae9abcfb600157','3000000000000000000000','500000000000000000'])
  const stage=['Open','Drawing','Claiming','Ready','Launched','Called off'][uint(raw.stage)]
  const entrants=uint(raw.count),claims=uint(raw.claims),seatsTaken=uint(raw.seatsTaken)
  assert(stage && entrants>=13 && claims<=entrants && seatsTaken<=6 && seatsTaken<=claims)
  return {symbol,quoteToken,targetRaise,poolTokenRatio,enabled:!!enabled,bps,version:'lf-v1',entrants,stage,claims,seatsTaken}
}
export function summary(data){
  const [rows]=AbiCoder.defaultAbiCoder().decode(['tuple(bytes32[3] key, address wallet, bool settled)[]'],data)
  assert.equal(rows.length,13)
  const wallets=rows.map(x=>x.wallet.toLowerCase())
  assert.equal(new Set(wallets).size,13)
  assert(!wallets.includes('0x'+'0'.repeat(40)))
  return {size:rows.length,rosterSHA256:createHash('sha256').update(JSON.stringify(wallets)).digest('hex')}
}
async function observation(url,block){
  const before=await header(url,hex(block))
  const raw=Object.fromEntries(await Promise.all(Object.entries(reads).map(async([k,v])=>[k,await call(url,v,block)])))
  const state=decode(raw)
  const cohort=summary(raw.cohort)
  delete raw.cohort
  assert.deepEqual(before,await header(url,hex(block)))
  return {...before,state,cohort,raw}
}
async function replay(url){
  const block=151680463
  const h=await header(url,hex(block))
  assert.equal(h.hash,'0x4e69e4130ebc3902ff5ff5cc2af900a201065270c6ba33af88d6c29149213d72')
  const [before,after]=await Promise.all([block-1,block].map(async b=>uint(await call(url,reads.count,b))))
  assert.equal(before,12);assert.equal(after,13)
  return {url,...h,before,after}
}
async function main(){
  const ready=(await Promise.allSettled(nodes.map(async url=>({url,...await header(url,'finalized')})))).filter(x=>x.status==='fulfilled').map(x=>x.value)
  assert(ready.length>=2,'Need two finalized testnet nodes')
  const at=Math.min(...ready.map(n=>n.block))
  const snapshots=await Promise.allSettled(ready.map(n=>observation(n.url,at)))
  const usable=snapshots.flatMap((s,i)=>s.status==='fulfilled'?[{url:ready[i].url,s:s.value}]:(console.error(ready[i].url,s.reason),[]))
  assert(usable.length>=2,'Need two complete observations')
  const snapshot=usable[0].s
  for(const x of usable)assert.deepEqual(snapshot,x.s)
  const history=(await Promise.allSettled(nodes.map(replay))).flatMap(x=>x.status==='fulfilled'?[x.value]:[])
  const sha256=createHash('sha256').update(JSON.stringify(snapshot.raw)).digest('hex')
  const result={chainId:97,portal,launcher,factory,observedUTC:new Date().toISOString(),sources:usable.map(x=>x.url),...snapshot,sha256,history}
  console.log(JSON.stringify({...result,raw:undefined},null,2))
  if(process.argv.includes('--save')){
    await writeFile(new URL('launch.json',import.meta.url),JSON.stringify(result,null,2)+'\n',{flag:'wx'})
  }
}
if(fileURLToPath(import.meta.url)===process.argv[1])await main()
