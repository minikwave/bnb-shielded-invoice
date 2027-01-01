'use strict'
const $=id=>document.getElementById(id)
const d=globalThis.evidence,D=globalThis.desk
const put=(id,value)=>$(id).textContent=value
const pressed=(id,yes)=>$(id).setAttribute('aria-pressed',String(yes))
const cases={base:'100',margin:'102',short:'103'}
const tabs=['budget','route','anchor','review']
let active='budget',report=null,version=0
const fmt=D.display
function x(n){return Math.min(100,Math.max(0,Number(n-100n*10n**18n)/3e16))+'%'}
function select(id){
  active=id
  for(const t of tabs){
    $('s-'+t).hidden=t!==active
    pressed(t,t===active)
  }
  if(id==='anchor')example(false)
}
function example(invalid){
  pressed('invalid',invalid);pressed('valid',!invalid)
  put('result',invalid?'Rejected · ZeroHash() · '+d.rehearsal.revert:'Accepted in eth_call · No state written')
}
function decision(status,title,help){
  $('decision').dataset.status=status
  put('status',title)
  put('explain',help)
}
async function update(){
  const stamp=++version,due=$('due').value
  report=null
  $('export').disabled=true
  for(const key of Object.keys(cases))pressed(key,cases[key]===due)
  for(const id of ['invoice','fingerprint','match','delta']) put(id,'—')
  $('pin').hidden=true
  try{
    const c=D.compare(d,due)
    const v=D.atomic(due)
    put('deltaLabel',c.difference<0n?'Below target by':'Minimum above target by')
    put('delta',fmt(c.difference<0n?-c.difference:c.difference))
    if(v>=100n*10n**18n&&v<=103n*10n**18n){
      $('pin').hidden=false
      $('pin').style.left=x(v)
    }
    if(c.status==='COVERED')decision(c.status,'Within the minimum','The quoted floor covered this invoice when captured.')
    if(c.status==='MARGIN')decision(c.status,'At risk','The estimate covered the invoice. The minimum fell short.')
    if(c.status==='SHORT')decision(c.status,'Budget short','Even the expected output fell below the amount due.')
    const next=await D.makeReport(d,due)
    if(stamp!==version)return
    report=next
    put('invoice',next.invoice);put('fingerprint',next.review)
    put('match',next.anchorSimulationMatches?'This matches the simulated record. No payment or anchor transaction exists.':'Custom amount. This local review differs from the simulated 100 USDC record.')
    $('export').disabled=false
  }catch(e){if(stamp===version)decision('INVALID','Review paused',e.message)}
}
async function start(){
  await D.audit(d)
  put('uri',d.uri)
  const {min,out}=D.compare(d,'100')
  put('floor',fmt(min));put('out',fmt(out))
  $('rail').style.setProperty('--floor',x(min));$('rail').style.setProperty('--out',x(out))
  for(const id of tabs)$(id).onclick=()=>select(id)
  for(const [id,value] of Object.entries(cases))$(id).onclick=()=>{$('due').value=value;select('route');update()}
  $('due').oninput=()=>{select('route');update()}
  $('valid').onclick=()=>example(false)
  $('invalid').onclick=()=>example(true)
  $('export').onclick=()=>{
    if(!report)return
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
    a.download='zec-review-unpaid.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }
  await update()
  $('warning').hidden=true
  $('app').hidden=false
}
start().catch(()=>put('warning','Evidence check failed. Use HTTPS or localhost with the original data.'))
