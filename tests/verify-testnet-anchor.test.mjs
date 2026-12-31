import test from 'node:test';
import assert from 'node:assert/strict';
import { getContractAddress, toHex } from 'viem';
import { example } from '../scripts/invoice.mjs';
import { verifyTestnetAnchor } from '../scripts/verify-testnet-anchor.mjs';

// This suite injects both RPCs and a miniature local artifact. No forge build or network required.
const code = { init: '0x6001', runtime: '0x6002' };
const deploy = '0x' + '11'.repeat(32), anchor = '0x' + '22'.repeat(32);
const from = '0x' + '35'.repeat(20), sender = '0x' + '47'.repeat(20);
const contract = getContractAddress({ from, nonce: 0n }).toLowerCase();
const { receiptHash, criteriaHash } = example();
const timestamp = 1798358103;
const saved = toHex(timestamp, { size: 32 });
const topics = [
  '0x37ed1349586eff74d58ddbb98466335a761553ae6873857e55756f6c24474df5',
  receiptHash, criteriaHash, '0x' + '00'.repeat(12) + sender.slice(2),
];

function snapshot() {
  function makeTx(hash, number, byte, signer, to, input) {
    const blockHash = '0x' + byte.repeat(32);
    const block = { number, hash: blockHash, transactions: [hash], timestamp: toHex(timestamp) };
    const common = { blockHash, blockNumber: number, transactionIndex: '0x0', from: signer, to };
    const tx = { ...common, hash, input, nonce: '0x0', value: '0x0', chainId: '0x61' };
    const receipt = { ...common, transactionHash: hash, status: '0x1', contractAddress: to ? null : contract, logs: [] };
    return { block, tx, receipt };
  }
  const creation = makeTx(deploy, '0x1', 'ab', from, null, code.init);
  const call = makeTx(anchor, '0x2', 'cd', sender, contract, '0xa21f3c6a' + receiptHash.slice(2) + criteriaHash.slice(2));
  const log = {
    address: contract, blockHash: call.block.hash, blockNumber: call.block.number, transactionHash: anchor,
    transactionIndex: '0x0', removed: false, topics: [...topics], data: saved,
  };
  call.receipt.logs.push(log);
  const tip = { number: '0x3', hash: '0x' + 'ef'.repeat(32), timestamp: toHex(timestamp + 1) };
  return { chain: '0x61', finalized: '0x3', tip, creation, call, log, stored: saved, runtime: code.runtime };
}

function fixture() {
  const primary = snapshot(), secondary = snapshot(), seen = new Set();
  const run = async (url, calls) => {
    seen.add(url);
    const r = url.includes('dataseed') ? primary : secondary;
    return calls.map(([method, params]) => {
      const [key] = params;
      const record = key === deploy ? r.creation : r.call;
      switch (method) {
        case 'eth_chainId': return r.chain;
        case 'eth_getBlockByNumber':
          if (key === 'finalized') return { number: r.finalized };
          return [r.creation.block, r.call.block, r.tip].find(b => b.number === key);
        case 'eth_getTransactionReceipt': return record.receipt;
        case 'eth_getTransactionByHash': return record.tx;
        case 'eth_getCode':
          assert.deepEqual(params, [contract, '0x3']);
          return r.runtime;
        case 'eth_call':
          assert.deepEqual(params, [{ to: contract, data: '0x9591a610' + receiptHash.slice(2) }, '0x3']);
          return r.stored;
        default: assert.fail('Unexpected RPC method');
      }
    });
  };
  return { primary, secondary, seen, verify: () => verifyTestnetAnchor(deploy, anchor, { run, code }) };
}

test('checks the synthetic receipt at the lower finalized block and omits both senders', async () => {
  const f = fixture();
  f.primary.finalized = '0x4';
  const result = await f.verify();
  assert.equal(f.seen.size, 2);
  assert.equal(result.chainId, 97);
  assert.equal(result.finalized, 3);
  assert.equal(result.contract, contract);
  assert.equal(result.deployment.txHash, deploy);
  assert.equal(result.anchor.txHash, anchor);
  assert.equal(result.anchoredAt, timestamp);
  assert.equal(result.receiptHash, receiptHash);
  assert.equal(result.criteriaHash, criteriaHash);
  assert.equal(result.broadcastByScript, false);
  const json = JSON.stringify(result);
  for (const value of [sender, from, f.primary.call.tx.input]) assert(!json.includes(value));
});

test('fails closed on bad arguments before reading either endpoint', async () => {
  const run = () => { throw Error('Unexpected RPC'); };
  for (const pair of [[deploy, anchor.slice(2)], [deploy, deploy], ['0x123', anchor]]) {
    await assert.rejects(verifyTestnetAnchor(...pair, { run, code }), assert.AssertionError);
  }
});

test('rejects a single inconsistent RPC, wrong chain, finality, runtime or creation', async () => {
  for (const mutate of [
    r => r.chain = '0x38',
    r => r.finalized = '0x1',
    r => r.tip.hash = deploy,
    r => r.runtime = '0x00',
    r => r.creation.tx.input = '0x00',
    r => r.creation.tx.nonce = '0x1',
    r => r.creation.tx.value = '0x1',
    r => r.creation.receipt.status = '0x0',
    r => r.creation.receipt.contractAddress = from,
    r => r.creation.block.transactions[0] = anchor,
  ]) {
    const f = fixture();
    mutate(f.secondary);
    await assert.rejects(f.verify(), assert.AssertionError, String(mutate));
  }
});

test('rejects mismatched anchor transaction, log, block time or stored timestamp', async () => {
  for (const mutate of [
    r => r.call.tx.to = from,
    r => r.call.tx.input += '00',
    r => r.call.tx.value = '0x1',
    r => r.call.tx.chainId = '0x38',
    r => r.call.receipt.status = '0x0',
    r => r.call.receipt.logs.push(r.log),
    r => r.call.receipt.logs.pop(),
    r => r.call.block.hash = deploy,
    r => r.call.block.timestamp = '0x1',
    r => r.call.block.transactions[0] = deploy,
    r => r.log.transactionHash = deploy,
    r => r.log.address = sender,
    r => r.log.removed = true,
    r => r.log.topics[0] = deploy,
    r => r.log.topics[1] = deploy,
    r => r.log.topics[2] = deploy,
    r => r.log.topics[3] = deploy,
    r => r.log.data = deploy,
    r => r.stored = deploy,
  ]) {
    const f = fixture();
    mutate(f.primary);
    await assert.rejects(f.verify(), assert.AssertionError, String(mutate));
  }
});
