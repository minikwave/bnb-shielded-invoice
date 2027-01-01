import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {request} from './observe.mjs'
import './evidence.js'

const d=globalThis.evidence,D=globalThis.desk,review=d.rehearsal
const digest=x=>createHash('sha256').update(x).digest('hex')
const second=JSON.parse(readFileSync(new URL('recheck.json',import.meta.url),'utf8'))
const check=value=>D.compare(d,value,Date.parse(d.completed))
const copy=()=>structuredClone(d)
test('Native input is 10,000,000 zatoshi from only the test fixture',()=>{
  assert.equal(D.readZip(d.uri),10000000n)
  assert.equal(D.readZip(d.uri).toString(),d.quote.request.amount)
  assert.ok(d.uri.startsWith('zcash:ztestsapling'))
  for (const v of [d.uri+'#',d.uri+'&amount=3',d.uri.replace('0.10000000','0.10000001'),d.uri.replace('ztest','zmain')])
    assert.throws(()=>D.readZip(v))
})
test('Dry request is reconstructed including synthetic refund and destination',()=>{
  assert.deepEqual(request(d.quote.request.deadline),d.quote.request)
  assert.ok(!JSON.stringify(d.quote.request).includes('ztestsapling'))
})
test('Boundary decisions at 18 decimal places',()=>{
  const {min,out}=check('100')
  assert.equal(check(D.display(min)).status,'COVERED')
  assert.equal(check(D.display(min+1n)).status,'MARGIN')
  assert.equal(check(D.display(out)).status,'MARGIN')
  assert.equal(check(D.display(out+1n)).status,'SHORT')
  assert.equal(check('102').status,'MARGIN')
  assert.equal(check('103').status,'SHORT')
})
test('No transfer even before deadline. Expired snapshots stay historical',()=>{
  assert.equal(check('100').expired,false)
  assert.equal(check('100').executable,false)
  const old=D.compare(d,'100',Date.parse(d.quote.request.deadline))
  assert.equal(old.expired,true)
  assert.equal(old.paid,false)
  assert.equal(old.executable,false)
})
test('Malformed amounts fail',()=>{
  for(const v of ['0','00','-1','1.','1.0000000000000000001','01','1e2','+1','','.9','9 9',null])assert.throws(()=>check(v))
})
test('Two read-only runs check the same contract call with separate RPC endpoints',async()=>{
  assert.equal(second.sameStoredReview,true)
  assert.equal(second.freshQuote,false)
  assert.notEqual(second.chain.url,d.chain.url)
  assert.notEqual(second.rehearsal.url,review.url)
  assert.ok(second.chain.block>d.chain.block && second.rehearsal.block>review.block)
  for(const k of ['chainId','symbol','decimals','contract'])assert.equal(second.chain[k],d.chain[k])
  await D.audit({...d,rehearsal:second.rehearsal})
})
test('Request, due and route select exact SHA-256 inputs and ABI order',async()=>{
  const invoice=digest(['ZEC-COUNTER-1','TEST-REQUEST-ONLY',d.uri,100n*10n**18n,56,d.chain.contract,d.quote.request.recipient].join('|'))
  const q=d.quote
  const fingerprint=digest(['NO-SETTLEMENT-1',invoice,q.request.originAsset,q.request.destinationAsset,d.chain.hash,q.quote.amountOut,q.quote.minAmountOut,q.request.deadline].join('|'))
  assert.equal('0xa21f3c6a'+fingerprint+invoice,review.calldata)
  assert.equal(review.before,review.after)
  assert.equal(review.result,'0x')
  assert.equal(review.revert,'0xf1ae58d5')
  await D.audit(d)
})
test('A custom invoice cannot inherit the saved contract check',async()=>{
  const a=await D.makeReport(d,'100'),b=await D.makeReport(d,'100.000000000000000001')
  assert.equal(a.anchorSimulationMatches,true)
  assert.equal(b.anchorSimulationMatches,false)
  assert.deepEqual(a,await D.makeReport(d,'100.0'))
  assert.notEqual(a.invoice,b.invoice)
  assert.notEqual(a.review,b.review)
})
test('Export omits amounts and addresses, and explicitly marks unpaid',async()=>{
  const r=await D.makeReport(d,'102')
  assert.equal(r.coverage,'MARGIN')
  for(const k of ['transfer','paid','anchored','executable'])assert.equal(r[k],false)
  for(const a of [d.uri,d.quote.request.recipient,d.quote.request.refundTo,d.quote.quote.amountOut])assert.ok(!JSON.stringify(r).includes(a))
  assert.ok(!Object.hasOwn(r,'amount'))
})
for(const [label,mutate] of Object.entries({
  'Unexpected catalog precision':x=>x.catalog.assets[0].decimals=5,
  'Wrong mainnet':x=>x.chain.chainId=97,
  'Wrong USDC metadata':x=>x.chain.decimals='0x06',
  'Changed block hash':x=>x.chain.hash='0x'+'f'.repeat(64),
  'Wrong asset':x=>x.quote.request.originAsset=x.quote.request.destinationAsset,
  'Non-dry request':x=>x.quote.request.dry=false,
  'Deposit route returned':x=>x.quote.routePresent=true,
  'Request response mismatch':x=>x.quote.echoMismatch=['amount'],
  'Wrong tolerance':x=>x.quote.request.slippageTolerance=300,
  'Bad minimum':x=>x.quote.quote.minAmountOut='5',
  'Expired at capture':x=>x.completed=x.quote.request.deadline,
  'Anchor on wrong network':x=>x.rehearsal.chain=56,
  'Runtime changed':x=>x.rehearsal.runtime='',
  'Arguments changed':x=>x.rehearsal.calldata='0x',
  'Timestamp changed':x=>x.rehearsal.after='0x'+'1'.repeat(64),
  'Wrong rejection':x=>x.rehearsal.revert='0x',
  'Different sample':x=>x.uri=x.uri.replace('0.10000000','0.01')
}))test(label+' blocks export',async()=>{
  const bad=copy()
  mutate(bad)
  await assert.rejects(D.makeReport(bad,'100'))
})
