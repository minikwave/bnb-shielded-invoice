import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { capture, replay, rpcUrl } from '../adapters/openfour-testnet.mjs';

const file = new URL('../evidence/openfour-testnet.json', import.meta.url);
const sample = JSON.parse(await readFile(new URL('../adapters/openfour.fixture.json', import.meta.url)));
const mode = process.argv[2] ?? '--replay';

async function read(method, params) {
  assert(['eth_chainId', 'eth_getBlockByNumber', 'eth_call'].includes(method));
  const response = await fetch(rpcUrl, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  assert(response.ok, 'RPC HTTP ' + response.status);
  const reply = await response.json();
  assert(reply.id === 1 && !reply.error && reply.result != null, method + ' failed');
  return reply.result;
}

if (mode === '--capture') {
  const record = await capture(sample, read);
  const out = new URL('../out/', import.meta.url);
  await mkdir(out, { recursive: true });
  await writeFile(new URL('openfour-testnet.json', out), JSON.stringify(record, null, 2) + '\n');
  console.log(record.verified);
} else {
  assert.equal(mode, '--replay', 'Use --replay or --capture');
  const record = JSON.parse(await readFile(file));
  assert.deepEqual(replay(record, sample), record.verified);
  console.log('Offline replay passed', record.verified);
}
