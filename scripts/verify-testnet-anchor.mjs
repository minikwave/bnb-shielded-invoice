// Run from the repository root after forge build. Only read BSC testnet RPCs.
// node scripts/verify-testnet-anchor.mjs <deploymentTxHash> <anchorTxHash>
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { getContractAddress, padHex, toEventSelector, toFunctionSelector, toHex } from 'viem';
import { batch, describeCode } from '../adapters/flap.mjs';
import { example, readData } from './invoice.mjs';

const endpoints = ['https://bsc-testnet-dataseed.bnbchain.org', 'https://bsc-testnet.bnbchain.org'];
const explorer = 'https://testnet.bscscan.com';
const event = toEventSelector('ReceiptAnchored(bytes32,bytes32,address,uint64)');
const header = tag => ['eth_getBlockByNumber', [tag, false]];
const word = /^0x[0-9a-f]{64}$/i;
const address = /^0x[0-9a-f]{40}$/i;

function artifact() {
  const path = resolve(process.env.FOUNDRY_OUT || 'out', 'ShieldedInvoiceAnchor.sol', 'ShieldedInvoiceAnchor.json');
  const compiled = JSON.parse(readFileSync(path, 'utf8'));
  const init = compiled.bytecode.object, runtime = compiled.deployedBytecode.object;
  const checks = readData('evidence/anchor-simulation.json');
  assert.equal(describeCode(init).sha256, checks.creationSha256);
  assert.equal(describeCode(runtime).sha256, checks.runtimeSha256);
  return { init, runtime };
}

function quantity(hex) {
  assert.match(hex, /^0x[0-9a-f]+$/i);
  const n = Number(hex);
  assert(Number.isSafeInteger(n));
  return n;
}

function checkTransaction(hash, tx, receipt, block, finalized) {
  assert.equal(tx.hash, hash);
  assert.equal(receipt.transactionHash, hash);
  assert.equal(receipt.status, '0x1');
  assert.equal(tx.value, '0x0');
  assert.equal(tx.chainId, '0x61');
  assert.match(tx.from, address);
  assert.equal(receipt.from, tx.from);
  assert.equal(receipt.to, tx.to);
  assert.match(block.hash, word);
  assert.equal(tx.blockHash, block.hash);
  assert.equal(receipt.blockHash, block.hash);
  assert.equal(tx.blockNumber, block.number);
  assert.equal(receipt.blockNumber, block.number);
  const height = quantity(block.number);
  assert(height > 0 && height <= finalized);
  const index = quantity(tx.transactionIndex);
  assert.equal(receipt.transactionIndex, tx.transactionIndex);
  assert.equal(block.transactions[index], hash);
  return { txHash: hash, txUrl: explorer + '/tx/' + hash, block: height, blockHash: block.hash, index };
}

export async function verifyTestnetAnchor(deploymentTxHash, anchorTxHash, { run = batch, code } = {}) {
  assert.match(deploymentTxHash, word);
  assert.match(anchorTxHash, word);
  const deployHash = deploymentTxHash.toLowerCase(), anchorHash = anchorTxHash.toLowerCase();
  assert.notEqual(deployHash, anchorHash);
  const { receiptHash, criteriaHash } = example(); // Only this public simulated invoice is accepted.
  const { init, runtime } = code ?? artifact();
  // Each argument is already one validated bytes32 ABI word from example().
  const input = toFunctionSelector('anchor(bytes32,bytes32)') + receiptHash.slice(2) + criteriaHash.slice(2);
  const data = toFunctionSelector('anchoredAt(bytes32)') + receiptHash.slice(2);
  const tips = await Promise.all(endpoints.map(async url => {
    const [chain, tip] = await run(url, [['eth_chainId', []], header('finalized')]);
    assert.equal(chain, '0x61');
    return quantity(tip.number);
  }));
  const finalized = Math.min(...tips);
  assert(finalized > 0);
  const tag = toHex(finalized);
  const results = await Promise.all(endpoints.map(async url => {
    const [creation, deployed, tx, receipt] = await run(url, [deployHash, anchorHash].flatMap(hash => [
      ['eth_getTransactionByHash', [hash]], ['eth_getTransactionReceipt', [hash]],
    ]));
    const contract = deployed.contractAddress;
    assert.match(contract, address);
    assert.equal(creation.to, null);
    assert.equal(creation.input, init);
    assert.match(creation.from, address);
    assert.equal(contract.toLowerCase(), getContractAddress({
      from: creation.from, nonce: BigInt(creation.nonce),
    }).toLowerCase());
    assert.equal(tx.to, contract);
    assert.equal(tx.input, input);
    assert.equal(receipt.contractAddress, null);
    for (const r of [deployed, receipt]) assert(quantity(r.blockNumber) <= finalized);
    const [creationBlock, anchorBlock, snapshot, deployedCode, stored] = await run(url, [
      header(deployed.blockNumber), header(receipt.blockNumber), header(tag),
      ['eth_getCode', [contract, tag]], ['eth_call', [{ to: contract, data }, tag]],
    ]);
    assert.equal(snapshot.number, tag);
    assert.match(snapshot.hash, word);
    assert.equal(deployedCode, runtime);
    const deployment = checkTransaction(deployHash, creation, deployed, creationBlock, finalized);
    const anchor = checkTransaction(anchorHash, tx, receipt, anchorBlock, finalized);
    assert(deployment.block < anchor.block ||
      (deployment.block === anchor.block && deployment.index < anchor.index));
    const anchoredAt = quantity(anchorBlock.timestamp);
    assert(anchoredAt > 0 && anchoredAt <= quantity(snapshot.timestamp));
    const expectedTime = toHex(anchoredAt, { size: 32 });
    assert.equal(stored, expectedTime);
    assert.equal(receipt.logs.length, 1);
    const [log] = receipt.logs;
    assert.equal(log.address, contract);
    assert.equal(log.removed, false);
    assert.equal(log.transactionHash, anchorHash);
    assert.equal(log.transactionIndex, tx.transactionIndex);
    assert.equal(log.blockHash, anchorBlock.hash);
    assert.equal(log.blockNumber, anchorBlock.number);
    assert.deepEqual(log.topics, [event, receiptHash, criteriaHash, padHex(tx.from, { size: 32 })]);
    assert.equal(log.data, expectedTime);
    return { contract, deployment, anchor, anchoredAt, snapshotHash: snapshot.hash };
  }));
  assert.deepEqual(results[0], results[1]);
  const result = results[0];
  return {
    network: 'BSC testnet', chainId: 97, finalized, endpoints, bothRpcResultsEqual: true,
    broadcastByScript: false, ...result, contractUrl: explorer + '/address/' + result.contract + '#code',
    runtime: describeCode(runtime), creation: describeCode(init), exactBytecodeMatch: true,
    fixture: 'report/dryrun.receipt.json', receiptHash, criteriaHash,
    anchoredAtUTC: new Date(result.anchoredAt * 1000).toISOString(),
    scope: 'Timestamp of a synthetic receipt only. No proof of payment or auction settlement.',
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  if (args.length !== 2 || !args.every(hash => word.test(hash))) {
    console.error('Usage: node scripts/verify-testnet-anchor.mjs <deploymentTxHash> <anchorTxHash>');
    process.exitCode = 1;
  } else {
    try {
      console.log(JSON.stringify(await verifyTestnetAnchor(...args), null, 2));
    } catch {
      // Never echo RPC payloads, calldata, sender addresses or local file paths on failure.
      console.error('Verification failed. Check the forge build, both finalized receipts and RPC availability.');
      process.exitCode = 1;
    }
  }
}
