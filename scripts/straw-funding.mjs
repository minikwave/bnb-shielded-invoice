import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {batch} from '../adapters/flap.mjs';
import {creation, validate} from './flap-window.mjs';
import {matchTransfer} from './flap-entries.mjs';

const {rpc,straw5:draw} = validate();

const mintTx = '0x013dba508edded9434eb6ffab0211cddb266cf5f4d02d848ea0e35d7e0e1fb38';
const endpoints = ['https://bsc-testnet-dataseed.bnbchain.org','https://bsc-testnet.bnbchain.org'];
const sourcePath = 'contracts/StrawFundingCheck.sol';
const source = readFileSync(new URL('../'+sourcePath,import.meta.url),'utf8').replaceAll('\r\n','\n');
const digest = x => createHash('sha256').update(x).digest('hex');
const tag = n => '0x'+n.toString(16);
const word = n => BigInt(n).toString(16).padStart(64,'0');
const transfer = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const unit = 10n**18n;
const head = number => ['eth_getBlockByNumber',[number,false]];
const on97 = ['eth_chainId',[]];

function compile(solc) {
  assert.match(execFileSync(solc,['--version'],{encoding:'utf8'}),/0\.8\.28\+commit\.7893614a/);
  const settings={evmVersion:'paris',optimizer:{enabled:true,runs:200},metadata:{bytecodeHash:'none'},
    outputSelection:{'*':{'*':['evm.bytecode.object']}}};
  const input=JSON.stringify({language:'Solidity',sources:{[sourcePath]:{content:source}},settings});
  const result=JSON.parse(execFileSync(solc,['--standard-json'],{input,encoding:'utf8'}));
  const errors=result.errors?.filter(e=>e.severity==='error') ?? [];
  assert.equal(errors.length,0,errors[0]?.message);
  const code=result.contracts[sourcePath].StrawFundingCheck.evm.bytecode.object;
  assert.match(code,/^(?:[a-f0-9]{2})+$/);
  return '0x'+code;
}

export function amounts(raw,block) {
  assert.match(raw,/^0x[0-9a-f]{576}$/);
  const words=raw.slice(2).match(/.{64}/g).map(s=>BigInt('0x'+s));
  assert.deepEqual(words,[97n,BigInt(block),0n,0n,1000n*unit,6000n*unit,500n*unit,0n,6000n*unit]);
  const values=words.map(x=>(x/unit).toString());
  return {minted:values[4],allowance:values[6],reset:values[7],launcherBefore:values[5],launcherAfter:values[8]};
}

export async function simulation(solc) {
  const data=compile(solc);
  const [network,tip]=await batch(rpc,[on97,head('finalized')]);
  assert.equal(network,'0x61');
  const block=Number(tip.number);
  const reads=await Promise.allSettled([...endpoints,rpc].map(async endpoint=>{
    const [network,header]=await batch(endpoint,[on97,head(tip.number)]);
    assert.equal(network,'0x61');
    assert.equal(header.hash,tip.hash);
    assert.equal(header.number,tip.number);
    const res=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
      headers:{'content-type':'application/json'},
      body:JSON.stringify({jsonrpc:'2.0',id:1,method:'eth_call',params:[{data},tip.number]})});
    assert(res.ok);
    const reply=await res.json();
    assert.equal(reply.id,1);
    if(reply.error) throw new Error(String(reply.error.message).slice(0,130));
    return {endpoint,raw:reply.result,values:amounts(reply.result,block)};
  }));
  const records=reads.filter(x=>x.status==='fulfilled').map(x=>x.value);
  if(records.length<2) throw Error(reads.map(x=>x.reason?.message).join(' / '));
  for(const r of records) assert.equal(r.raw,records[0].raw);
  return {block,hash:tip.hash,utc:new Date(Number(tip.timestamp)*1000).toISOString(),
    sourceHash:digest(source),initHash:digest(Buffer.from(data.slice(2),'hex')),records};
}

const at=151668291;
const anchor='0x840be095eb9236c9c45a6db7a2c00d8c5052a706ca0cdba2b7a3fdac8ff0503b';
const snapshot=new URL('../evidence/straw-funding.json',import.meta.url);
const read=calls=>batch(rpc,calls);
const text=raw=>Buffer.from(raw.slice(130,130+2*Number('0x'+raw.slice(66,130))),'hex').toString('utf8');
const view=(to,data)=>['eth_call',[{to,data},tag(at)]];
const tx=h=>['eth_getTransactionByHash',[h]];
const receipt=h=>['eth_getTransactionReceipt',[h]];
const all=async calls=>{
  const out=[];
  for(let i=0;i<calls.length;i+=6) out.push(...await read(calls.slice(i,i+6)));
  return out;
};

export function validateMint(t,r) {
  assert.equal(t.hash,mintTx);
  assert.equal(r.transactionHash,t.hash);
  assert.equal(r.blockHash,t.blockHash);
  assert.equal(r.blockNumber,t.blockNumber);
  assert.equal(Number(t.blockNumber),151667654);
  assert.equal(t.to,draw.quoteToken);
  assert.equal(t.value,'0x0');
  assert.equal(r.status,'0x1');
  assert.equal(r.to,draw.quoteToken);
  const amount=1000n*unit;
  assert.equal(t.input,'0x40c10f19'+word(t.from)+word(amount));
  const hits=r.logs.filter(l=>l.address===draw.quoteToken && l.topics[0]===transfer);
  assert.equal(hits.length,1);
  const [l]=hits;
  assert.deepEqual(l.topics,[transfer,'0x'+word(0),'0x'+word(t.from)]);
  assert.equal(BigInt(l.data),amount);
  return {thirdPartyTx:t.hash,block:Number(t.blockNumber),amountRaw:String(amount),attachedWei:'0'};
}

