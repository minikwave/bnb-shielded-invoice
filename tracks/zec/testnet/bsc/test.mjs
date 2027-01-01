import test from 'node:test'
import assert from 'node:assert/strict'
import {observe,agree,usdc,recipient,transfer} from './verify.mjs'
const word=n=>'0x'+BigInt(n).toString(16).padStart(64,'0')
const tx=word(10),prev=word(20),cur=word(21)
const to=word(recipient),min='4028779'
function fixture(){
  const meta={transactionHash:tx,transactionIndex:'0x0',blockNumber:'0x11',blockHash:cur}
  return {chain:'0x61',last:{number:'0x12',hash:word(22)},block:{number:'0x11',hash:cur,parentHash:prev,transactions:[tx]},
    prior:{number:'0x10',hash:prev},receipt:{...meta,status:'0x1',logs:[{...meta,address:usdc,
      topics:[transfer,word(77),to],data:word(4069474),logIndex:'0x1',removed:false}]},
    decimals:word(6),before:word(13),after:word(4069487)}
}
function reader(d){
  return async (method,[a,b])=>{
    if(method==='eth_chainId')return d.chain
    if(method==='eth_getBlockByNumber')return {finalized:d.last,'0x10':d.prior,'0x11':d.block}[a]
    if(method==='eth_getTransactionReceipt'){assert.equal(a,tx);return d.receipt}
    assert.equal(method,'eth_call')
    assert.equal(a.to,usdc)
    if(a.data==='0x313ce567'){assert.equal(b,d.head?'0x12':'0x11');return d.decimals}
    assert.equal(a.data,'0x70a08231'+to.slice(2))
    return {'0x10':d.before,'0x11':d.after,'0x12':d.head}[b]
  }
}
const check=d=>observe(reader(d),tx,min)
test('two finalized nodes and six decimal units',async()=>{
  const a=await check(fixture()),b=await check({...fixture(),last:{number:'0x13',hash:word(23)}})
  assert.equal(agree([a,b]).testUsdc,'4.069474')
})
for(const [label,change] of Object.entries({
  network:d=>d.chain='0x38',unfinalized:d=>d.last.number='0x10',missing:d=>d.receipt=null,
  reverted:d=>d.receipt.status='0x0',hash:d=>d.receipt.transactionHash=word(11),canonical:d=>d.block.hash=word(9),
  parent:d=>d.block.parentHash=word(1),membership:d=>d.block.transactions=[],recipient:(d,e)=>e.topics[2]=word(5),
  sender:(d,e)=>e.topics[1]=to,token:(d,e)=>e.address=recipient,signature:(d,e)=>e.topics[0]=word(9),
  removed:(d,e)=>e.removed=true,duplicate:(d,e)=>d.receipt.logs.push(e),precision:d=>d.decimals=word(18),
  logBlock:(d,e)=>e.blockHash=word(2),logTx:(d,e)=>e.transactionHash=word(2),wrongDelta:d=>d.after=word(4069486),
  below:(d,e)=>{e.data=word(4028778);d.after=word(4028791)},malformed:(d,e)=>e.data='0x00'
}))test('reject '+label,async()=>{const d=fixture();change(d,d.receipt.logs[0]);await assert.rejects(check(d))})
test('reject differing provider results',async()=>{
  const a=await check(fixture()),b=structuredClone(a)
  b.observation.blockHash=word(8)
  assert.throws(()=>agree([a,b]))
})
test('pruned BNB node explicitly discloses its current-state-only check',async()=>{
  const a=await observe(reader({...fixture(),head:word(4069500)}),tx,min,true)
  const r=agree([a,await check(fixture())])
  assert.equal(r.historicalBalanceProviders,1)
  assert.equal(r.nodes[0].state.beforeRaw,null)
  assert.equal(r.beforeRaw,'13')
  assert.equal(r.afterRaw,'4069487')
  assert.throws(()=>agree([a,a]))
})
test('pruned head must retain at least the payout',async()=>{
  await assert.rejects(observe(reader({...fixture(),head:word(4069473)}),tx,min,true))
})
test('full historical providers must also agree on the absolute balances',async()=>{
  const a=await check(fixture()),b=await check({...fixture(),before:word(0),after:word(4069474)})
  assert.throws(()=>agree([a,b]))
})
test('reject bad inputs before any RPC call',async()=>{
  let count=0
  for(const [t,m] of [[tx,'0'],[tx,'3.5'],[word(0),min],['0x1234',min]])await assert.rejects(observe(async()=>{count++},t,m))
  assert.equal(count,0)
})
