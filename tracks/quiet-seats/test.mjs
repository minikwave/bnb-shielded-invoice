import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {decode,summary} from './capture.mjs'
import {Wallet,AbiCoder} from 'ethers'
import {registration,enroll,enrollAtLaunch} from './prove.mjs'
import {domain,hash,ballotBox} from './gate.mjs'
import {replay} from './replay.mjs'
import l from './launch.json' with {type:'json'}
import r from './ballots.json' with {type:'json'}

const scope=await domain(l)
const demo=Array.from({length:13},()=>Wallet.createRandom())
const roster=demo.map(w=>w.address)
const entries=await Promise.all(demo.map(async(w,i)=>{
  const commitment=BigInt(i+1)
  return {commitment,signature:await w.signMessage(registration(scope,commitment))}
}))
const coder=AbiCoder.defaultAbiCoder()
const encode=accounts=>coder.encode(['tuple(bytes32[3] key,address wallet,bool settled)[]'],[accounts.map(a=>[Array(3).fill('0x'+'00'.repeat(32)),a,false])])
const fresh=()=>ballotBox(scope,r.root,async()=>true)
const original=r.ballots[0].proof

test('Portal response, launcher terms and hash match',async()=>{
  assert.deepEqual(decode(l.raw),l.state)
  assert.equal(await hash(l.raw),l.sha256)
  assert.equal(l.sources.length,3)
  assert.equal(l.history[0].after-l.history[0].before,1)
})
test('wrong launcher registration rejected',()=>assert.throws(()=>decode({...l.raw,registration:'0x'+'00'.repeat(32)})))
test('cohort digest retains no addresses',async()=>assert.deepEqual(summary(encode(roster)),{size:13,rosterSHA256:await hash(roster.map(a=>a.toLowerCase()))}))
test('cohort rejects repeated address',()=>assert.throws(()=>summary(encode([...roster.slice(1),roster[1]]))))
test('chain and factory are fixed',async()=>{
  await assert.rejects(domain({...l,chainId:56}))
  await assert.rejects(domain({...l,factory:l.launcher}))
})
test('different cohort or block changes poll',async()=>{
  assert.notEqual(await domain({...l,hash:'0x'+'a'.repeat(64)}),scope)
  assert.notEqual(await domain({...l,cohort:{size:13,rosterSHA256:'0'.repeat(64)}}),scope)
})
test('signed enrollment is order independent',()=>assert.equal(enroll(scope,roster,entries).root,enroll(scope,roster,entries.toReversed()).root))
test('sample accounts cannot enroll as the real STRAW5 group',async()=>{
  await assert.rejects(enrollAtLaunch(l,roster,entries),/Roster mismatch/)
})
test('a matched simulated cohort can enroll under its own scope',async()=>{
  const sample={...l,cohort:summary(encode(roster))}
  const localScope=await domain(sample)
  const regs=await Promise.all(demo.map(async(w,i)=>{
    const commitment=BigInt(i+1)
    return {commitment,signature:await w.signMessage(registration(localScope,commitment))}
  }))
  assert.equal((await enrollAtLaunch(sample,roster,regs)).root,enroll(localScope,roster,regs).root)
})
test('foreign wallet rejected',()=>assert.throws(()=>enroll(scope,[Wallet.createRandom().address,...roster.slice(1)],entries)))
test('same wallet cannot register twice',()=>assert.throws(()=>enroll(scope,roster,[entries[1],...entries.slice(1)])))
test('signature cannot move polls',()=>assert.throws(()=>enroll('1',roster,entries)))
test('two wallets cannot reuse a commitment',async()=>{
 const signature=await demo[0].signMessage(registration(scope,2n))
 assert.throws(()=>enroll(scope,roster,[{commitment:2n,signature},...entries.slice(1)]),/Duplicate/)
})
test('wrong scope or group blocked before verification',async()=>{
 assert.equal(await fresh().accept({...original,scope:'1'}),'Wrong poll')
 assert.equal(await fresh().accept({...original,merkleTreeRoot:'1'}),'Wrong poll')
})
test('invalid choice or tag refused',async()=>{
 assert.equal(await fresh().accept({...original,message:'3'}),'Unknown choice')
 assert.equal(await fresh().accept({...original,nullifier:'0'+original.nullifier}),'Invalid proof')
})
test('concurrent duplicate only counts once',async()=>{
 const b=fresh()
 assert.deepEqual(await Promise.all([b.accept(original),b.accept(original)]),['Counted','Already counted'])
})
test('replay requires exact launch and proof batch',async()=>{
 assert.deepEqual((await replay(l,r)).tally,{votes:3,keep:1,extend:2})
 await assert.rejects(replay({...l,block:l.block+1},r))
 await assert.rejects(replay(l,{...r,synthetic:false}))
})
test('report omits public tags, proof and signer',async()=>assert.deepEqual(Object.keys((await replay(l,r)).tally),['votes','keep','extend']))
test('Groth16 proofs, retry, message and scope checks with offline verifier',()=>{
 const run=spawnSync(process.execPath,['verify.mjs'],{cwd:new URL('.',import.meta.url),encoding:'utf8',timeout:60000})
 assert.equal(run.status,0,run.stderr)
 assert.match(run.stdout,/Edits refused/)
})
