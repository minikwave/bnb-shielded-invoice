import {verifyProof} from '@semaphore-protocol/proof'
import {ballotBox,domain} from './gate.mjs'
import {replay} from './replay.mjs'
import launch from './launch.json' with {type:'json'}
import record from './ballots.json' with {type:'json'}
import assert from 'node:assert/strict'

async function verify(){
  await replay(launch,record)
  const box=ballotBox(await domain(launch),record.root,verifyProof)
  const [original,,repeat]=record.ballots.map(b=>b.proof)
  for(const {proof,status} of record.ballots){
    assert.equal(await box.accept(proof),status)
    console.log('Semaphore verified · '+status)
  }
  assert.equal(original.nullifier,repeat.nullifier)
  assert.notEqual(original.message,repeat.message)
  assert.equal(await box.accept({...original,message:'1'}),'Invalid proof')
  assert.equal(await verifyProof({...original,scope:'123'}),false)
  assert.deepEqual(box.tally(),{votes:3,keep:1,extend:2})
  console.log('Edits refused · '+JSON.stringify(box.tally()))
}
// Release verifier workers so CLI and CI can exit immediately.
verify().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
