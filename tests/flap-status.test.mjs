import assert from 'node:assert/strict';
import test from 'node:test';
import { capture, check, missing } from '../scripts/flap-status.mjs';

test('registered launchers, unlinked tokens and DEX confirmations remain distinct', () => {
  const result = check();
  assert.equal(result.dex.length,3);
  assert.equal(result.reserved.length,2);
  assert.ok(result.unlinked.includes('STRAW5'));
  assert.equal(result.participationConfirmed,false);
  for (const mutate of [r=>r.dex[0].status=6, r=>r.reserved[0].codeBytes++,
    r=>r.unlinked.pop(), r=>r.participationConfirmed=true, r=>r.quoteEnabled.native=false]) {
    const data=check();
    mutate(data);
    assert.throws(()=>check(data));
  }
});
test('a generic revert or a different token cannot establish LaunchTokenNotFound', () => {
  const [{token},other]=check().reserved;
  const data='0x9bb6bf4a'+token.slice(2).padStart(64,'0');
  assert.equal(missing({code:3,data},token),'LaunchTokenNotFound');
  assert.throws(()=>missing({code:3,data},other.token));
  assert.throws(()=>missing({code:3,data:'0x'},token));
  assert.throws(()=>missing({code:-32000,data},token));
});
test('wrong network stops before historical RPC reads', async () => {
  await assert.rejects(capture(async () => ['0x38']),assert.AssertionError);
});
