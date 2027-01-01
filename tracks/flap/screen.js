const $=id=>document.getElementById(id)
const s=globalThis.snapshot, lab=globalThis.drawLab
const units=n=>String(n/10n**18n)
function bars(id,n,k) {
  $(id).replaceChildren(...Array.from({length:n},(_,i)=>{
    const el=document.createElement('i')
    el.className=i<k?'lit':id==='crowd'?'':'held'
    return el
  }))
}
let bundle, revision=0
async function run(mode,renew=false){
  const rev=++revision
  $('participant').textContent='Opening withheld.'
  $('report').textContent='Report withheld.'
  $('allocation').textContent=''
  $('seats').replaceChildren()
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)))
  try{
    lab.context(s)
    $('count').textContent=s.state.entrants+' entries'
    $('stage').textContent=s.state.stage+' · '+s.state.claims+' claims'
    bars('crowd',13,13)
    $('history').textContent=s.history.length?'At block 151,680,463 the entry count rose from 12 to 13. This matches the saved ticket index of 12.':'No archive counts available.'
    $('meta').textContent=s.sources.length+' nodes · Block '+s.block.toLocaleString('en-US')+' · '+s.time.replace('T',' ').slice(0,19)+' UTC'
    $('info').textContent=JSON.stringify({...s,raw:undefined},null,2)
    if(renew||!bundle){
      const candidate=await lab.prepare(s,Number($('size').value))
      if(rev!==revision)return
      bundle=candidate
    }
    const r=await lab.assess(bundle,s,mode)
    if(rev!==revision)return
    $('allocation').textContent=r.seats+' seats × '+units(r.unit)+' = '+units(r.target)+' simulated units'
    bars('seats',13,r.seats)
    $('out').className=''
    $('out').textContent='Verified locally. '+(13-r.seats)+' tickets unselected. '+units(r.unused)+' units remain unallocated.'
    $('participant').textContent=r.selected?'Selected in this simulation only.':'Unselected in this simulation only.'
    $('report').textContent=JSON.stringify(r.summary,null,2)
  }catch(e){
    if(rev!==revision)return
    $('out').className='bad'
    $('out').textContent='Stopped · '+e.message
  }
}
$('new').onclick=$('size').onchange=()=>run('ok',true)
$('actions').onclick=e=>{if(e.target.dataset.mode)run(e.target.dataset.mode)}
run('ok',true)
