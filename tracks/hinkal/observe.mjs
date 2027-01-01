import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {API,PATHS,HOSTS,SAMPLE,TOKEN,HINKAL,HELPER,checkEvidence} from './review.mjs'

const sha=x=>'0x'+createHash('sha256').update(x).digest('hex')
const opts=()=>({signal:AbortSignal.timeout(17000),credentials:'omit',redirect:'error'})
const methods=new Set(['eth_chainId','eth_getBlockByNumber','eth_getTransactionReceipt','eth_getCode','eth_call'])
async function read(path){
  const url=API+path
  const r=await fetch(url,opts()),body=await r.text()
  assert.equal(r.status,200)
  const data=JSON.parse(body)
  assert.equal(data.success,true)
  return [{url,status:r.status,success:data.success,sha256:sha(body)},data]
}

async function rpc(host,method,params=[]){
  assert(HOSTS.includes(host)&&methods.has(method))
  const r=await fetch(host,{...opts(),method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
  assert.equal(r.status,200)
  const result=await r.json()
  assert(result.id===1&&result.result!==null&&result.result!==undefined,host+' '+method+' unavailable')
  return result.result
}

async function confirm(host,tx,tag,finalized){
  const call=(m,p)=>rpc(host,m,p)
  const contractRead=data=>call('eth_call',[{to:TOKEN,data},tag])
  const [chain,receipt,tip]=await Promise.all([call('eth_chainId'),call('eth_getTransactionReceipt',[tx]),
    call('eth_getBlockByNumber',[tag,false])])
  const [block,symbol,decimals]=await Promise.all([call('eth_getBlockByNumber',[receipt.blockNumber,false]),
    contractRead('0x95d89b41'),contractRead('0x313ce567')])
  assert.equal(symbol,'0x'+'20'.padStart(64,'0')+'4'.padStart(64,'0')+'55534454'.padEnd(64,'0'))
  const code=await Promise.all([HINKAL,HELPER,TOKEN].map(async address=>{
    const hex=await call('eth_getCode',[address,tag])
    assert.match(hex,/^0x([0-9a-f]{2})+$/i)
    const bytes=Buffer.from(hex.slice(2),'hex')
    return {address,bytes:bytes.length,sha256:sha(bytes)}
  }))
  assert.equal(tip.number,tag)
  assert.equal(block.number,receipt.blockNumber)
  const coreLogs=receipt.logs.filter(l=>l.address.toLowerCase()===HINKAL&&l.transactionHash===tx&&
    l.blockHash===block.hash&&!l.removed).length
  return {host,chain:Number(chain),tx:receipt.transactionHash,to:receipt.to?.toLowerCase(),
    status:Number(receipt.status),block:Number(block.number),blockHash:block.hash,
    included:block.transactions[Number(receipt.transactionIndex)]===tx,
    canonical:block.hash===receipt.blockHash,logCount:receipt.logs.length,coreLogs,
    finalized,codeHeight:Number(tag),codeBlock:tip.hash,code,tokenSymbol:'USDT',decimals:Number(decimals)}
}

export async function observe(tx=SAMPLE) {
  assert.match(tx,/^0x[a-f0-9]{64}$/)
  const [[chains,contracts,tokens],tips]=await Promise.all([Promise.all(PATHS.map(read)),
    Promise.all(HOSTS.map(host=>rpc(host,'eth_getBlockByNumber',['finalized',false])))])
  const heights=tips.map(h=>Number(h.number))
  const tag='0x'+Math.min(...heights).toString(16)
  const chain=chains[1].chains.find(x=>x.chainId===56)
  const {hinkalAddress,hinkalHelperAddress}=contracts[1].addresses['56']
  const rows=tokens[1].tokens['56'].filter(t=>t.erc20TokenAddress.toLowerCase()===TOKEN)
  assert.equal(rows.length,1)
  const t=rows[0]
  const providers=await Promise.all(HOSTS.map((h,i)=>confirm(h,tx,tag,heights[i])))
  const e={at:new Date().toISOString(),mode:'public-observation',tx,reads:[chains[0],contracts[0],tokens[0]],
    chain:{chainId:chain.chainId,name:chain.name},core:hinkalAddress.toLowerCase(),helper:hinkalHelperAddress.toLowerCase(),
    token:{address:t.erc20TokenAddress.toLowerCase(),chainId:t.chainId,symbol:t.symbol,decimals:t.decimals},providers}
  checkEvidence(e,tx)
  return e
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [mode,id]=process.argv.slice(2)
  if(mode==='--record'&&!id){
    const e=await observe()
    await writeFile(new URL('evidence.json',import.meta.url),JSON.stringify(e,null,2)+'\n',{flag:'wx'})
    console.log(checkEvidence(e))
  }else if(mode==='--check'){
    const e=await observe(id)
    console.log(checkEvidence(e,id))
  }else console.log('Read-only usage: node observe.mjs --check [public-tx-hash]')
}
