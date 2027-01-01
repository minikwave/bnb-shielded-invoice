import {hash,domain,ballotBox} from './gate.mjs'
export async function replay(launch,record) {
  const scope=await domain(launch)
  if(await hash(record)!=='37588492c54584744d497cc836168ead13035dd0d1a6b38f09f8ebdc14e34991'||!record.synthetic||
    await hash(launch)!==record.launchDigest||record.scope!==scope||record.ballots.length!==4)throw Error('Capture mismatch')
  const allowed=new Set(record.ballots.map(x=>x.digest))
  const box=ballotBox(scope,record.root,async proof=>allowed.has(await hash(proof)))
  for(const b of record.ballots)if(await box.accept(b.proof)!==b.status)throw Error('Inconsistent outcome')
  const changed=await box.accept({...record.ballots[0].proof,message:'1'})
  if(changed!=='Invalid proof' || JSON.stringify(box.tally())!==JSON.stringify(record.tally))throw Error('Inconsistent total')
  return {launch,record,changed,tally:box.tally()}
}
