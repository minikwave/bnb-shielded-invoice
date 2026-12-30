import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const fixture = '0x000000000000000000000000000000000000dEaD';
const selector = '0xa42ee793'; // launcherFactoryMultiplier(address)
const calldata = selector + fixture.slice(2).toLowerCase().padStart(64, '0');

export function decodeMultiplier(raw) {
  assert.match(raw, /^0x[0-9a-f]{128}$/i);
  const enabled = BigInt(raw.slice(0, 66));
  const multiplier = BigInt('0x' + raw.slice(66));
  assert.ok(enabled <= 1n && multiplier <= 10000n, 'Invalid factory state');
  return { enabled: enabled === 1n, multiplierBps: Number(multiplier) };
}

export async function checkFixture(current, previous, fetchImpl = fetch) {
  assert.equal(current.chainId, 97);
  assert.equal(current.allReadingsMatch, true);
  assert.equal(current.proxy.address, '0x000042108465206185A077Edc3F3fd2b49060000');
  assert.equal(new Set(current.endpoints.map(e => e.url)).size, 3);
  const tag = current.blockTag;
  const readings = await Promise.all(current.endpoints.map(async ({ url }) => {
    const calls = [
      ['eth_getBlockByNumber', [tag, false]],
      ['eth_getCode', [fixture, tag]],
      ['eth_call', [{ to: current.proxy.address, data: calldata }, tag]],
    ].map(([method, params], id) => ({ jsonrpc: '2.0', id, method, params }));
    const res = await fetchImpl(url, {
      method: 'POST', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(calls),
    });
    assert.ok(res.ok, 'RPC HTTP ' + res.status);
    const answers = await res.json();
    const [block, code, raw] = calls.map(({ id, method }) => {
      const reply = answers.find(a => a.id === id && a.jsonrpc === '2.0');
      assert.ok(reply?.result != null && !reply.error, 'RPC failed on ' + method);
      return reply.result;
    });
    assert.equal(block.hash, current.blockHash);
    assert.equal(block.number, tag);
    assert.match(code, /^0x(?:[0-9a-f]{2})*$/i);
    return { codeBytes: (code.length - 2) / 2, raw, ...decodeMultiplier(raw) };
  }));
  for (const row of readings) assert.deepEqual(row, readings[0], 'Factory RPC disagreement');
  return { portal: current, comparison: { priorBlock: previous.block,
    sameProxy: current.proxy.sha256 === previous.proxy.sha256,
    sameVersion: current.version === previous.version,
    sameImplementation: current.implementation.address === previous.implementation.address &&
      current.implementation.sha256 === previous.implementation.sha256 },
    factory: { roundId: 'dryrun-round-1', address: fixture, calldata, ...readings[0],
      matchingEndpoints: readings.length, mode: 'preview only' } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { checkPortal } = await import('../adapters/flap.mjs');
  const previous = JSON.parse(readFileSync(new URL('../adapters/flap.testnet.json', import.meta.url)));
  const report = await checkFixture(await checkPortal(), previous);
  mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../out/flap-fixture.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
  console.log('out/flap-fixture.json', report.portal.block, report.factory);
}
