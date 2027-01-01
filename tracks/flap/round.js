(() => {
  'use strict'
  const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2,'0')).join('')
  const digest = async (...parts) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256',
    new TextEncoder().encode(JSON.stringify(parts)))))
  const random = () => hex(crypto.getRandomValues(new Uint8Array(32)))
  const validHex = s => /^[0-9a-f]{64}$/.test(s)
  const verify = (condition,reason) => { if (!condition) throw Error(reason) }
  function context(s) {
    verify(s.chainId===97 && s.portal==='0x000042108465206185a077edc3f3fd2b49060000','Wrong network or Portal')
    verify(s.launcher==='0x5dc57579028b8ed1705083ec72a00b2698538e65' &&
      s.factory==='0x1ff77902becdca7cad62554ecaa62123fc8d97ad','Unknown launcher or factory')
    verify(s.state.symbol==='STRAW5' && s.state.version==='lf-v1' &&
      s.state.quoteToken==='0x190c989d5665a0e404b444b53cae9abcfb600157' &&
      s.state.targetRaise==='3000000000000000000000' && s.state.poolTokenRatio==='500000000000000000','Terms mismatch')
    verify(s.state.entrants===13 && s.state.stage==='Open' && s.state.claims===0 && s.state.seatsTaken===0,
      'This example requires the saved open round')
    verify(s.hash==='0x7921de0d651fef9eaa3cb6ba81ea451a58e9ad8da5f96d445a6ed013b8c2e3a8' &&
      s.block===151866993,'Wrong reference block')
    return ['QuietSeats/local/v1',s.chainId,s.portal,s.launcher,s.factory,s.hash,s.state.quoteToken,
      s.state.targetRaise,s.state.poolTokenRatio,13,6]
  }
  async function prepare(s, size, noise=random) {
    const terms=context(s)
    verify(Number.isInteger(size) && size>=2 && size<=13,'Choose 2 to 13 seats')
    verify(BigInt(s.state.targetRaise)%BigInt(size)===0n,'Target must divide into equal atomic prices')
    const unit=BigInt(s.state.targetRaise)/BigInt(size)
    const id=await digest('creator',terms,size,String(unit),noise())
    const slips=await Promise.all(Array.from({length:13},async (_,i)=>{
      const salt=noise()
      verify(validHex(salt),'Bad salt')
      const tag=await digest('ticket',id,i,String(unit),salt)
      return {i,salt,tag}
    }))
    const tags=slips.map(x=>x.tag).sort()
    const seal=await digest('roster',id,size,tags)
    // Synthetic entropy arrives only after the roster is fixed. No claim about a live beacon.
    const seed=noise()
    const slip=slips[12]
    return {record:{id,size,tags,seal,seed},slip,unit,anchor:await digest('final',seal,seed)}
  }
  async function inspect(record,anchor) {
    const {id,size,tags,seal,seed}=record
    verify([id,seed,seal].every(validHex) && Number.isInteger(size) && size>=2 && size<=13,'Invalid terms')
    verify(tags.length===13 && tags.every(validHex) && new Set(tags).size===13,'Duplicate or missing ticket')
    verify(tags.every((t,i)=>i===0||t>tags[i-1]),'Noncanonical ordering')
    verify(await digest('final',seal,seed)===anchor && await digest('roster',id,size,tags)===seal,'Roster has changed')
    const ranking=await Promise.all(tags.map(async tag=>({tag,score:await digest('rank',seal,seed,tag)})))
    ranking.sort((a,b)=>a.score<b.score?-1:a.score>b.score?1:a.tag.localeCompare(b.tag))
    return ranking.slice(0,size).map(row=>row.tag)
  }
  async function assess(bundle,s,mode='ok') {
    const {record,slip,unit}=bundle
    const copy=structuredClone(record)
    const actual=mode==='amount'?unit+1n:unit
    if(mode==='copy')copy.tags[0]=copy.tags[1]
    if(mode==='round')copy.id='0'.repeat(64)
    const seats=await inspect(copy,bundle.anchor)
    const check=await digest('ticket',copy.id,slip.i,String(actual),slip.salt)
    verify(check===slip.tag && copy.tags.includes(check),'Opening differs from the sealed amount')
    const target=BigInt(context(s)[7])
    verify(unit*BigInt(seats.length)===target,'Raise does not balance')
    const unused=unit*BigInt(copy.tags.length-seats.length)
    verify(target+unused===unit*13n,'Allocation does not balance')
    return {selected:seats.includes(check),seats:seats.length,unused,target,unit,
      summary:{localSimulation:true,seal:record.seal,participants:13,seats:seats.length,
        targetAtomic:String(target),unusedAtomic:String(unused)}}
  }
  globalThis.drawLab={prepare,assess,inspect,context}
})()
