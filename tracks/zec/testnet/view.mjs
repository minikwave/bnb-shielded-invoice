import {check,files} from './match.mjs'
const $=id=>document.getElementById(id)
const steps=['deposit','intent','credit','audit'],examples=['actual','wrong','less']
function select(ids,id){
  for(const k of ids)$(k).setAttribute('aria-pressed',String(k===id))
}
try {
  const records=await Promise.all(files.map(async path=>{
    const res=await fetch(path)
    if(!res.ok)throw new Error('Missing '+path)
    return res.json()
  }))
  check(records)
  for(const id of steps)$(id).onclick=()=>{
    select(steps,id)
    for(const k of steps)$('s-'+k).hidden=k!==id
  }
  for(const id of examples)$(id).onclick=()=>{
    select(examples,id)
    const copy=structuredClone(records), b=copy[3]
    if(id==='wrong') b.recipient=b.recipient.slice(0,-1)+'8'
    if(id==='less') b.amountRaw=String(BigInt(b.amountRaw)-1n)
    $('to').textContent=b.recipient.slice(0,8)+'…'+b.recipient.slice(-4)
    $('paid').textContent=b.amountRaw.slice(0,-6)+'.'+b.amountRaw.slice(-6)
    try {
      check(copy)
      $('result').textContent='Match · The credit agrees with the withdrawal and clears the quoted minimum.'
      $('result').className='result'
    }catch(e){
      $('result').textContent='Rejected · '+e.message+'. '+(id==='wrong'?'Compare the last digit with the NEAR memo.':'The amount still clears the minimum but differs by 0.000001.')
      $('result').className='result bad'
    }
  }
  $('save').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(Object.fromEntries(files.map((f,i)=>[f,records[i]])),null,2)],{type:'application/json'}))
    a.download='zec-counter-public-testnet.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
  $('actual').click()
  $('notice').hidden=true
  $('ready').hidden=false
}catch(e){$('notice').textContent='Records unavailable or inconsistent. Serve this folder over HTTP and check the original files. '+e.message}
