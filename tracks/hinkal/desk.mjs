import {checkEvidence, plan, rehearse, disclose} from './review.mjs'
const $=id=>document.getElementById(id)
const buttons=['proof','tight','mismatch','match','share']
const fields=['amount','budget','reserve']
const input=()=>Object.fromEntries(fields.map(k=>[k,$(k).value]))
const sample={amount:'420',budget:'425',reserve:'1.50'}
const fill=x=>{for(const id of fields) $(id).value=x[id]}
let e,scenario='idle',preset=false
for(let i=0;i<33;i++){
  const path=document.createElementNS('http://www.w3.org/2000/svg','ellipse')
  for(const [k,v] of Object.entries({cx:180,cy:102,rx:104,ry:26+i,fill:'none',stroke:i%3?'#b6a4ff':'#e2fa8d','stroke-width':.85,transform:'rotate('+(i*3-78)+' 180 102)'}))path.setAttribute(k,v)
  $('weave').append(path)
}
function show(tone,kind,title,summary,rows,action){
  $('kind').textContent=kind
  $('title').textContent=title
  $('kind').parentNode.dataset.tone=tone
  $('summary').textContent=summary
  $('checks').replaceChildren()
  for(const [k,v] of rows){
    const row=document.createElement('div'),term=document.createElement('dt'),val=document.createElement('dd')
    term.textContent=k
    val.textContent=v
    row.append(term,val)
    $('checks').append(row)
  }
  $('action').replaceChildren(action)
}
function update(view,clicked=false){
  for (const id of buttons) $(id).setAttribute('aria-pressed',String(id===view))
  let p
  try{
    p=plan(e,input())
    $('delta').textContent=p.delta+' USDT'
    $('delta').className=p.state==='HOLD'?'warn':''
  }catch{
    $('delta').textContent='—'
    show('hold','Input check','Check the amounts','Enter a positive net amount and reserve. Each value accepts up to seven digits before the decimal point and 18 after it.',[],'Use the reset button to load the example.')
    return
  }
  if(view==='proof'){
    const a=checkEvidence(e)
    const link=document.createElement('a')
    link.href='https://bscscan.com/tx/'+e.tx
    link.textContent='Inspect third-party example on BscScan ↗'
    link.rel='noreferrer'
    link.target='_blank'
    show('','01 · Public evidence','Two nodes agree',
      'This historical BNB Chain call belongs to a third party. It shows Hinkal activity. It cannot identify our sample employee or prove payroll.',
      [['Hinkal API','Chain, contracts, token'],['Core contract',e.core.slice(0,9)+'…'+e.core.slice(-6)],
      ['Bytecode agrees','Core, helper, USDT'],['Finalized block',a.block.toLocaleString('en-US')+' · '+a.events+' core logs']],link)
  }else if(view==='share'){
    const report=disclose(e,input(),scenario)
    const save=document.createElement('button')
    save.textContent='Download redacted JSON ↓'
    save.onclick=()=>{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}))
      a.download='relay-review.json'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),3000)
    }
    show('','04 · Selective disclosure','Decision only',
      'Send a reviewer the outcome without a salary, name, address or transaction hash. The unsigned report cannot serve as proof of payment.',
      [['Check result',report.review],['Network & asset','BNB Chain · USDT'],['Mode','Local rehearsal'],['Payment',report.payment]],save)
  }else if(p.state==='HOLD'){
    show('hold','02 · Budget control','Reserve shortfall',
      'Net pay fits only if the available budget also covers your reserve. No transfer preview is built while the request exceeds this limit.',
      [['Available budget',input().budget+' USDT'],['Net pay',input().amount+' USDT'],['Local reserve',input().reserve+' USDT'],
      ['Shortfall',p.delta.slice(1)+' USDT']],preset?'Choose Matching reply to restore the example and rehearse a successful response.':'Raise the budget to include the fee reserve or reset the example.')
  }else if(view==='mismatch'||view==='match'){
    const ok=rehearse(e,input(),scenario)==='SIMULATED_MATCH'
    show(ok?'pass':'hold','03 · Mock relay check',ok?'Reply matched':'Reply rejected',
      ok?'The simulated response echoes this request’s identifier. The preview has no session or signature. The payroll remains unpaid.':
      'A successful response for another request must never mark this payroll complete. The local test swaps the echoed request identifier.',
      [['Transfer model','Shielded → shielded'],['Mock response','Success'],['Nonce check',ok?'Matches':'Mismatch'],['Payment status','Unpaid']],
      ok?'Preview the private report to check exactly what a reviewer would see.':'Hold the request until the correct response arrives. Do not retry a real payment blindly.')
  }else{
    show('','Local preview · Hinkal','Shielded to shielded',
      'Plan one salary transfer between two private balances. Sample pay stays in this browser. No wallet connection or API session is needed.',
      [['Network','BNB Chain · 56'],['Fee token','USDT · 18 decimals'],['Net pay in base units',p.preview.amounts[0]],['API request','Unsigned · Held']],
      'Start with Mainnet evidence to see how we check Hinkal’s deployment before reviewing a payroll plan.')
  }
  if(clicked&&matchMedia('(max-width:915px)').matches)document.querySelector('.inspector').scrollIntoView({block:'start'})
}

function reset(){
  fill(sample)
  scenario='idle'
  preset=false
  update('start')
}

try{
  const r=await fetch('./evidence.json',{credentials:'omit'})
  if(!r.ok)throw Error()
  e=await r.json()
  checkEvidence(e)
  $('footer').textContent='Recorded '+e.at.slice(0,10)+' UTC  ·  3 Hinkal reads  ·  2 BNB Chain nodes'
  $('reset').onclick=reset
  for(const id of fields)$(id).oninput=()=>{scenario='idle';preset=false;update('start')}
  for(const id of buttons)$(id).onclick=()=>{
    if(id==='tight'){fill({...sample,budget:'421'});scenario='idle';preset=true}
    if(id==='mismatch'||id==='match'){
      if(preset){fill(sample);preset=false}
      scenario=id
    }
    update(id,true)
  }
  reset()
}catch{
  for(const id of [...fields,...buttons,'reset'])$(id).disabled=true
  $('footer').textContent='Evidence unavailable'
  show('hold','Check stopped','Missing evidence','The saved API and RPC observations could not be verified. This rehearsal stays disabled.',[],'Serve the app over HTTP with all evidence files present.')
}
