import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, replay, latest } from '../scripts/openfour-week.mjs';

const load=()=>JSON.parse(readFileSync(new URL('../evidence/openfour-week.json',import.meta.url)));
test('counts each block once and keeps access unknown',()=>{
  const r=check();
  assert.equal(r.blocks,1355000);
  assert.equal(r.intervals,155);
  assert.equal(r.matchingCreations,0);
  assert.equal(r.participationConfirmed,false);
});
test('rejects missing coverage, changed hashes and additional events',()=>{
  for (const edit of [x=>x.intervals.pop(),x=>x.intervals[12].to++,x=>x.intervals[1].start.hash='0x00',x=>x.intervals[50].events.push({})]) {
    const r=load(); edit(r); assert.throws(()=>check(r));
  }
});
test('rejects a changed source, control, topic, inventory or unsupported participation claim',()=>{
  for (const edit of [x=>x.chainId=56,x=>x.addresses.pop(),x=>x.topic='0x00',x=>x.control.block++,x=>x.status.more.remaining='8',x=>x.participationConfirmed=true]) {
    const r=load(); edit(r); assert.throws(()=>check(r));
  }
});
test('an empty control response cannot establish absence of launches',async()=>{
  const head=load().head;
  await assert.rejects(replay(async()=>['0x61',{...head,timestamp:Date.parse(head.utc)/1000},[]]),{name:'AssertionError'});
});

test('a fresh creation is only a candidate and the previous sample is counted once',async()=>{
  const r=load(), control=JSON.parse(readFileSync(new URL('../evidence/openfour-launch.json',import.meta.url))).event;
  const head={...r.head,timestamp:Date.parse(r.head.utc)/1000};
  const tip={...head,number:r.to+5010,hash:'0x'+'3'.repeat(64)};
  const hit={removed:false,address:control.emitter.toLowerCase(),topics:[r.topic],blockHash:control.blockHash,transactionHash:r.control.transaction};
  const ranges=[];
  const out=await latest(async (url,calls)=>{
    assert.equal(url,r.rpc);
    if(calls.length===4) return ['0x61',tip,head,[hit]];
    if(calls[0][0]==='eth_getBlockByNumber') return [tip];
    const [{fromBlock,toBlock}]=calls[0][1];
    ranges.push([Number(fromBlock),Number(toBlock)]);
    return [ranges.length===2?[{...hit,blockNumber:toBlock,transactionHash:'0x'+'4'.repeat(64)}]:[]];
  });
  assert.deepEqual(ranges,[[r.to+1,r.to+5000],[r.to+5001,tip.number]]);
  assert.equal(out.matches.length,1);
  assert.equal(out.gapBefore,0);
  assert.equal(out.participationConfirmed,false);
  assert.equal(out.broadcast,false);
});
