import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {atoms,decimal,plan,checkEvidence,disclose,rehearse,SAMPLE,TOKEN} from './review.mjs'
import {observe} from './observe.mjs'

const e=JSON.parse(await readFile(new URL('evidence.json',import.meta.url)))
const pay={amount:'420',budget:'425',reserve:'1.50'}
const clone=()=>structuredClone(e)
const other='0x'+'4'.repeat(64)

test('Captured RPC observation only confirms an unrelated public call',()=>{
  assert.deepEqual(checkEvidence(e),{block:142744541,events:2,network:56,scope:'public-protocol-call',claim:'NO_PAYROLL_PROOF'})
})
for(const [title,change] of [
  ['different receipt hash',x=>x.tx=other],
  ['wrong lookup path',x=>x.reads[0].url='https://invalid.test/'],
  ['failed API response',x=>x.reads[2].status=503],
  ['wrong chain directory',x=>x.chain.chainId=97],
  ['wrong helper address',x=>x.helper=TOKEN],
  ['wrong token despite same symbol',x=>x.token.address=x.core],
  ['incorrect USDT precision',x=>x.token.decimals=6],
  ['one provider',x=>x.providers.pop()],
  ['repeated provider',x=>x.providers[0]=x.providers[1]],
  ['foreign network',x=>x.providers[0].chain=1],
  ['unrelated contract',x=>x.providers[0].to=TOKEN],
  ['failed receipt',x=>x.providers[0].status=0],
  ['wrong transaction position',x=>x.providers[1].included=false],
  ['no protocol logs',x=>x.providers[0].coreLogs=0],
  ['orphaned block',x=>x.providers[1].canonical=false],
  ['unfinalized block',x=>x.providers[0].finalized=1],
  ['RPC disagree on receipt',x=>x.providers[0].blockHash=other],
  ['different contract snapshot',x=>x.providers[1].codeBlock=other],
  ['missing code',x=>x.providers[1].code[0].bytes=0],
  ['inconsistent runtime bytecode',x=>x.providers[1].code[2].sha256=other],
]){
  test('Stop review on '+title,()=>{
    const copy=clone()
    change(copy)
    assert.throws(()=>checkEvidence(copy))
    assert.throws(()=>disclose(copy,pay,'match'))
  })
}
test('Handle the last wei without floats',()=>{
  assert.equal(atoms('0.000000000000000001'),1n)
  assert.equal(atoms('420'),420000000000000000000n)
  assert.equal(decimal(-101n),'-0.000000000000000101')
  assert.equal(decimal(atoms('9999999.0099')),'9999999.0099')
})
test('Reject coercion, exponents and overprecision',()=>{
  for(const input of ['','1e3','-1','0001','0.0000000000000000001','10000000',' 5',5,null])assert.throws(()=>atoms(input))
  assert.throws(()=>plan(e,{...pay,reserve:'0'}))
  assert.throws(()=>plan(e,{...pay,amount:'0'}))
})
test('Top-up of one wei changes local budget decision',()=>{
  const low={...pay,budget:'421.499999999999999999'}
  assert.deepEqual(plan(e,low),{state:'HOLD',delta:'-0.000000000000000001',preview:null})
  assert.equal(disclose(e,low,'match').review,'BUDGET_LOW')
  assert.equal(plan(e,{...low,budget:'421.5'}).delta,'0')
})
test('Model transfer fields without usable credentials or a locked fee',()=>{
  const {preview,delta}=plan(e,pay)
  assert.equal(delta,'3.5')
  assert.deepEqual(preview,{chainId:56,tokenAddresses:[TOKEN],amounts:['420000000000000000000'],
    feeToken:TOKEN,recipientAddress:'DEMO_ONLY_RECIPIENT',nonce:'DEMO_ONLY_NONCE'})
})
test('A successful-looking response with the wrong nonce is rejected',()=>{
  assert.equal(disclose(e,pay,'idle').review,'NO_REPLY_TESTED')
  assert.equal(rehearse(e,pay,'mismatch'),'WRONG_NONCE')
  assert.equal(rehearse(e,pay,'timeout'),'NO_REPLY')
  assert.throws(()=>rehearse(e,pay,'arbitrary'))
})
test('Disclosure omits amounts, recipient, transaction, URL, nonce and extra input',()=>{
  const report=disclose(e,{...pay,employee:'employee',tx:SAMPLE},'match')
  assert.deepEqual(report,{schema:'relay-review/v1',network:56,asset:'USDT',review:'SIMULATED_MATCH',
    mode:'local-rehearsal',payment:'NONE',referenceScope:'unrelated-public-example'})
})
test('No network request for invalid public references',async()=>{
  await assert.rejects(observe('https://invalid.example'))
})
test('Review script loads same-origin local observations and never a payment transport',async()=>{
  const s=await readFile(new URL('desk.mjs',import.meta.url),'utf8')
  assert.deepEqual(s.match(/fetch\([^)]+\)/g),["fetch('./evidence.json',{credentials:'omit'})"])
  assert.doesNotMatch(s,/window\.ethereum|sendBeacon|XMLHttpRequest|localStorage|sessionStorage/)
})
