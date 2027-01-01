import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {files,check} from './match.mjs'
const load=()=>files.map(p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8')))
test('one public testnet payout reconciles across three chains',()=>{
  assert.deepEqual(check(load()),{credit:'4075319',aboveMinimum:'39177'})
})
for(const [name,mutate] of Object.entries({
  pending:s=>s.status='PENDING_DEPOSIT',
  dry:s=>s.quoteResponse.quoteRequest.dry=true,
  refund:s=>s.quoteResponse.quoteRequest.refundTo='other',
  token:s=>s.quoteResponse.quoteRequest.destinationAsset='mainnet',
  amount:s=>s.swapDetails.amountIn='400001',
  expired:s=>s.quoteResponse.quoteRequest.deadline='2024-01-01',
  floor:s=>s.quoteResponse.quote.minAmountOut='1',
  deposit:s=>s.quoteResponse.quote.depositAddress='other',
  outpoint:(s,z)=>z.deposit.prevVout=1,
  fee:(s,z)=>z.deposit.feeZat='10001',
  execution:(s,z,n)=>n.finality='NONE',
  memo:(s,z,n)=>n.recipient='0x0',
  withdrawal:(s,z,n)=>n.withdrawalRaw='4075318',
  intent:(s,z,n)=>n.intent='unrelated',
  chain:(s,z,n,b)=>b.chainId=56,
  decimals:(s,z,n,b)=>b.decimals=18,
  credit:(s,z,n,b)=>b.amountRaw='4075318',
  recipient:(s,z,n,b)=>b.recipient=b.recipient.slice(0,-1)+'8',
  historical:(s,z,n,b)=>b.nodes[1].state.beforeRaw=null,
  duplicate:(s,z,n,b)=>b.nodes[0].url=b.nodes[1].url,
  unfinalized:(s,z,n,b)=>b.nodes[0].finalizedHeight='1',
  competingPayout:s=>s.swapDetails.destinationChainTxHashes.push({hash:'0x'+'1'.repeat(64)})
})){
  test('reject '+name,()=>{const a=load();mutate(...a);assert.throws(()=>check(a))})
}
