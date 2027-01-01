const $=id=>document.getElementById(id)
const d=globalThis.capture, checks=globalThis.routeChecks
const target=$('amount'), result=$('verdict')
function render(){
  try{
    const x=checks.compare(d,target.value)
    const delta=checks.display(x.difference<0n?-x.difference:x.difference)
    result.className=x.status==='COVERED'?'box':'box warn'
    result.textContent=({
      COVERED:'Within the saved minimum. Margin of '+delta+' USDC.',
      MARGIN:'The estimate covered the invoice, but its minimum fell short by '+delta+' USDC.',
      SHORT:'Above even the expected output. The minimum fell short by '+delta+' USDC.'
    })[x.status]+' No payment verified.'
  }catch(e){result.className='box warn';result.textContent='Stopped · '+e.message}
}
try{
  const {out,min,deadline}=checks.validate(d)
  $('floor').textContent=checks.display(min)+' USDC'
  $('expected').textContent='Expected '+checks.display(out)+' USDC · 1% tolerance'
  $('stamp').textContent='Recorded '+d.at.slice(0,19).replace('T',' ')+' UTC. Request deadline '+deadline.slice(11,19)+' UTC. Historical comparison only.'
  $('meta').textContent=['Chain 56 · USDC · 18 decimals',d.chain.contract,'Finalized block '+d.chain.block,d.chain.hash,
    '0.1 ZEC = 10,000,000 zatoshi','HTTP 201 · dry run · no deposit address'].join('\n')
  for(const [id,n] of [['exact',min],['over',min+1n],['short',out+1n]])$(id).onclick=()=>{target.value=checks.display(n);render()}
  target.oninput=render
  render()
}catch(e){$('floor').textContent='Unavailable';result.textContent=e.message}
try{
  const h=checks.catalogCheck(d,globalThis.catalogProof)
  $('banner').textContent='Listed in both catalogs · '+h.rows+' entries on chain 56 · 18 decimals'
  $('token').textContent=h.contract
  $('lists').textContent=globalThis.catalogProof.map(p=>[p.url,'HTTP '+p.http,'SHA-256',p.bodySHA256].join('\n')).join('\n\n')
}catch(e){$('banner').textContent='Unconfirmed · '+e.message}
