import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { observeLaunch, verifyLaunch } from '../adapters/openfour-launch.mjs';

const file = new URL('../evidence/openfour-launch.json', import.meta.url);
const mode = process.argv[2] ?? '--replay';
const allowed = new Set(['eth_chainId', 'eth_getTransactionReceipt', 'eth_getBlockByNumber',
  'eth_getStorageAt', 'eth_call']);
async function batch(queries) {
  const requests = queries.map(([method, ...params], i) => {
    assert(allowed.has(method));
    return { jsonrpc: '2.0', id: i + 1, method, params };
  });
  const response = await fetch('https://bsc-testnet-dataseed.bnbchain.org', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(requests),
  });
  assert(response.ok, 'HTTP ' + response.status);
  const replies = await response.json();
  return requests.map(({ id, method }) => {
    const reply = replies.find(r => r.id === id);
    assert(reply?.result != null && !reply.error, method + ' failed for request ' + id);
    return reply.result;
  });
}

if (mode === '--capture' || mode === '--live') {
  const record = await observeLaunch(batch);
  if (mode === '--capture') {
    const out = new URL('../out/', import.meta.url);
    await mkdir(out, { recursive:true });
    await writeFile(new URL('openfour-launch.json', out), JSON.stringify(record, null, 2) + '\n');
  }
  console.log(record.finalized, record.verified);
} else {
  assert.equal(mode, '--replay', 'Use --replay, --live or --capture');
  const record = JSON.parse(await readFile(file));
  assert.deepEqual(verifyLaunch(record), record.verified);
  console.log('Offline replay passed', record.verified);
}
