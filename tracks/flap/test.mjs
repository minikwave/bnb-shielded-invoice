import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {decode,reads} from './read.mjs'
import './snapshot.js'
import './round.js'
const s=globalThis.snapshot
const {prepare,assess,inspect,context}=globalThis.drawLab
function fixture(size=6){
  let i=0
  return prepare(s,size,()=>(++i).toString(16).padStart(64,'0'))
}
test('Eight read results match the captured state and digest',()=>{
  assert.deepEqual(Object.keys(s.raw),Object.keys(reads))
  assert.deepEqual(decode(s.raw),s.state)
  assert.equal(createHash('sha256').update(JSON.stringify(s.raw)).digest('hex'),s.sha256)
  assert.equal(new Set(s.sources).size,3)
})
test('Archived public ticket index matches the before/after aggregate',async()=>{
  const entry=JSON.parse(await readFile(new URL('entry.json',import.meta.url)))
  assert.equal(entry.launcher,s.launcher)
  assert.equal(entry.quote,s.state.quoteToken)
  assert.equal(entry.seats,6)
  assert.equal(entry.entered,true)
  assert.equal(entry.chainId,97)
  assert.equal(entry.ordinal,entry.entryIndex+1)
  assert.equal(BigInt(entry.tokenDebit)*10n**18n*6n,BigInt(s.state.targetRaise))
  const h=s.history[0]
  assert.equal(entry.entryBlock,h.block)
  assert.equal(entry.entryBlockHash,h.hash)
  assert.equal(entry.entryIndex,h.before)
  assert.equal(entry.ordinal,h.after)
})
test('A missing or corrupt RPC response stops decoding',()=>{
  for(const k of Object.keys(reads))assert.throws(()=>decode({...s.raw,[k]:'0x'}))
})
test('Wrong chain, launcher, Portal, factory, block or terms fail closed',()=>{
  for(const k of ['chainId','launcher','portal','factory','hash','block'])assert.throws(()=>context({...s,[k]:null}))
  for(const k of ['symbol','version','quoteToken','targetRaise','poolTokenRatio','stage','entrants','claims','seatsTaken'])assert.throws(()=>context({...s,state:{...s.state,[k]:null}}))
})
test('Different creator capacities preserve the target and unallocated units',async()=>{
  for(const size of [3,6,10,12]){
    const b=await fixture(size), r=await assess(b,s)
    assert.equal(r.seats,size)
    assert.equal(r.target,3000n*10n**18n)
    assert.equal(r.unit*13n,r.target+r.unused)
    assert.equal((await inspect(b.record,b.anchor)).length,size)
    assert.deepEqual(await fixture(size),b)
  }
})
test('Duplicate tickets, changed amount and cross-round openings stop the report',async()=>{
  const b=await fixture()
  for(const mode of ['amount','copy','round'])await assert.rejects(assess(b,s,mode))
  await assert.rejects(fixture(14))
  await assert.rejects(fixture(7))
  await assert.rejects(fixture(0))
})
test('A changed seed, capacity or salt fails validation',async()=>{
  const b=await fixture()
  for(const x of [{seed:'0'.repeat(64)},{size:3}])await assert.rejects(inspect({...b.record,...x},b.anchor))
  b.slip.salt='1'.repeat(64)
  await assert.rejects(assess(b,s))
})
test('Creator output omits ticket mappings, salts and individual results',async()=>{
  const b=await fixture()
  const summary=(await assess(b,s)).summary
  assert.deepEqual(Object.keys(summary),['localSimulation','seal','participants','seats','targetAtomic','unusedAtomic'])
  assert(!JSON.stringify(summary).includes(b.slip.tag))
  assert(!JSON.stringify(summary).includes(b.slip.salt))
})
test('Default random rounds have different rosters',async()=>{
  assert.notEqual((await prepare(s,6)).record.seal,(await prepare(s,6)).record.seal)
})
test('Offline screen handlers clear a rejected report and restore valid totals',async()=>{
  const html=await readFile(new URL('index.html',import.meta.url),'utf8')
  const elements=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([,key])=>[key,{
    replaceChildren(...items){this.children=items}
  }]))
  const get=id=>elements.get(id)
  get('size').value='6'
  globalThis.document={getElementById:get,createElement:()=>({}),querySelectorAll:()=>[]}
  try {
    await import('./screen.js')
    await get('new').onclick()
    assert.equal(get('count').textContent,'13 entries')
    assert.equal(JSON.parse(get('report').textContent).seats,6)
    get('actions').onclick({target:{dataset:{mode:'copy'}}})
    await new Promise(resolve=>setImmediate(resolve))
    assert.equal(get('report').textContent,'Report withheld.')
    assert.equal(get('out').className,'bad')
    get('size').value='10'
    await get('size').onchange()
    assert.equal(JSON.parse(get('report').textContent).seats,10)
    assert.match(get('allocation').textContent,/10 seats × 300 = 3000/)
    assert.equal(get('seats').children.length,13)
  }finally{delete globalThis.document}
})
