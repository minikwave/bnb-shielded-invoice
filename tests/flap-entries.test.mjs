import assert from 'node:assert/strict';
import test from 'node:test';
import { capture, check, matchTransfer } from '../scripts/flap-entries.mjs';
import { validate } from '../scripts/flap-window.mjs';

test('aggregate balances do not assert tickets, people or winners',()=>{
  const data=check();
  assert.equal(data.transferCount,12);
  assert.doesNotMatch(JSON.stringify(data),/0x[0-9a-f]{40}"/);
  for(const change of [r=>r.totalRaw='0',r=>r.successfulLauncherCalls--,r=>r.participationConfirmed=true,
    r=>r.outgoingTransfers++,r=>r.transferCount++,r=>r.thirdParty=false]) {
    const r=check();
    change(r);
    assert.throws(()=>check(r));
  }
});
test('direct successful call and matching receipt log are both necessary',()=>{
  const {straw5:d}=validate();
  const log={address:d.quoteToken,blockNumber:'0x'+d.block.toString(16),blockHash:'mock',transactionHash:'test',
    topics:['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef','mock',
      '0x'+d.launcher.slice(2).padStart(64,'0')],data:'0x'+BigInt(d.ticketPriceRaw).toString(16).padStart(64,'0'),logIndex:1};
  const receipt={...log,status:'0x1',to:d.launcher,logs:[log,{address:d.launcher}]};
  matchTransfer(log,receipt);
  for(const edit of [{status:'0x0'},{to:d.quoteToken},{logs:[log]},{blockHash:'other'}])
    assert.throws(()=>matchTransfer(log,{...receipt,...edit}));
});
test('network check precedes log queries',async()=>{
  await assert.rejects(capture(async()=>['0x38']),assert.AssertionError);
});
