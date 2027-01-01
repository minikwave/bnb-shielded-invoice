import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {verify} from './verify.mjs'

const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))
const saved=read('receipt.json')
const records=()=>[read('062c1.raw.json'),read('e3201.raw.json')]
test('Public ZecBlock captures reproduce the pinned receipt',()=>{
  assert.deepEqual(verify(...records(),saved.checkedAt),saved)
})
test('Later confirmation counts and subsequent change spends preserve this historical result',()=>{
  const [f,d]=records()
  d.confirmations++
  d.outputs[1].spent=true
  assert.deepEqual(verify(f,d,saved.checkedAt),saved)
})
for (const [name,alter] of Object.entries({
  'different faucet':f=>f.txid='0'.repeat(64),
  'different destination transaction':(f,d)=>d.txid=f.txid,
  'displaced block':f=>f.isCanonical=false,
  'unconfirmed deposit':(f,d)=>d.confirmations=0,
  'pending status':(f,d)=>d.status='pending',
  'other height':(f,d)=>d.blockHeight='4810838',
  'other block hash':(f,d)=>d.blockHash=f.blockHash,
  'different block time':(f,d)=>d.blockTime=f.blockTime,
  'different initial funding':f=>f.outputs[0].value='12500001',
  'wrong spender':f=>f.outputs[0].spent_txid='0'.repeat(64),
  'wrong funding transaction':(f,d)=>d.inputs[0].prev_txid=d.txid,
  'wrong output index':(f,d)=>d.inputs[0].prev_vout=1,
  'different input amount':(f,d)=>d.inputs[0].value='12499999',
  'additional input':(f,d)=>d.inputCount=d.inputs.push(d.inputs[0]),
  'recipient mismatch':(f,d)=>d.outputs[0].address=f.outputs[0].address,
  'wrong script type':(f,d)=>d.outputs[0].script_type='scripthash',
  'one zatoshi short':(f,d)=>d.outputs[0].value='399999',
  'incorrect change':(f,d)=>d.outputs[1].value='12089999',
  'redirected change':(f,d)=>d.outputs[1].address=d.outputs[0].address,
  'unexpected output':(f,d)=>d.outputCount=d.outputs.push(d.outputs[1]),
  'incorrect fee':(f,d)=>d.feeZat='10001',
  'inconsistent output total':(f,d)=>d.totalOutputZat='12490001',
  'unexpected shielded leg':(f,d)=>d.hasOrchard=true,
  'nonzero donation':(f,d)=>d.zip233AmountZat='1'
})) test('Reject '+name,()=>{
  const pair=records()
  alter(...pair)
  assert.throws(()=>verify(...pair),assert.AssertionError)
})
