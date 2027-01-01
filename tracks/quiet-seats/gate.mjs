// Pure ballot policy, also used by the hosted replay. No wallet or chain writes.
export const options={'1':'Keep the window','2':'Allow more time'}
export const hash=async value=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value))))).map(n=>n.toString(16).padStart(2,'0')).join('')
export async function domain(launch) {
  const {chainId,portal,launcher,factory,hash: blockHash,cohort,state}=launch
  if(chainId!==97 || launcher!=='0x5dc57579028b8ed1705083ec72a00b2698538e65' ||
     portal!=='0x000042108465206185a077edc3f3fd2b49060000' || factory!=='0x1ff77902becdca7cad62554ecaa62123fc8d97ad' ||
     state.version!=='lf-v1'||state.symbol!=='STRAW5'||state.entrants<13||cohort.size!==13||
     !/^[a-f0-9]{64}$/.test(cohort.rosterSHA256)||!/^0x[a-f0-9]{64}$/.test(blockHash)) throw Error('Wrong launch')
  return BigInt('0x'+await hash(['quiet-seats/window/v1',chainId,portal,launcher,factory,blockHash,cohort.rosterSHA256,cohort.size])).toString()
}
export function ballotBox(scope,root,verify) {
  const seen=new Set(), total={'1':0,'2':0}
  return {
    async accept(proof) {
      if(proof.scope!==scope || proof.merkleTreeRoot!==root || proof.merkleTreeDepth!==4) return 'Wrong poll'
      if(!['1','2'].includes(proof.message)) return 'Unknown choice'
      if(!/^[1-9][0-9]{0,77}$/.test(proof.nullifier)) return 'Invalid proof'
      if(!await verify(proof))return 'Invalid proof'
      // No yield between the duplicate check and commit.
      if(seen.has(proof.nullifier))return 'Already counted'
      seen.add(proof.nullifier)
      total[proof.message]++
      return 'Counted'
    },
    tally:()=>({votes:seen.size,keep:total['1'],extend:total['2']})
  }
}
