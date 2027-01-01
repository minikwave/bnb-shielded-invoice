import { Identity } from '@semaphore-protocol/identity'
import { Group } from '@semaphore-protocol/group'
import { generateProof, verifyProof } from '@semaphore-protocol/proof'
import { Wallet,verifyMessage } from 'ethers'
import { domain,hash,ballotBox } from './gate.mjs'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import launch from './launch.json' with {type:'json'}

export function registration(scope,commitment) {
  return ['Quiet Seats | anonymous feedback only',scope,String(commitment)].join('\n')
}
// Call with a trusted, locally obtained roster. No address is exported to the ballot box.
export function enroll(scope,roster,registrations) {
  const remaining=new Set(roster.map(x=>x.toLowerCase())),members=new Set()
  assert(remaining.size===roster.length && remaining.size===13 && registrations.length===13)
  for(const {commitment,signature} of registrations){
    const account=verifyMessage(registration(scope,commitment),signature).toLowerCase()
    assert(remaining.delete(account),'Ineligible or repeated enrollment')
    assert(typeof commitment==='bigint' && commitment>0n && !members.has(commitment),'Duplicate or invalid commitment')
    members.add(commitment)
  }
  return new Group([...members].sort((a,b)=>a<b?-1:1))
}

// Adapter for a registrar holding the opt-in signatures and ordered roster in memory.
// The demo must never treat its synthetic signers as these real entrants.
export async function enrollAtLaunch(snapshot, roster, registrations){
  assert.equal(await hash(roster.map(a=>a.toLowerCase())),snapshot.cohort.rosterSHA256,'Roster mismatch')
  return enroll(await domain(snapshot),roster,registrations)
}

async function build(){
  const scope=await domain(launch)
  // All 13 test accounts and identities are ephemeral. Never load a real key.
  const ids=Array.from({length:launch.cohort.size},()=>new Identity())
  const sample=ids.map(()=>Wallet.createRandom())
  const regs=await Promise.all(ids.map(async({commitment},i)=>({commitment,signature:await sample[i].signMessage(registration(scope,commitment))})))
  const group=enroll(scope,sample.map(w=>w.address),regs)
  const root=String(group.root)
  const box=ballotBox(scope,root,verifyProof)
  const ballots=[]
  for(const [i,choice] of [[0,2],[1,1],[0,1],[2,2]]){
    const proof=await generateProof(ids[i],group,BigInt(choice),BigInt(scope),4)
    const status=await box.accept(proof)
    ballots.push({proof,status,digest:await hash(proof)})
  }
  assert.deepEqual(ballots.map(b=>b.status),['Counted','Counted','Already counted','Counted'])
  assert.equal(await verifyProof({...ballots[0].proof,message:'1'}),false)
  const result={version:1,scope,root,observed:new Date().toISOString(),synthetic:true,
    launchDigest:await hash(launch),ballots,tally:box.tally()}
  console.log(JSON.stringify({root,tally:result.tally,status:ballots.map(x=>x.status)}))
  if(process.argv.includes('--save')){
    await writeFile(new URL('ballots.json',import.meta.url),JSON.stringify(result,null,2)+'\n',{flag:'wx'})
  }
}
if(fileURLToPath(import.meta.url)===process.argv[1])build().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
