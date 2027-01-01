import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('the public BscScan input reproduces the single MIT file and the deployment settings', () => {
  const input = JSON.parse(read('docs/ShieldedInvoiceAnchor.standard.json'));
  const source = 'contracts/ShieldedInvoiceAnchor.sol';
  assert.equal(input.language, 'Solidity');
  assert.deepEqual(input.sources, {[source]:{content:read(source)}});
  assert.equal(input.settings.evmVersion, 'paris');
  assert.deepEqual(input.settings.optimizer, {enabled:true, runs:200});
  assert.equal(input.settings.metadata.bytecodeHash, 'none');
});

test('the verified contract and the testnet chapter are linked from the recording', () => {
  const proof = JSON.parse(read('evidence/anchor-testnet.json'));
  const url = proof.contractUrl.split('#')[0].toLowerCase() + '#code';
  assert.equal(proof.chainId, 97);
  for (const file of ['video/index.html', 'docs/TESTNET.md', 'README.md', 'review/cases.js']) {
    assert(read(file).toLowerCase().includes(url), file);
  }
  const page = read('video/index.html');
  assert(page.includes('data-start="110"'));
  assert(page.includes('../review/index.html#testnet'));
  assert(read('video/player.js').includes('testnet'));
});
