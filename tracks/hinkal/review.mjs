// Only public network identifiers. No key, RPC transports or wallet integration.
export const HINKAL='0x7cb60446d7635c68edf1c568cac74a1f98c1cfa4'
export const HELPER='0x22ec8949e47795e01a8e42d60f7681075071fd95'
export const TOKEN='0x55d398326f99059ff775485246999027b3197955'
export const SAMPLE='0x61e6c25a78b6dc80cd82e14cc18586feb175bb3d3c5e1816df420f23a2c08fb1'
export const HOSTS=['https://bsc-dataseed.binance.org','https://bsc-rpc.publicnode.com']
export const API='https://api.hinkal.io'
export const PATHS=['/supported-chains','/contract-addresses','/supported-tokens?chainId=56']
const hex=x=>typeof x==='string' && /^0x[a-f0-9]{64}$/.test(x)
const positive=x=>Number.isSafeInteger(x)&&x>0
const requireIt=(x,m)=>{if (!x) throw new Error(m)}
export function checkEvidence(e, target=SAMPLE) {
  requireIt(hex(target)&&e.tx===target,'Wrong reference')
  requireIt(Number.isFinite(Date.parse(e.at))&&e.mode==='public-observation','Missing provenance')
  requireIt(e.reads.length===3&&PATHS.every((p,i)=>{
    const r=e.reads[i]
    return r.url===API+p&&r.status===200&&r.success===true&&hex(r.sha256)
  }),'Hinkal information unavailable')
  requireIt(e.chain.chainId===56&&e.chain.name==='BNB Chain','Chain mismatch')
  requireIt(e.core===HINKAL&&e.helper===HELPER,'Unrecognized deployment')
  requireIt(e.token.chainId===56&&e.token.address===TOKEN&&e.token.symbol==='USDT'&&e.token.decimals===18,'Token mismatch')
  requireIt(e.providers.length===2,'Two sources required')
  for (const [i,v] of e.providers.entries()){
    requireIt(v.host===HOSTS[i]&&v.chain===56,'Unexpected RPC network')
    requireIt(v.tx===target&&v.to===HINKAL&&v.status===1&&positive(v.coreLogs)&&positive(v.logCount)&&v.coreLogs<=v.logCount,'No successful Hinkal call')
    requireIt(positive(v.block)&&hex(v.blockHash)&&v.included===true&&v.canonical===true&&
      positive(v.finalized)&&v.finalized>=v.block,'Unconfirmed block')
    requireIt(hex(v.codeBlock)&&positive(v.codeHeight)&&v.codeHeight<=v.finalized&&v.codeHeight>=v.block,'Wrong code height')
    requireIt(v.tokenSymbol==='USDT'&&v.decimals===18&&[HINKAL,HELPER,TOKEN].every((addr,j)=>{
      const k=v.code[j]
      return k?.address===addr&&positive(k.bytes)&&hex(k.sha256)
    }),'Deployment check failed')
  }
  const [a,b]=e.providers
  requireIt(['block','blockHash','codeBlock','codeHeight','coreLogs','logCount','status'].every(k=>a[k]===b[k])&&
    a.code.every((x,i)=>x.sha256===b.code[i].sha256&&x.bytes===b.code[i].bytes),'RPC disagreement')
  return {block:a.block,events:a.coreLogs,network:56,scope:'public-protocol-call',claim:'NO_PAYROLL_PROOF'}
}

const unit=10n**18n
export function atoms(s) {
  requireIt(typeof s==='string' && /^(?:0|[1-9]\d{0,6})(?:\.\d{1,18})?$/.test(s),'Use a positive decimal with up to 18 places')
  const [i,f='']=s.split('.')
  return BigInt(i)*unit+BigInt(f.padEnd(18,'0'))
}
export function decimal(n) {
  const abs=n<0n?-n:n
  const frac=String(abs%unit).padStart(18,'0').replace(/0+$/,'')
  return (n<0n?'-':'')+String(abs/unit)+(frac?'.'+frac:'')
}
// Unsendable fields follow the documented shielded-to-shielded transfer schema.
const recipient='DEMO_ONLY_RECIPIENT'
const nonce='DEMO_ONLY_NONCE'
export function plan(e,input) {
  checkEvidence(e)
  const amount=atoms(input.amount), budget=atoms(input.budget), reserve=atoms(input.reserve)
  requireIt(amount>0n&&reserve>0n,'Amount and reserve must be positive')
  const delta=budget-amount-reserve
  const state=delta<0n?'HOLD':'REHEARSE'
  const preview=delta<0n?null:{chainId:56,tokenAddresses:[TOKEN],amounts:[String(amount)],
    feeToken:TOKEN,recipientAddress:recipient,nonce}
  return {delta:decimal(delta),state,preview}
}
export function rehearse(e,input,scenario) {
  const {state,preview}=plan(e,input)
  if(state==='HOLD') return 'BUDGET_LOW'
  if(scenario==='idle') return 'NO_REPLY_TESTED'
  requireIt(['match','mismatch','timeout'].includes(scenario),'Unknown simulation')
  const ack=scenario==='timeout'?null:{success:true,nonce:scenario==='match'?nonce:'OTHER'}
  if (!ack) return 'NO_REPLY'
  if (!ack.success||ack.nonce!==preview.nonce) return 'WRONG_NONCE'
  return 'SIMULATED_MATCH'
}
// Whitelist fields to avoid leaking employer, employee, order or transaction details.
export function disclose(e,input,scenario) {
  const review=rehearse(e,input,scenario)
  return {schema:'relay-review/v1',network:56,asset:'USDT',review,
    mode:'local-rehearsal',payment:'NONE',referenceScope:'unrelated-public-example'}
}
