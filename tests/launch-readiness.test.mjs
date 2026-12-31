import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { capture, validate } from '../scripts/launch-readiness.mjs';
import { buildCases } from '../scripts/build-review.mjs';

const read = name => JSON.parse(readFileSync(new URL('../evidence/'+name+'.json',import.meta.url)));
const record = () => read('launch-readiness');
test('three testnet observations match at the same finalized block',()=>{
  const r = record();
  assert.equal(validate(r),151657445);
  assert.equal(new Set(r.anchor.endpoints.map(e=>e.url)).size,3);
  assert.equal(r.calls.length,11);
  assert.ok(r.calls.every(c=>Object.keys(c).join(',')==='to,data'));
});

test('a different Core or a stale block prevents rendering',()=>{
  for (const change of [
    r=>r.calls[5].to=read('openfour-recheck').reference.core,
    r=>r.anchor.blockTag='latest',
    r=>r.anchor.chainId=56,
    r=>r.observations[2].hash='0x'+'f'.repeat(64),
    r=>r.observations.pop()
  ]) {
    const r = record();
    change(r);
    assert.throws(()=>buildCases(name=>name==='launch-readiness'?r:read(name)),assert.AssertionError);
  }
});

test('even unanimous RPC replies fail on preset, lookup, code or factory drift',()=>{
  for (const change of [
    o=>o.results[4]='0x',
    o=>o.results[5]=o.results[5].slice(0,-1)+'1',
    o=>o.results[6]='0x'+'1'.padStart(64,'0')+'2710'.padStart(64,'0'),
    o=>o.results[7]='0x',
    o=>o.results[8]=o.results[9],
    o=>o.results[10]=o.results[9],
    o=>o.code.trade.bytes=0,
    o=>o.code.factory.bytes=0,
    o=>o.sentinelCode='0x00'
  ]) {
    const r = record();
    r.observations.forEach(change);
    assert.throws(()=>validate(r),assert.AssertionError);
  }
});

test('wrong chain stops live reads before any contract call',async()=>{
  await assert.rejects(capture(async (url,calls)=>{
    assert.match(url,/\.bnbchain\.org$/);
    assert.deepEqual(calls,[['eth_chainId',[]],['eth_getBlockByNumber',['finalized',false]]]);
    return ['0x38',{number:'0x1234'}];
  }),/Expected chain 97/);
});
