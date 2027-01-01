import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { checkLocal, compareLive } from '../scripts/check-deployment.mjs';

const root = new URL('../', import.meta.url);
const saved = JSON.parse(readFileSync(new URL('evidence/anchor-testnet.json', root)));
const artifact = new URL('out/ShieldedInvoiceAnchor.sol/ShieldedInvoiceAnchor.json', root);

test('allow a later read height but reject changes to the recorded deployment or result', () => {
  const later = { ...saved, finalized: saved.finalized + 100 };
  compareLive(later);
  for (const key of ['contract', 'deployment', 'anchor', 'anchoredAtUTC', 'receiptHash', 'runtime']) {
    assert.throws(() => compareLive({ ...later, [key]: null }), /Unexpected live field/);
  }
});

test('a stale source or changed compiler setting fails before any network request', () => {
  const source = 'contracts/ShieldedInvoiceAnchor.sol';
  const metadata = {
    compiler: { version: '0.8.28+commit.7893614a' },
    settings: {}, sources: { [source]: { keccak256: '0x00' } },
  };
  assert.throws(() => checkLocal({ metadata }), /Stale compiler output/);
  let build;
  try { build = JSON.parse(readFileSync(artifact)); }
  catch (e) { if (e.code === 'ENOENT') return; throw e; }
  assert.equal(checkLocal(build).runtimeBytes, 433);
  build.metadata.settings.optimizer.runs++;
  assert.throws(() => checkLocal(build), assert.AssertionError);
});

test('the CLI rejects unknown options without trying to verify a deployment', () => {
  const result = spawnSync(process.execPath, ['scripts/check-deployment.mjs', '--unknown'],
    { cwd: root, encoding: 'utf8', timeout: 30000 });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage:/);
  assert.equal(result.stdout, '');
});
