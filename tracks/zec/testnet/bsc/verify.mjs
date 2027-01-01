// Node 22+. Read-only BSC testnet verification. No signer, keys, token approval or third-party SDK.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'

export const usdc = '0x38d81431b9f76d9699af7517040d5221d9dea252'
export const recipient = '0x3d71614830cf37facf4f2fb9893380937e5c12e7'
export const transfer = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const nodes = ['https://bsc-testnet.bnbchain.org','https://bsc-testnet-rpc.publicnode.com']
const topic = '0x' + recipient.slice(2).padStart(64,'0')
const balance = '0x70a08231' + topic.slice(2)
const hex = n => '0x' + n.toString(16)
const hash = v => {assert.match(v,/^0x[0-9a-fA-F]{64}$/);return v.toLowerCase()}
const qty = v => {assert.match(v,/^0x(?:0|[1-9a-fA-F][0-9a-fA-F]*)$/);return BigInt(v)}
const uint = v => BigInt(hash(v))
const fmt = v => (v / 1000000n) + '.' + String(v % 1000000n).padStart(6,'0')

function rpc(url) {
  let next = 0
  return async (method,params) => {
    assert(['eth_chainId','eth_getBlockByNumber','eth_getTransactionReceipt','eth_call'].includes(method))
    const id = ++next
    const r = await fetch(url,{method:'POST',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(18000),
      headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id,method,params})})
    assert.equal(r.status,200,method + ' at ' + url + ' HTTP ' + r.status)
    const msg = await r.json()
    assert(msg.jsonrpc==='2.0' && msg.id===id && !msg.error && 'result' in msg,method + ' failed at ' + url)
    return msg.result
  }
}

export async function observe(read,tx,minimum,pruned=false) {
  tx=hash(tx)
  assert(BigInt(tx)>0n,'Zero transaction hash')
  assert.match(minimum,/^[1-9]\d{0,77}$/)
  assert(BigInt(minimum)<(1n<<256n),'Minimum too large')
  assert.equal(qty(await read('eth_chainId',[])),97n,'Wrong chain')
  const block = tag => read('eth_getBlockByNumber',[tag,false])
  const [r,final] = await Promise.all([read('eth_getTransactionReceipt',[tx]),block('finalized')])
  assert(r && final,'Receipt or finalized block unavailable')
  assert.equal(hash(r.transactionHash),tx)
  assert.equal(qty(r.status),1n,'Failed transaction')
  const height=qty(r.blockNumber), tip=qty(final.number), blockHash=hash(r.blockHash)
  assert(height>0n && height<=tip,'Wait for finality')
  if (height===tip) assert.equal(hash(final.hash),blockHash)
  const events=r.logs.filter(l=>l.address.toLowerCase()===usdc && l.topics[0]?.toLowerCase()===transfer)
  const incoming=events.filter(l=>l.topics[2]?.toLowerCase()===topic)
  assert.equal(incoming.length,1,'Require one matching USDC transfer to this recipient')
  assert(!events.some(l=>l.topics[1]?.toLowerCase()===topic),'Unexpected outbound USDC')
  const e=incoming[0]
  assert(e.removed===false && e.topics.length===3,'Removed or malformed log')
  assert.equal(hash(e.transactionHash),tx)
  assert.equal(qty(e.blockNumber),height)
  assert.equal(hash(e.blockHash),blockHash)
  assert.equal(qty(e.transactionIndex),qty(r.transactionIndex))
  const from=hash(e.topics[1])
  assert(from.startsWith('0x'+'0'.repeat(24)),'Malformed sender')
  const amount=uint(e.data)
  assert(amount>=BigInt(minimum),'Below quoted minimum')
  const at=hex(height), prior=hex(height-1n)
  const call=(data,tag)=>read('eth_call',[{to:usdc,data},tag]).then(uint)
  // A pruned RPC can corroborate the historical receipt but only read recent state.
  const tag=pruned?hex(tip):at
  const [beforeBlock,b,decimals,before,after]=await Promise.all([
    block(prior),block(at),call('0x313ce567',tag),pruned?null:call(balance,prior),call(balance,tag)])
  assert.equal(qty(beforeBlock.number),height-1n)
  assert.equal(qty(b.number),height)
  assert.equal(hash(b.parentHash),hash(beforeBlock.hash))
  assert.equal(hash(b.hash),blockHash)
  assert.equal(hash(b.transactions[Number(qty(r.transactionIndex))]),tx)
  assert.equal(decimals,6n,'Wrong token precision')
  if(pruned)assert(after>=amount,'Balance at finalized head cannot confirm retained credit')
  else assert.equal(after-before,amount,'Block balance change differs from transfer')
  assert.equal(hash((await block(at)).hash),blockHash,'Block changed during checks')
  return {finalizedHeight:String(tip), finalizedHash:hash(final.hash),
    state:{kind:pruned?'finalized-head-only':'historical-delta',height:String(pruned?tip:height),
      beforeRaw:pruned?null:String(before),afterRaw:String(after)},
    observation:{
    chainId:97,tx,block:String(height),blockHash,parentHash:hash(b.parentHash),logIndex:String(qty(e.logIndex)),
    token:usdc,decimals:6,recipient,from:'0x'+from.slice(-40),minimumRaw:minimum,
    amountRaw:String(amount),testUsdc:fmt(amount)}}
}

export function agree(results) {
  assert.equal(results.length,2)
  const [a,b]=results
  assert.deepEqual(a.observation,b.observation,'RPC observations disagree')
  assert.equal(b.state.kind,'historical-delta','PublicNode must return historical state')
  if(a.state.kind==='historical-delta')assert.deepEqual(a.state,b.state,'Balance observations disagree')
  else assert.equal(a.state.kind,'finalized-head-only')
  if(a.finalizedHeight===b.finalizedHeight)assert.equal(a.finalizedHash,b.finalizedHash)
  return {scope:'BSC testnet USDC credit only',...a.observation,
    beforeRaw:b.state.beforeRaw,afterRaw:b.state.afterRaw,
    historicalBalanceProviders:a.state.kind==='historical-delta'?2:1,
    evidenceLimit:a.state.kind==='historical-delta'?'Both providers verified the block balance change.':'Only PublicNode verified historical balances. BNB Chain corroborated the finalized receipt and retained balance at its finalized head.',
    nodes:results.map(({finalizedHeight,finalizedHash,state},i)=>({url:nodes[i],finalizedHeight,finalizedHash,state})),
    explorer:'https://testnet.bscscan.com/tx/'+a.observation.tx,checkedAt:new Date().toISOString()}
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const fallback=process.argv.length===5 && process.argv[4]==='--pruned-bnb'
    assert(process.argv.length===4||fallback,'Usage: node verify.mjs <0xTxHash> <minimumRaw> [--pruned-bnb]')
    const result=agree(await Promise.all(nodes.map((url,i)=>observe(rpc(url),process.argv[2],process.argv[3],i===0&&fallback))))
    console.log(JSON.stringify(result,null,2))
  } catch(e) {console.error('UNVERIFIED:',e.message);process.exitCode=1}
}
