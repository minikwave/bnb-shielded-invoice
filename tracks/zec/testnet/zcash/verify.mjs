// Read-only independent recheck of two public Zcash testnet transactions.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'

const source = 'https://api.testnet.zecblock.com/v1/transactions/'
const faucet = '062c117f34c94b350a5308156e947c66a54b6ebd4f51ad597c4b2af651f17f7d'
const deposit = 'e32013e741a7bd39cbfb6fec1e479663d0a34b3b3d20e3748fd779463b5313d4'
const owner = 'tmVc5AcazdQKfd8nUCJEgbmAw12vpmgvgx7'
const relay = 'tmNdTgqbUdfvsM4obaKQKy5XQLEedUc6vw7'

function canonical(t, tx, height, hash, time) {
  assert.equal(t.txid, tx)
  assert.equal(t.blockHeight, String(height))
  assert.equal(t.blockHash, hash)
  assert.equal(t.blockTime, String(time))
  assert.equal(t.status, 'confirmed')
  assert.equal(t.isCanonical, true)
  assert.ok(Number.isSafeInteger(t.confirmations) && t.confirmations >= 1)
  assert.equal(t.isCoinbase, false)
  assert.equal(t.inputCount, t.inputs.length)
  assert.equal(t.outputCount, t.outputs.length)
  return {tx,blockHeight:height,blockHash:hash,blockTime:new Date(time*1000).toISOString()}
}

function output(t, vout, address, amountZat) {
  const o = t.outputs[vout]
  assert.equal(o.vout_index, vout)
  assert.equal(o.script_type, 'pubkeyhash')
  assert.equal(o.address, address)
  assert.equal(o.value, amountZat)
  return {vout,address,amountZat}
}

export function verify(f,d,checkedAt = new Date().toISOString()) {
  const fBlock = canonical(f,faucet,4810817,'000005ee03d4e9b9fd2ed4f3a46c18f1562629d0b166986cf4c706e8caac300c',1798810759)
  const dBlock = canonical(d,deposit,4810839,'00000d395ff68e5db04f7f15e8a35852a35d54f74004ec8b5f87bf261bc6ad3a',1798811320)
  assert.equal(f.outputCount,1)
  const funded = output(f,0,owner,'12500000')
  assert.equal(f.outputs[0].spent,true)
  assert.equal(f.outputs[0].spent_txid,deposit)
  assert.equal(d.inputCount,1)
  const i = d.inputs[0]
  assert.equal(i.prev_txid,faucet)
  assert.equal(i.prev_vout,funded.vout)
  assert.equal(i.address,funded.address)
  assert.equal(i.value,funded.amountZat)
  assert.equal(d.totalInputZat,i.value)
  assert.equal(d.outputCount,2)
  for (const key of ['hasSapling','hasOrchard','hasSprout','hasIronwood']) assert.equal(d[key],false)
  assert.equal(d.valueBalanceZat,'0')
  assert.equal(d.version,5)
  assert.ok(d.zip233AmountZat===null || d.zip233AmountZat==='0')
  const paid = output(d,0,relay,'400000')
  const change = output(d,1,owner,'12090000')
  assert.equal(d.feeZat,'10000')
  assert.equal(BigInt(paid.amountZat)+BigInt(change.amountZat),BigInt(d.totalOutputZat))
  assert.equal(BigInt(d.totalOutputZat)+BigInt(d.feeZat),BigInt(funded.amountZat))
  return {scope:'Zcash testnet faucet output and transparent relay deposit only',source,checkedAt,
    faucet:{...fBlock,...funded},
    deposit:{...dBlock,...paid,feeZat:d.feeZat,changeZat:change.amountZat,changeAddress:change.address,
      prevTx:i.prev_txid,prevVout:i.prev_vout}}
}

async function get(tx) {
  const res = await fetch(source+tx,{redirect:'error',signal:AbortSignal.timeout(45000)})
  assert.equal(res.status,200)
  return (await res.json()).data
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const [f,d] = await Promise.all([get(faucet),get(deposit)])
    console.log(JSON.stringify(verify(f,d),null,2))
  } catch(e) { console.error('UNVERIFIED:',e.message); process.exitCode=1 }
}