export async function history() {
  const [id,b,mint,minted,created,desc,token,symbol,scale]=await read([
    on97,head(tag(at)),tx(mintTx),receipt(mintTx),tx(draw.txHash),
    view(draw.launcher,'0x7284e416'),view(draw.quoteToken,'0x06fdde03'),
    view(draw.quoteToken,'0x95d89b41'),view(draw.quoteToken,'0x313ce567')]);
  assert.equal(id,'0x61');
  assert.equal(b.hash,anchor);
  assert.equal(b.number,tag(at));
  assert.equal(created.hash,draw.txHash);
  assert.equal(created.blockHash,draw.blockHash);
  const terms=creation(created.input,draw.factory);
  for(const [key,value] of Object.entries(terms)) assert.equal(value,draw[key]);
  const data=JSON.parse(text(desc));
  assert.equal(data.symbol,draw.symbol);
  assert.equal(data.quoteToken,draw.quoteToken);
  assert.match(data.summaryEn,/one ticket per wallet/i);
  const offset=10+2*(128+7*32); // claimWindow follows closesAt in the verified creation tuple
  const claimWindowSeconds=Number('0x'+created.input.slice(offset,offset+64));
  const entries=[];
  for(let from=draw.block;from<=at;from+=4500) {
    const filter={fromBlock:tag(from),toBlock:tag(Math.min(at,from+4499))};
    const [incoming,outgoing,launcher]=await read([
      ['eth_getLogs',[{...filter,address:draw.quoteToken,topics:[transfer,null,'0x'+word(draw.launcher)]}]],
      ['eth_getLogs',[{...filter,address:draw.quoteToken,topics:[transfer,'0x'+word(draw.launcher)]}]],
      ['eth_getLogs',[{...filter,address:draw.launcher}]]
    ]);
    assert.equal(outgoing.length,0);
    assert.deepEqual(launcher.map(l=>l.transactionHash).sort(),incoming.map(l=>l.transactionHash).sort());
    entries.push(...incoming);
  }
  assert.equal(entries.length,12);
  assert.equal(new Set(entries.map(e=>e.transactionHash)).size,entries.length);
  const transactions=await all(entries.map(l=>tx(l.transactionHash)));
  const receipts=await all(entries.map(l=>receipt(l.transactionHash)));
  for(const [i,t] of transactions.entries()) {
    const log=entries[i];
    matchTransfer(log,receipts[i]);
    assert.equal(t.hash,log.transactionHash);
    assert.equal(t.blockHash,log.blockHash);
    assert.equal(t.blockNumber,log.blockNumber);
    assert.equal(t.to,draw.launcher);
    assert.equal('0x'+word(t.from),log.topics[1]);
    assert.equal(BigInt(t.value),400000000000000n);
  }
  return {token:draw.quoteToken,name:text(token),symbol:text(symbol),decimals:Number(scale),
    launcher:draw.launcher,gate:terms.gate,onePerWalletInDescription:true,
    priceRaw:terms.ticketPriceRaw,seats:terms.seats,closesAt:terms.closesAt,claimWindowSeconds,
    observedMint:validateMint(mint,minted),calls:entries.length,
    distinctSenders:new Set(transactions.map(t=>t.from)).size,perCallWei:String(BigInt(transactions[0].value))};
}

export function check(report=JSON.parse(readFileSync(snapshot,'utf8'))) {
  assert.equal(report.schema,'straw-funding/v1');
  assert.equal(report.chainId,97);
  assert.equal(report.access,'unconfirmed');
  assert.deepEqual(report.submitted,{mint:false,approval:false,ticket:false,txHash:null});
  const s=report.simulation;
  assert.equal(s.block,at);
  assert.equal(s.hash,anchor);
  assert.equal(s.utc,'2026-12-31T10:23:39.000Z');
  assert.equal(s.sourceHash,digest(source));
  assert.equal(s.initHash,'fd3420f56b818609721d451c256819f2fdd2f05514432f4a60faefbd7592905e');
  assert.deepEqual(s.records.map(x=>x.endpoint),[...endpoints,rpc]);
  for(const result of s.records) {
    assert.equal(s.records[0].raw,result.raw);
    assert.deepEqual(result.values,amounts(result.raw,s.block));
  }
  assert.deepEqual(report.history,{
    token:draw.quoteToken,name:'USD',symbol:'USD',decimals:18,
    launcher:draw.launcher,gate:'0x'+'0'.repeat(40),onePerWalletInDescription:true,
    priceRaw:draw.ticketPriceRaw,seats:draw.seats,closesAt:draw.closesAt,claimWindowSeconds:600,
    observedMint:{thirdPartyTx:mintTx,block:151667654,amountRaw:String(1000n*unit),attachedWei:'0'},
    calls:12,distinctSenders:12,perCallWei:'400000000000000'
  });
  assert(Date.parse(s.utc)<Date.parse(report.history.closesAt));
  return report;
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const report=check();
  const mode=process.argv[2]??'--offline';
  if(mode==='--history') assert.deepEqual(await history(),report.history);
  else if(mode==='--simulate') {
    const fresh=await simulation(process.argv[3]??'solc');
    assert.equal(fresh.initHash,report.simulation.initHash);
    console.log('Temporary eth_call at block',fresh.block,'responses',fresh.records.length,fresh.records[0].values);
  } else assert.equal(mode,'--offline');
  console.log('Historical record',report.simulation.block,'BSC testnet. No ticket, no broadcast.');
}
