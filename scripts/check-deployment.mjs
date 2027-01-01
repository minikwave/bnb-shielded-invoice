// Compare the local compilation to the published sample. Only --live queries chain 97.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { keccak256, stringToHex } from 'viem';
import { example } from './invoice.mjs';
import { describeCode } from '../adapters/flap.mjs';
import { publicAnchor } from './public-anchor.mjs';
import { verifyTestnetAnchor } from './verify-testnet-anchor.mjs';

const text = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const json = path => JSON.parse(text(path));
const name = 'ShieldedInvoiceAnchor';
const source = 'contracts/' + name + '.sol';
const saved = json('evidence/anchor-testnet.json');
const input = json('docs/' + name + '.standard.json');

export function checkLocal(artifact, record = saved) {
  const contents = text(source);
  assert.equal(record.chainId, 97);
  assert.deepEqual(input.sources, { [source]: { content: contents } });
  const { compiler, settings, sources } = artifact.metadata;
  assert.equal(compiler.version, '0.8.28+commit.7893614a');
  assert.equal(sources[source].keccak256, keccak256(stringToHex(contents)), 'Stale compiler output');
  for (const config of [settings, input.settings]) {
    assert.equal(config.evmVersion, 'paris');
    assert.equal(config.metadata.bytecodeHash, 'none');
    assert.deepEqual(config.optimizer, { enabled: true, runs: 200 });
  }
  publicAnchor(record);
  const { receiptHash, criteriaHash } = example();
  assert.equal(receiptHash, record.receiptHash, 'Use the shipped report/dryrun.receipt.json');
  assert.equal(criteriaHash, record.criteriaHash);
  assert.deepEqual(describeCode(artifact.bytecode.object), record.creation);
  assert.deepEqual(describeCode(artifact.deployedBytecode.object), record.runtime);
  return { address: record.contract, deployment: record.deployment.txHash, anchor: record.anchor.txHash,
    runtimeBytes: record.runtime.bytes };
}

// Finalized read heights and observation times advance. The deployment and its results must not change.
export function compareLive(current) {
  for (const key of ['chainId', 'contract', 'deployment', 'anchor', 'creation', 'runtime', 'receiptHash',
    'criteriaHash', 'anchoredAtUTC', 'bothRpcResultsEqual', 'exactBytecodeMatch', 'broadcastByScript']) {
    assert.deepEqual(current[key], saved[key], 'Unexpected live field ' + key);
  }
  assert.ok(current.finalized >= saved.anchor.block);
}

async function run(args) {
  if (args.length > 1 || (args.length && args[0] !== '--live')) {
    throw Error('Usage: node scripts/check-deployment.mjs [--live]');
  }
  let local;
  try {
    local = checkLocal(json('out/' + name + '.sol/' + name + '.json'));
  } catch (err) {
    throw Error('Local check failed. Use the shipped sample and run forge test with the default output directory. ' +
      (err.code === 'ENOENT' ? 'Missing build or fixture.' : err.message.split('\n')[0]));
  }
  if (!args.length) return { mode: 'local', rpcQueried: false, contract: name, ...local };
  try {
    const proof = await verifyTestnetAnchor(local.deployment, local.anchor);
    compareLive(proof);
    return { mode: 'live', proof };
  } catch {
    throw Error('Live check failed. Confirm both BSC testnet endpoints and the published transaction results. No replay substituted.');
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    console.log(JSON.stringify(await run(process.argv.slice(2)), null, 2));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
