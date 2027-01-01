// Node 22+. A single public NEAR testnet transaction lookup. No signer.
import assert from 'node:assert/strict'
const rpc='https://archival-rpc.testnet.near.org'
const tx='3T1Jk8miFkNDpANy8a8k62dFnuUbRfC8wCyGEd5fgF3s'
const account='a0f6b4053ad6290940d38af3e76491d2fe31304b4f196005cc93e65ec46aabe8'
const maker='maker.tidepool-sandbox.testnet',verifier='verifier.tidepool-sandbox.testnet'
const relay='tidepool-sandbox.testnet',recipient='0x3d71614830CF37FaCF4F2fb9893380937e5c12e7'
const zec='nep141:zec.tp-omft.testnet',token='bsc-0x38d81431b9f76d9699af7517040d5221d9dea252.tp-omft.testnet'
const usdc='nep141:'+token,memo='WITHDRAW_TO:'+recipient
const r=await fetch(rpc,{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',
 redirect:'error',signal:AbortSignal.timeout(26000),body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tx',
 params:{tx_hash:tx,sender_account_id:maker,wait_until:'FINAL'}})})
assert.equal(r.status,200)
const {result:d,error}=await r.json()
assert(!error && d && d.final_execution_status==='FINAL' && 'SuccessValue' in d.status)
const a=d.transaction
assert.equal(a.hash,tx)
assert.equal(a.signer_id,maker)
assert.equal(a.receiver_id,verifier)
assert.equal(a.actions.length,1)
assert.equal(a.actions[0].FunctionCall.method_name,'execute_intents')
const rows=[]
for(const {outcome:o,block_hash:block} of d.receipts_outcome){
 assert('SuccessValue' in o.status)
 for(const log of o.logs.filter(l=>l.startsWith('EVENT_JSON:'))){
  const {event,standard,data}=JSON.parse(log.slice('EVENT_JSON:'.length))
  for(const item of data) rows.push({event,standard,block,executor:o.executor_id,item})
 }
}
function one(event,id){
 const found=rows.filter(x=>x.event===event && (!id||x.item.account_id===id))
 assert.equal(found.length,1,event)
 const row=found[0],ft=event==='ft_transfer'
 assert.equal(row.executor,ft?token:verifier)
 assert.equal(row.standard,ft?'nep141':'dip4')
 return row
}
const user=one('token_diff',account),other=one('token_diff',maker)
assert.deepEqual(user.item.diff,{[zec]:'-400000',[usdc]:'4075319'})
assert.deepEqual(other.item.diff,{[zec]:'400000',[usdc]:'-4075319'})
const intent=user.item.intent_hash
assert(intent && one('intents_executed',account).item.intent_hash===intent)
assert.deepEqual(one('ft_withdraw',account).item,{intent_hash:intent,account_id:account,
 token,receiver_id:relay,amount:'4075319',memo})
const payout=one('ft_transfer')
assert.deepEqual(payout.item,{old_owner_id:verifier,new_owner_id:relay,amount:'4075319',memo})
console.log(JSON.stringify({network:'NEAR testnet',rpc,tx,explorer:'https://testnet.nearblocks.io/txns/'+tx,
 finality:d.final_execution_status,status:'SuccessValue',method:'execute_intents',maker,verifier,account,
 intent,tokenDiff:user.item.diff,executionBlockHash:user.block,withdrawalBlockHash:payout.block,
 relay,withdrawalRaw:payout.item.amount,recipient,checkedAt:new Date().toISOString(),
 scope:'Tidepool verifier and token transfer on NEAR testnet. Check Zcash and BSC separately.'},null,2))
