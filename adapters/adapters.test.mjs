import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { previewInvoiceAsset } from './four.mjs';
import { checkPortal } from './flap.mjs';

const fixture = JSON.parse(readFileSync(new URL('four.fixture.json', import.meta.url), 'utf8'));
const { token, helper } = fixture.invoicePreview.asset;
const reply = fixture.simulatedResponse;
const word = n => BigInt(n).toString(16).padStart(64, '0');
function update(raw, index, n) {
  const start = 2 + 64 * index;
  return raw.slice(0, start) + word(n) + raw.slice(start + 64);
}
function preview(raw) {
  return previewInvoiceAsset({ token, helper, read: async method =>
    method === 'eth_chainId' ? '0x61' : raw });
}

test('Four V2 invoice preview sends a token address only', async () => {
  const calls = [];
  const asset = await previewInvoiceAsset({
    token, helper, invoice: { amount: 9, memo: 'private' },
    read: async (method, params) => {
      calls.push({ method, params });
      return method === 'eth_chainId' ? '0x61' : reply;
    },
  });
  assert.deepEqual(calls, [
    { method: 'eth_chainId', params: [] },
    { method: 'eth_call', params: [{ to: helper, data: '0x1f69565f' + word(token) }, 'latest'] },
  ]);
  assert.deepEqual(asset, fixture.invoicePreview.asset);
  assert.equal(asset.quoteAsset, 'tBNB');
  assert.equal(asset.displayOnly, true);
});

test('Four V1 migrated pair displays the BEP20 quote asset', async () => {
  const quote = '0x' + 'ab'.repeat(20);
  const result = await preview(update(update(update(reply, 0, 1), 2, quote), 11, 1));
  assert.equal(result.quoteAsset, quote);
  assert.equal(result.version, 1);
  assert.equal(result.liquidityAdded, true);
});

test('Four refuses chain 56 before reading the token', async () => {
  const methods = [];
  await assert.rejects(previewInvoiceAsset({ token, helper, read: async method => {
    methods.push(method);
    return '0x38';
  } }), /chain 97/);
  assert.deepEqual(methods, ['eth_chainId']);
});

test('Four refuses invalid or zero inputs before any RPC', async () => {
  for (const invalid of ['0x' + '00'.repeat(20), '0x123', null, '0x' + 'xx'.repeat(20)]) {
    await assert.rejects(previewInvoiceAsset({ token: invalid, helper }), /Invalid address/);
    await assert.rejects(previewInvoiceAsset({ token, helper: invalid }), /Invalid address/);
  }
});

test('Four rejects empty, truncated and overlong ABI payloads', async () => {
  for (const raw of ['0x', null, reply.slice(0, -2), reply + word(0)]) {
    await assert.rejects(preview(raw), /12 ABI words/);
  }
});

test('Four rejects inconsistent Helper3 metadata', async () => {
  await assert.rejects(preview(update(reply, 0, 3)), /version/);
  await assert.rejects(preview(update(reply, 1, 0)), /Invalid address/);
  await assert.rejects(preview(update(reply, 2, 1n << 160n)), /padding/);
  await assert.rejects(preview(update(reply, 11, 2)), /liquidityAdded/);
});

function fakeRPC({ id = '0x61', size = 2787, divergent = false } = {}) {
  return async (url, calls) => calls.map(([method, params]) => {
    const alternate = url.includes('prebsc');
    if (method === 'eth_chainId') return id;
    if (method === 'eth_getBlockByNumber') {
      if (params[0] === 'finalized') return { number: alternate ? '0x12' : '0x11' };
      assert.deepEqual(params, ['0x11', false]);
      return { number: '0x11', timestamp: '0x1', hash: '0x' + word(divergent && alternate ? 2 : 1) };
    }
    assert.equal(params.at(-1), '0x11');
    if (method === 'eth_getStorageAt') return '0x' + word(5);
    if (method === 'eth_getCode') return params[0].endsWith('05') ? '0x60' : '0x' + '60'.repeat(size);
    if (method === 'eth_call') {
      assert.equal(params[0].data, '0x54fd4d50');
      return '0x' + word(32) + word(6) + Buffer.from('v1.3.0').toString('hex').padEnd(64, '0');
    }
    assert.fail('Unexpected method');
  });
}
test('Flap pins all reads to the lowest finalized height', async () => {
  const result = await checkPortal(fakeRPC());
  assert.equal(result.block, 17);
  assert.equal(result.proxy.bytes, 2787);
  assert.equal(result.implementation.bytes, 1);
  assert.equal(result.version, 'v1.3.0');
  assert.equal(result.txHash, null);
});
test('Flap rejects mainnet', async () => {
  await assert.rejects(checkPortal(fakeRPC({ id: '0x38' })), /chain 97/);
});
test('Flap rejects missing code and a different runtime size', async () => {
  await assert.rejects(checkPortal(fakeRPC({ size: 0 })), /invalid code/);
  await assert.rejects(checkPortal(fakeRPC({ size: 2882 })), /runtime size/);
});
test('Flap rejects different block hashes', async () => {
  await assert.rejects(checkPortal(fakeRPC({ divergent: true })), /disagreement/);
});
