// No signing or sending methods. Run from the repository root after forge build.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { example, readData, assertDry } from './invoice.mjs';

const endpoints = ['https://bsc-testnet-dataseed.bnbchain.org', 'https://bsc-testnet.bnbchain.org'];
const explorer = 'https://testnet.bscscan.com';
const methods = new Set(['eth_chainId','eth_getBlockByNumber','eth_estimateGas','eth_call',
  'eth_getTransactionReceipt','eth_getCode','eth_getTransactionByHash']);
const sha = hex => createHash('sha256').update(Buffer.from(hex.slice(2),'hex')).digest('hex');
const calls = [];
async function rpc(url, method, params = []) {
  assert(endpoints.includes(url) && methods.has(method));
  const id = calls.push({ url, method });
  const response = await fetch(url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(18000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, jsonrpc: '2.0', method, params })
  });
  assert(response.ok, method + ' HTTP ' + response.status);
  const data = await response.json();
  assert(data.jsonrpc === '2.0' && data.id === id && !data.error && data.result != null,
    method + ' failed ' + JSON.stringify(data.error || 'no result'));
  return data.result;
}
function artifact(name) {
  const path = resolve(process.env.FOUNDRY_OUT || 'out', name + '.sol', name + '.json');
  const a = JSON.parse(readFileSync(path, 'utf8'));
  const init = a.bytecode.object, runtime = a.deployedBytecode.object;
  for (const bytes of [init, runtime]) assert.match(bytes, /^0x([a-f0-9]{2})+$/i);
  return { init, runtime };
}
async function run() {
  const [cmd, hash, ...rest] = process.argv.slice(2);
  assert(!rest.length && ((!cmd && !hash) || (cmd === '--receipt' && /^0x[a-f0-9]{64}$/i.test(hash))),
    'Usage: node scripts/anchor.mjs [--receipt 0x…]');
  assertDry(readData('review-policy.json'));
  const anchor = artifact('ShieldedInvoiceAnchor');
  const blockNumber = async url => {
    assert.equal(await rpc(url,'eth_chainId'),'0x61');
    return Number((await rpc(url,'eth_getBlockByNumber',['finalized', false])).number);
  };
  const finalized = Math.min(...await Promise.all(endpoints.map(blockNumber)));
  assert(Number.isSafeInteger(finalized) && finalized > 0);
  const tag = '0x' + finalized.toString(16);
  const common = { chainId: 97, finalized, blockUrl: explorer + '/block/' + finalized,
    runtimeBytes: (anchor.runtime.length - 2) / 2, runtimeSha256: sha(anchor.runtime),
    creationSha256: sha(anchor.init), broadcastByScript: false, endpoints };
  async function verify(url) {
    const receipt = await rpc(url,'eth_getTransactionReceipt',[hash]);
    assert.equal(receipt.status, '0x1');
    assert.equal(receipt.transactionHash, hash.toLowerCase());
    assert.equal(receipt.to, null);
    assert.match(receipt.contractAddress, /^0x[a-f0-9]{40}$/i);
    assert(Number(receipt.blockNumber) <= finalized);
    const creationBlock = await rpc(url,'eth_getBlockByNumber',[receipt.blockNumber,false]);
    assert.equal(creationBlock.hash, receipt.blockHash);
    const tx = await rpc(url,'eth_getTransactionByHash',[hash]);
    assert.equal(tx.input, anchor.init);
    assert.equal(tx.value, '0x0');
    assert.equal(tx.to, null);
    assert.equal(tx.hash, receipt.transactionHash);
    assert.equal(tx.blockHash, receipt.blockHash);
    assert.equal(await rpc(url,'eth_getCode',[receipt.contractAddress,tag]),anchor.runtime);
    return { address: receipt.contractAddress, block: Number(receipt.blockNumber),
      txHash: receipt.transactionHash, txUrl: explorer + '/tx/' + receipt.transactionHash,
      contractUrl: explorer + '/address/' + receipt.contractAddress + '#code', exactBytecodeMatch: true };
  }
  if (hash) {
    const results = await Promise.all(endpoints.map(verify));
    assert.deepEqual(results[0],results[1]);
    return { ...common, mode: 'verify existing deployment', ...results[0] };
  }
  const { receiptHash, criteriaHash } = example();
  const probe = artifact('Probe').init + receiptHash.slice(2) + criteriaHash.slice(2);
  async function simulate(url) {
    const block = await rpc(url,'eth_getBlockByNumber',[tag,false]);
    assert.equal(block.number, tag);
    assert.match(block.hash, /^0x[a-f0-9]{64}$/i);
    const runtime = await rpc(url,'eth_call',[{ data: anchor.init },tag]);
    assert.equal(runtime, anchor.runtime);
    const response = await rpc(url,'eth_call',[{ data: probe },tag]);
    const words = [97,finalized,receiptHash,criteriaHash,block.timestamp,0,0].map(v => BigInt(v).toString(16).padStart(64,'0'));
    assert.equal(response,'0x' + words.join(''));
    return { blockHash: block.hash, temporaryAnchorTimestamp: Number(block.timestamp), creationRuntimeMatches: true, rawProbeReturn: response };
  }
  const results = await Promise.all(endpoints.map(simulate));
  assert.deepEqual(results[0],results[1]);
  const estimate = await rpc(endpoints[0],'eth_estimateGas',[{data:anchor.init},tag]);
  assert(Number(estimate) > 0);
  return { ...common, mode: 'contract creation eth_call, no persisted state',
    txHash: null, deployedAddress: null, estimatedGas: Number(estimate),
    fixture: 'report/dryrun.receipt.json', receiptHash, criteriaHash, probeInitSha256: sha(probe),
    ...results[0], bothRpcResultsEqual: true, syntheticAssertions: {
      timestampMatchesBlock: true, duplicateAccepted: false, zeroReceiptAccepted: false
    }};
}
const result = await run();
console.log(JSON.stringify({ observedAt: new Date().toISOString(), ...result, rpcCalls: calls.length }, null, 2));
