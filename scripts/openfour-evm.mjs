import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const endpoints = ['https://bsc-testnet-dataseed.bnbchain.org', 'https://bsc-testnet.bnbchain.org'];
const snapshot = new URL('../evidence/openfour-evm.json', import.meta.url);
const launch = JSON.parse(readFileSync(new URL('../evidence/openfour-launch.json', import.meta.url)));
const path = 'contracts/OpenFourBidProbe.sol';
const source = readFileSync(new URL('../' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const settings = { evmVersion: 'paris', optimizer: { enabled: true, runs: 200 },
  metadata: { bytecodeHash: 'none' }, outputSelection: { '*': { '*': ['evm.bytecode.object'] } } };

function compile(solc) {
  const input = { language: 'Solidity', sources: { [path]: { content: source } }, settings };
  const version = execFileSync(solc, ['--version'], { encoding: 'utf8' });
  assert.match(version, /0\.8\.28\+commit\.7893614a/);
  const result = JSON.parse(execFileSync(solc, ['--standard-json'],
    { input: JSON.stringify(input), encoding: 'utf8' }));
  assert(!result.errors?.some(e => e.severity === 'error'), 'Compilation failed');
  const init = result.contracts[path].OpenFourBidProbe.evm.bytecode.object;
  assert.match(init, /^(?:[a-f0-9]{2})+$/);
  return '0x' + init;
}

export function decodeProbe(raw, block) {
  assert.match(raw, /^0x[0-9a-f]{960}$/);
  const words = raw.slice(2).match(/.{64}/g);
  const address = word => {
    assert.match(word, /^0{24}[a-f0-9]{40}$/);
    return '0x' + word.slice(-40);
  };
  const values = words.map(x => BigInt('0x' + x));
  assert.equal(values[0], 97n);
  assert.equal(values[1], BigInt(block));
  assert.equal(address(words[2]), launch.event.fields.vault.toLowerCase());
  assert.equal(values[3], 3n);
  assert.equal(values[4], 0n);
  assert(values[5] > 0n && values[6] > 0n);
  // Closed, accepted, duplicate commit, early reveal, late commit, mismatch, accepted, replay.
  assert.deepEqual(values.slice(7), [1n, 0n, 2n, 3n, 3n, 4n, 0n, 5n]);
  return {
    thirdParty: { vault: launch.event.fields.vault, phase: Number(values[3]),
      remainingForSale: String(values[4]), commitRejected: values[7] === 1n },
    synthetic: {
      roundId: 'bwl/openfour/evm/synthetic/v1', temporaryCaller: address(words[5]),
      bidAmountWei: '400000000000000000', salt: '0x' + '2a'.padStart(64, '0'),
      commitment: '0x' + words[6], commitAccepted: values[8] === 0n,
      duplicateCommitRejected: values[9] === 2n, earlyRevealRejected: values[10] === 3n,
      lateCommitRejected: values[11] === 3n, changedRevealRejected: values[12] === 4n,
      validRevealAccepted: values[13] === 0n, duplicateRevealRejected: values[14] === 5n,
    },
  };
}

export function replay(record) {
  assert.equal(record.sourceSha256, sha(source));
  assert.equal(record.chainId, 97);
  assert.equal(record.txHash, null);
  assert.equal(record.deployedAddress, null);
  assert.equal(record.broadcastByScript, false);
  assert.equal(record.bothRpcResultsEqual, true);
  assert.match(record.blockHash, /^0x[a-f0-9]{64}$/);
  assert.deepEqual(record.reads.map(r => r.endpoint), endpoints);
  for (const { blockHash, raw } of record.reads) {
    assert.equal(blockHash, record.blockHash);
    assert.equal(raw, record.reads[0].raw);
    assert.deepEqual(decodeProbe(raw, record.finalized),
      { thirdParty: record.thirdParty, synthetic: record.synthetic });
  }
  return record;
}

async function rpc(endpoint, method, params = []) {
  assert(endpoints.includes(endpoint) && ['eth_chainId', 'eth_getBlockByNumber', 'eth_call'].includes(method));
  const response = await fetch(endpoint, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  assert(response.ok, 'HTTP ' + response.status);
  const reply = await response.json();
  assert(reply.id === 1 && !reply.error && reply.result != null,
    method + ' failed at ' + endpoint + ' ' + (reply.error?.code ?? 'no result'));
  return reply.result;
}

async function capture(solc) {
  const data = compile(solc);
  const finalized = Math.min(...await Promise.all(endpoints.map(async endpoint => {
    assert.equal(await rpc(endpoint, 'eth_chainId'), '0x61');
    return Number((await rpc(endpoint, 'eth_getBlockByNumber', ['finalized', false])).number);
  })));
  assert(Number.isSafeInteger(finalized) && finalized > 0);
  const tag = '0x' + finalized.toString(16);
  const reads = await Promise.all(endpoints.map(async endpoint => {
    const block = await rpc(endpoint, 'eth_getBlockByNumber', [tag, false]);
    assert.equal(block.number, tag);
    const raw = await rpc(endpoint, 'eth_call', [{ data }, tag]);
    return { endpoint, blockHash: block.hash, raw };
  }));
  return replay({
    mode: 'temporary contract creation eth_call', chainId: 97, finalized,
    blockHash: reads[0].blockHash, blockUrl: 'https://testnet.bscscan.com/block/' + finalized,
    observedAt: new Date().toISOString(), bothRpcResultsEqual: reads[0].raw === reads[1].raw,
    broadcastByScript: false, txHash: null, deployedAddress: null,
    compiler: '0.8.28+commit.7893614a', sourceSha256: sha(source),
    initSha256: sha(Buffer.from(data.slice(2), 'hex')), reads,
    ...decodeProbe(reads[0].raw, finalized),
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode = '--replay', solc = 'solc'] = process.argv.slice(2);
  assert(['--capture', '--live', '--replay'].includes(mode));
  const record = mode === '--replay' ? replay(JSON.parse(readFileSync(snapshot))) : await capture(solc);
  if (mode === '--capture') writeFileSync(snapshot, JSON.stringify(record, null, 2) + '\n');
  console.log(record.blockUrl, record.thirdParty, record.synthetic);
}
