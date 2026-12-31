import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, amounts, validateMint } from '../scripts/straw-funding.mjs';

const load=()=>JSON.parse(readFileSync(new URL('../evidence/straw-funding.json',import.meta.url)));
test('all three reads agree and no ticket or approval persisted',()=>{
  const r=check();
  assert.equal(r.simulation.records.length,3);
  assert.equal(r.simulation.records[0].values.allowance,'500');
  assert.equal(r.simulation.records[0].values.reset,'0');
  assert.equal(r.access,'unconfirmed');
});
test('reject a substituted token, gate, close, count or attached amount',()=>{
  for (const [k,v] of Object.entries({token:'USD1',gate:'0x1',closesAt:'2027-01-02',calls:13,
      distinctSenders:11,perCallWei:'0',priceRaw:'500',claimWindowSeconds:0,onePerWalletInDescription:false})) {
    const r=load();
    r.history[k]=v;
    assert.throws(()=>check(r));
  }
});
test('reject a reported mint, real ticket or claim to access',()=>{
  const r=load();
  assert.throws(()=>check({...r,access:'open'}));
  for (const k of ['approval','ticket','mint','txHash'])
    assert.throws(()=>check({...r,submitted:{...r.submitted,[k]:true}}));
});
test('a different block, changed balance or incomplete endpoint set cannot pass',()=>{
  const r=load(), s=r.simulation, raw=s.records[0].raw;
  assert.throws(()=>amounts(raw,s.block+1));
  assert.throws(()=>amounts(raw.slice(0,-1)+'1',s.block));
  s.records.pop();
  assert.throws(()=>check(r));
});
test('a claimed mint must be a successful self-mint for the whole amount',()=>{
  const {history:h}=load(), hash=h.observedMint.thirdPartyTx, from='0x'+'1'.repeat(40);
  const w=n=>BigInt(n).toString(16).padStart(64,'0');
  const value=w(h.observedMint.amountRaw);
  const t={hash,to:h.token,from,value:'0x0',blockHash:'0x'+'a'.repeat(64),
    blockNumber:'0x'+h.observedMint.block.toString(16),input:'0x40c10f19'+w(from)+value};
  const l={address:h.token,topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
    '0x'+w(0),'0x'+w(from)],data:'0x'+value};
  const r={transactionHash:hash,blockHash:t.blockHash,blockNumber:t.blockNumber,status:'0x1',to:t.to,logs:[l]};
  assert.deepEqual(validateMint(t,r),h.observedMint);
  assert.throws(()=>validateMint({...t,value:'0x1'},r));
  assert.throws(()=>validateMint(t,{...r,status:'0x0'}));
  assert.throws(()=>validateMint(t,{...r,logs:[]}));
  assert.throws(()=>validateMint(t,{...r,logs:[{...l,data:'0x'+w(0)}]}));
});
