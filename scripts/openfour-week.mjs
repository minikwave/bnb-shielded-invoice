import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { batch } from '../adapters/flap.mjs';

const load = name => JSON.parse(readFileSync(new URL('../evidence/'+name+'.json', import.meta.url)));
const { official, event } = load('openfour-launch');
const source = () => load('openfour-week');
const hex = n => '0x'+n.toString(16);
const meta = b => ({number:Number(b.number), hash:b.hash, utc:new Date(Number(b.timestamp)*1000).toISOString()});

export function check(record=source()) {
  assert.equal(record.schema,'openfour-week/v1');
  assert.equal(record.rpc,'https://bsc-testnet-rpc.publicnode.com');
  assert.equal(record.chainId,97);
  assert.equal(record.core,official.core);
  assert.equal(record.registry,official.registry);
  assert.deepEqual(record.addresses,[official.core,event.emitter]);
  assert.equal(record.topic,event.topic);
  assert.equal(record.from,150312468);
  assert.equal(record.to,151667467);
  assert.deepEqual(record.head,{number:151667467,hash:'0xfcd6490fa5c8370612b12fa7a0f9cb67f9897feb1349ffbaac5e2765d9da2bb7',utc:'2026-12-31T10:17:27.000Z'});
  assert.deepEqual(record.control,{block:event.block,transaction:load('openfour-launch').reference.creationTx});
  assert.deepEqual(record.status,{pausedC:0,pausedR:0,more:{phase:3,remaining:'0',soldOut:1}});
  assert.equal(record.participationConfirmed,false);
  assert.equal(record.broadcast,false);
  assert.equal(record.intervals.length,155);
  let next=record.to;
  for (const [i,row] of record.intervals.entries()) {
    assert.equal(row.to,next);
    assert.equal(row.from,row.start.number);
    assert.equal(row.to-row.from+1,i<39?5000:10000);
    assert.deepEqual(row.events,[]);
    next=row.from-1;
  }
  assert.equal(next,record.from-1);
  assert.equal(createHash('sha256').update(JSON.stringify(record.intervals)).digest('hex'),
    'c63fbb2824b0239a27448286d727dc1591431ea9fb08adbf1c2c87f70a7683d3');
  return {blocks:record.to-record.from+1,intervals:record.intervals.length,matchingCreations:0,
    fromUTC:record.intervals.at(-1).start.utc,toUTC:record.head.utc,participationConfirmed:false};
}

export async function replay(run=batch) {
  const r=source();
  const summary=check(r);
  const read=calls=>run(r.rpc,calls);
  const block=n=>['eth_getBlockByNumber',[hex(n),false]];
  const logs=(a,b)=>['eth_getLogs',[{address:r.addresses,topics:[r.topic],fromBlock:hex(a),toBlock:hex(b)}]];
  const call=(to,data)=>['eth_call',[{to,data},hex(r.to)]];
  const [chain,head,positive]=await read([['eth_chainId',[]],block(r.to),logs(r.control.block,r.control.block)]);
  assert.equal(chain,'0x61');
  assert.deepEqual(meta(head),r.head);
  assert.ok(positive.some(l=>!l.removed && l.transactionHash===r.control.transaction &&
    l.address===event.emitter.toLowerCase() && l.topics[0]===r.topic && l.blockHash===event.blockHash));
  const [core,registry,cp,rp,phase,left,sold]=await read([
    call(r.registry,'0x7ba9413c'), call(r.core,'0x7b103999'),
    call(r.core,'0x5c975abb'), call(r.registry,'0x5c975abb'),
    ...['0xb1c9fe6e','0x13e4930d','0x2da5ea17'].map(selector=>call(event.fields.vault,selector))
  ]);
  assert.equal(BigInt(core),BigInt(r.core));
  assert.equal(BigInt(registry),BigInt(r.registry));
  assert.deepEqual({pausedC:Number(cp),pausedR:Number(rp),more:{phase:Number(phase),remaining:String(BigInt(left)),soldOut:Number(sold)}},r.status);
  for (const row of r.intervals) {
    const [events,start]=await read([logs(row.from,row.to),block(row.from)]);
    assert.deepEqual(meta(start),row.start);
    assert.deepEqual(events,row.events);
  }
  return summary;
}

// Refresh only a recent tail. No sale is treated as open solely from a creation event.
export async function latest(run=batch) {
  const r=source();
  check(r);
  const read=calls=>run(r.rpc,calls);
  const get=n=>['eth_getBlockByNumber',[n,false]];
  const logs=(a,b)=>['eth_getLogs',[{address:r.addresses,topics:[r.topic],fromBlock:hex(a),toBlock:hex(b)}]];
  const [chain,head,anchor,control]=await read([['eth_chainId',[]],get('finalized'),get(hex(r.to)),logs(r.control.block,r.control.block)]);
  assert.equal(chain,'0x61');
  assert.deepEqual(meta(anchor),r.head);
  assert.ok(control.some(l=>l.removed===false && l.transactionHash===r.control.transaction &&
    l.address===event.emitter.toLowerCase() && l.topics[0]===r.topic && l.blockHash===event.blockHash));
  const end=Number(head.number);
  assert(Number.isSafeInteger(end) && end>r.to);
  const first=Math.max(end-99999,r.to+1);
  const matches=[];
  for(let from=first;from<=end;from+=5000) {
    const to=Math.min(from+4999,end);
    const [events]=await read([logs(from,to)]);
    for(const log of events) {
      assert(log.removed===false && r.addresses.some(a=>a.toLowerCase()===log.address));
      assert.equal(log.topics[0],r.topic);
      assert(Number(log.blockNumber)>=from && Number(log.blockNumber)<=to);
      assert.match(log.transactionHash,/^0x[0-9a-f]{64}$/);
      matches.push({core:log.address,block:Number(log.blockNumber),tx:log.transactionHash});
    }
  }
  const [confirmed]=await read([get(head.number)]);
  assert.equal(head.hash,confirmed.hash);
  return {chainId:97,from:first,to:meta(head),blocks:end-first+1,gapBefore:first-r.to-1,
    addresses:r.addresses,topic:r.topic,control:r.control,matches,participationConfirmed:false,broadcast:false};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const mode=process.argv[2]??'--offline';
  assert(['--latest','--replay','--offline'].includes(mode));
  console.log(JSON.stringify(mode==='--latest'?await latest():mode==='--replay'?await replay():check(),null,2));
}
