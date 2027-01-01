import {replay} from './replay.mjs'
const $=id=>document.getElementById(id)
const select=[...document.querySelectorAll('nav button')]
const short=s=>s.slice(0,8)+'…'+s.slice(-7)
const metric=(label,value,warn=false)=>'<div class="'+(warn?'warn':'')+'"><small>'+label+'</small><strong>'+value+'</strong></div>'
const fine=s=>'<div class="fine">'+s+'</div>'
const grid=values=>'<div class="stats">'+values.map(pair=>metric(...pair)).join('')+'</div>'
const seats=mark=>'<div class="dots">'+Array.from({length:13},(_,i)=>'<span>'+(mark||i+1)+'</span>').join('')+'</div>'
const load=async file=>(await fetch('./'+file+'.json')).json()
const intro=async()=>{
  const [launch,record]=await Promise.all(['launch','ballots'].map(load))
  const {tally}=await replay(launch,record)
  const [first,,retry]=record.ballots.map(b=>b.proof)
  const rows=[
    ['01   /   FLAP PORTAL · BSC TESTNET','Thirteen tickets, one launch.',
      'The Portal links STRAW5 to its launcher factory. Three RPCs agreed on the first 13 entrants. We keep their roster digest out of the ballot itself.',
      grid([['Block',launch.block.toLocaleString('en-US')],['Factory spec',launch.state.version],['Entries','12 → 13']])+seats()+fine('01 Jan 2027  ·  launcher '+short(launch.launcher)+'  ·  factory enabled: false'),'Seal group'],
    ['02   /   DEMO ENROLLMENT','Keep the roster at the door.',
      'A registrar checks a signed commitment per eligible wallet. This rehearsal uses 13 synthetic accounts. The ballot box gets a group root and a poll ID.',
      seats('◆')+grid([['Synthetic signers',13],['Group size',13],['Tree depth',4]])+fine('Group '+short(record.root)+'  ·  Poll '+short(record.scope)),'Inspect ballot'],
    ['03   /   SEMAPHORE V4 · PROOF REPLAY','One member, one voice.',
      'The proof establishes group membership without naming the voter. The choice is public. A poll-specific tag lets the counter detect a repeat.',
      grid([['Choice','More time'],['Proof check','Passed'],['Decision','Counted']])+fine('Tag '+short(first.nullifier)+'  ·  No voter address in the proof')+fine('Stored Groth16 verification · Local digest matched'),'Try a repeat'],
    ['04   /   DUPLICATE CHECK','Second choice, same voter.',
      'The first voter generates another valid proof for the opposite choice. Both carry the same tag, so only the first ballot counts.',
      '<div class="row">'+metric('First · more time','Counted')+metric('Retry · keep window','Already counted',true)+'</div>'+fine('First '+short(first.nullifier)+'  =  Retry '+short(retry.nullifier)),'Change choice'],
    ['05   /   INTEGRITY CHECK','A changed vote stays out.',
      'This time the choice was edited after proof creation. The altered ballot fails the saved digest check here and fresh Groth16 verification in the local tests.',
      '<div class="row">'+metric('Original','More time')+metric('Edited','Keep window')+metric('Verdict','Rejected',true)+'</div>'+fine('The original response remains in the count.'),'View results'],
    ['06   /   CREATOR REPORT','Two of three want more time.',
      'Three synthetic voters weighed in. The report includes only counts. A creator could use this feedback to plan a future launch without collecting a wallet list.',
      grid([['Keep window',tally.keep],['Allow more time',tally.extend],['Unique votes',tally.votes]])+'<div class="bar"><b></b><b></b></div>'+fine('1 repeated vote ignored · 1 alteration rejected · no effect on STRAW5'),'Restart']
  ]
  function render(n) {
    const [label,title,explain,scene,next]=rows[n]
    for (const [id,s] of Object.entries({label,title,explain,next}))$(id).textContent=s
    $('scene').innerHTML=scene
    select.forEach((button,i)=>button.setAttribute('aria-current',n===i))
    const file=$('file')
    file.removeAttribute('download')
    file.href=n?'./ballots.json':'./launch.json'
    file.textContent=n?'Inspect proofs ↗':'View snapshot ↗'
    if(n===5){
      file.href=URL.createObjectURL(new Blob([JSON.stringify({demo:true,...tally},null,2)],{type:'application/json'}))
      file.download='anonymous-demo-report.json'
      file.textContent='Export totals ↓'
    }
    $('next').disabled=false
    $('next').onclick=()=>render((n+1)%rows.length)
  }
  select.forEach((button,n)=>button.onclick=()=>render(n))
  render(0)
}
intro().catch(()=>{
  $('label').textContent='STOP'
  $('title').textContent='Evidence unavailable'
  $('explain').textContent='Use HTTPS or localhost. Both unmodified JSON files must be available.'
  select.forEach(b=>b.disabled=true)
})
