import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {dummy,request} from './observe.mjs'
import './capture.js'
import './catalog.js'
import './checks.js'
const d=globalThis.capture,proof=globalThis.catalogProof
const {compare,validate,display,atomic,catalogCheck}=globalThis.routeChecks
test('Only the fixed all-zero-hash refund vector and dummy recipient are used',()=>{
  assert.equal(dummy(),'t1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs')
  assert.deepEqual(request(d.quote.request.deadline),d.quote.request)
  assert.equal(d.quote.routePresent,false)
  assert.equal(d.quote.request.dry,true)
})
test('Exact 8-to-18 decimal units and 1% floor',()=>{
  const {out,min}=validate(d)
  assert.equal(display(out),'102.374414955310652101')
  assert.equal(display(min),'101.350670805757545579')
  assert.equal(atomic(display(out)),out)
  assert.equal(atomic(display(min)),min)
  assert.equal(atomic('0.000000000000000001'),1n)
})
test('Invoice at, above and below each boundary',()=>{
  const {min,out}=validate(d)
  for(const [n,status] of [[min-1n,'COVERED'],[min,'COVERED'],[min+1n,'MARGIN'],[out,'MARGIN'],[out+1n,'SHORT']]){
    const x=compare(d,display(n))
    assert.equal(x.status,status)
    assert.equal(x.difference,min-n)
    assert.equal(x.paid,false)
    assert.equal(x.executable,false)
  }
})
test('No execution before, at or after the request deadline',()=>{
  const deadline=Date.parse(d.quote.request.deadline)
  for(const n of [-1,0,1]){
    const x=compare(d,'1',deadline+n)
    assert.equal(x.expired,n>=0)
    assert.equal(x.executable,false)
  }
})
test('Malformed, zero and imprecise invoice input is rejected',()=>{
  for(const x of ['','0','-1','1e3','0.0','1.0000000000000000009','1,00',' 5','1.','1.7.8',3])assert.throws(()=>atomic(x))
})
test('Wrong chain, token or corrupted response stops the estimate',()=>{
  for(const changes of [
    x=>x.chain.chainId=97,x=>x.chain.contract=proof[0].clean.erc20TokenAddress,
    x=>x.chain.decimals='0x12',x=>x.chain.symbol='0x00',x=>x.catalog.assets[0].decimals=9,
    x=>x.quote.routePresent=true,x=>x.quote.echoMismatch=['amount'],x=>x.quote.http=400,
    x=>x.quote.request.dry=false,x=>x.quote.request.recipient='invalid',x=>x.quote.request.refundTo='invalid',
    x=>x.quote.request.amount='10000001',x=>x.quote.request.deadline=d.at,
    x=>x.quote.quote.minAmountOut='1',x=>x.quote.quote.amountIn='1']){
      const other=structuredClone(d)
      changes(other)
      assert.throws(()=>validate(other))
  }
})
test('Two Hinkal catalogs agree on BNB USDT, execution disabled',()=>{
  const x=catalogCheck(d,proof)
  assert.equal(x.rows,50)
  assert.notEqual(x.contract,d.chain.contract)
  assert(x.listed&&!x.authorized&&!x.executed)
})
test('A symbol alone, wrong chain or catalog mismatch cannot confirm support',()=>{
  for(const mutate of [p=>p.clean.erc20TokenAddress=d.chain.contract,p=>p.clean.decimals=6,
    p=>p.url='invalid',p=>p.bodySHA256='invalid',p=>p.http=400,p=>p.rows56=0]){
    const other=structuredClone(proof)
    mutate(other[0])
    assert.throws(()=>catalogCheck(d,other))
  }
  assert.throws(()=>catalogCheck({...d,filtered:{...d.filtered,chains:['1']}},proof))
})
test('Local controls distinguish exact minimum and one atomic unit over',async()=>{
  const html=await readFile(new URL('index.html',import.meta.url),'utf8')
  const els=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,{}]))
  const get=id=>els.get(id)
  get('amount').value='101'
  globalThis.document={getElementById:get}
  try{
    await import('./view.js')
    get('exact').onclick()
    assert.match(get('verdict').textContent,/Margin of 0 USDC/)
    get('over').onclick()
    assert.match(get('verdict').textContent,/0\.000000000000000001 USDC/)
    get('short').onclick()
    assert.match(get('verdict').textContent,/Above even/)
    assert.match(get('banner').textContent,/Listed in both catalogs/)
  }finally{delete globalThis.document}
})
