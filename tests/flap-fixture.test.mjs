import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkFixture, decodeMultiplier } from '../scripts/flap-fixture.mjs';

const archive = JSON.parse(readFileSync(new URL('../evidence/flap-fixture.json', import.meta.url)));
const { portal, factory } = archive;

test('Flap preview factory state decodes the archived ABI result and rejects invalid values', () => {
  assert.deepEqual(decodeMultiplier(factory.raw), { enabled: false, multiplierBps: 10000 });
  assert.throws(() => decodeMultiplier('0x'));
  assert.throws(() => decodeMultiplier('0x' + '0'.repeat(63) + '2' + '0'.repeat(64)));
  assert.throws(() => decodeMultiplier('0x' + '0'.repeat(124) + '2711'));
});

function replay(disagree = false) {
  return async (url, init) => {
    const calls = JSON.parse(init.body);
    assert.deepEqual(calls.map(c => c.method), ['eth_getBlockByNumber', 'eth_getCode', 'eth_call']);
    assert.equal(calls[0].params[0], portal.blockTag);
    assert.deepEqual(calls[1].params, [factory.address, portal.blockTag]);
    assert.deepEqual(calls[2].params, [{ to: portal.proxy.address, data: factory.calldata }, portal.blockTag]);
    const code = disagree && url === portal.endpoints[1].url ? '0xff' : '0x';
    const results = [{ number: portal.blockTag, hash: portal.blockHash }, code, factory.raw];
    return Response.json(results.map((result, id) => ({ jsonrpc: '2.0', id, result })).reverse());
  };
}

test('Flap testnet replay binds the view call to the portal block and tolerates shuffled RPC replies', async () => {
  const result = await checkFixture(portal, portal, replay());
  assert.deepEqual(result.factory, factory);
});

test('Flap fixture check rejects conflicting results', async () => {
  await assert.rejects(checkFixture(portal, portal, replay(true)), /Factory RPC disagreement/);
});
