// Historical public views only. A launcher registration is not a token registration.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { batch } from '../adapters/flap.mjs';
import { validate } from './flap-window.mjs';

const f = validate();
const events = [f.shld, ...f.launches];
const { portal, rpc } = f;
const block = 151663417;
const blockHash = '0xe99a9f49190abfa7b3380b1ce228e73aa5d588d6ceb437b432c62f3ebbe66b4e';
const fromBlock = f.range.fromBlock;
const tag = n => '0x'+n.toString(16);
const arg = t => t.slice(2).padStart(64,'0');
const lock = '0x651864ac251162f944e07169d8a72d9ca844dbf785ceef3e5366cda1a685161d';
const direct = '0x1cd955dcdd7a83382ee57896bcbc339565a84f9c8a35d2f70cf6c797bcce3aad';
const call = data => ['eth_call', [{ to: portal, data }, tag(block)]];
const tokenView = t => call('0xbdaa780a'+arg(t));
function addr(raw,i) {
  const word = raw.slice(2+i*64,66+i*64);
  assert.match(word,/^0{24}[0-9a-f]{40}$/);
  return '0x'+word.slice(24);
}
export function missing(error, token) {
  assert.equal(error.code,3);
  assert.equal(error.data,'0x9bb6bf4a'+arg(token)); // LaunchTokenNotFound(address)
  return 'LaunchTokenNotFound';
}

async function inspectReserved({symbol,token}) {
  const [method, params] = tokenView(token);
  const response = await fetch(rpc, { method:'POST', redirect:'error', credentials:'omit',
    signal:AbortSignal.timeout(15000), headers:{'content-type':'application/json'},
    body:JSON.stringify({id:1,jsonrpc:'2.0',method,params}) });
  assert.ok(response.ok);
  const reply = await response.json();
  assert.equal(reply.id,1);
  assert.equal(reply.jsonrpc,'2.0');
  assert.equal(reply.result,undefined);
  return {symbol,token,codeBytes:0,result:missing(reply.error,token)};
}

export async function capture(run = batch) {
  const reads = list => run(rpc,list);
  const [chain] = await reads([['eth_chainId',[]]]);
  assert.equal(chain,'0x61');
  const [head,logs,...receipts] = await reads([
    ['eth_getBlockByNumber',[tag(block),false]],
    ['eth_getLogs',[{address:portal,topics:[direct],fromBlock:tag(fromBlock),toBlock:tag(block)}]],
    ...events.map(e=>['eth_getTransactionReceipt',[e.txHash]])]);
  assert.equal(head.hash,blockHash);
  assert.equal(head.number,tag(block));
  assert.equal(logs.length,3);
  const locks = [];
  for (const [i,r] of receipts.entries()) {
    const e = events[i];
    assert.equal(r.transactionHash,e.txHash);
    assert.equal(r.blockHash,e.blockHash);
    assert.equal(r.status,'0x1');
    for (const log of r.logs.filter(l=>l.address===portal.toLowerCase() && l.topics[0]===lock)) {
      assert.equal(addr(log.data,0),e.launcher);
      locks.push({symbol:e.symbol,token:addr(log.data,2)});
    }
  }
  assert.deepEqual(locks.map(e=>e.symbol),['SHLD','JJJJ']);
  const txs = await reads(logs.map(l=>['eth_getTransactionByHash',[l.transactionHash]]));
  const links = logs.map((l,i)=>{
    const tx = txs[i];
    assert.equal(tx.hash,l.transactionHash);
    assert.equal(tx.blockHash,l.blockHash);
    assert.equal(l.address,portal.toLowerCase());
    assert.deepEqual(l.topics,[direct]);
    assert.ok(!l.removed);
    assert.equal(l.data.slice(194,258),'3e20dbb3c6d6fa5852f247ce93b3abfcd3e813b5551d12fd2d16426e3734a395');
    const e = events.find(e=>e.launcher===tx.to);
    assert.ok(e && e.block<=Number(l.blockNumber));
    return {symbol:e.symbol,token:addr(l.data,0),block:Number(l.blockNumber),txHash:tx.hash};
  });
  const [native,testUSD,...codes] = await reads([
    ...[f.shld,f.straw5].map(e=>call('0x709774c0'+'0'.repeat(64)+arg(e.quoteToken))),
    ...locks.map(e=>['eth_getCode',[e.token,tag(block)]])]);
  assert.deepEqual(codes,['0x','0x']);
  const reserved = await Promise.all(locks.map(inspectReserved));
  const states = await reads([...links.map(l=>tokenView(l.token)),
    ...links.map(l=>call('0xc4ef2b59'+arg(l.token)))]);
  const dex = links.map((e,i)=>{
    const raw = states[i], allocation = states[i+links.length];
    assert.equal(Number(raw.slice(0,66)),32);
    assert.equal(addr(raw,6),f.straw5.quoteToken);
    assert.match(allocation,/^0x[0-9a-f]{192}$/);
    const poolQuote=BigInt('0x'+allocation.slice(130)).toString();
    return {...e,status:Number('0x'+raw.slice(450,514)),pool:addr(raw,10),poolQuote};
  });
  const unlinked = events.map(e=>e.symbol).filter(s=>![...dex,...reserved].some(e=>e.symbol===s));
  const enabled = raw => Number(raw.slice(0,66))===1;
  return check({schema:'flap-status/v1',chainId:97,rpc,portal,block,blockHash,
    blockTime:new Date(Number(head.timestamp)*1000).toISOString(),fromBlock,reserved,unlinked,dex,
    quoteEnabled:{native:enabled(native),testUSD:enabled(testUSD)},participationConfirmed:false,txHash:null,
    source:'https://docs.flap.sh/en/flap/v2/developers/pool-launch/build-an-indexer'});
}

export function check(data = JSON.parse(readFileSync(new URL('../evidence/flap-status.json',import.meta.url)))) {
  assert.equal(data.schema,'flap-status/v1');
  assert.equal(data.chainId,97);
  assert.equal(data.block,block);
  assert.equal(data.blockHash,blockHash);
  assert.equal(data.fromBlock,fromBlock);
  assert.equal(data.blockTime,'2026-12-31T09:47:02.000Z');
  assert.equal(data.portal,portal);
  assert.equal(data.rpc,rpc);
  assert.equal(data.txHash,null);
  assert.equal(data.participationConfirmed,false);
  assert.deepEqual(data.unlinked,['FEW','STRAW5']);
  assert.deepEqual(data.quoteEnabled,{native:true,testUSD:true});
  assert.deepEqual(data.reserved,[
    {symbol:'SHLD',token:'0x5398fa242f6ef0fea878b176c80536921cd87777',codeBytes:0,result:'LaunchTokenNotFound'},
    {symbol:'JJJJ',token:'0xe09ba0eb0059b9adf4e6971c154cac31dc547777',codeBytes:0,result:'LaunchTokenNotFound'},
  ]);
  assert.deepEqual(data.dex.map(e=>e.symbol),['STRAW1','STRAW2','SEEN']);
  for (const e of data.dex) {
    assert.equal(e.status,4);
    assert.match(e.pool,/^0x[0-9a-f]{40}$/);
    assert.match(e.token,/^0x[0-9a-f]{36}7777$/);
    assert.match(e.txHash,/^0x[0-9a-f]{64}$/);
    const creation=events.find(l=>l.symbol===e.symbol);
    assert.ok(e.block>=creation.block && e.block<=block);
    assert.equal(e.poolQuote,creation.targetRaise);
  }
  return data;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  console.log(JSON.stringify(process.argv[2]==='--replay' ? await capture() : check(),null,2));
}
