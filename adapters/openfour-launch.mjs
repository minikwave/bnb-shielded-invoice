// Historical third-party testnet launch. No wallet, writes or settlement methods.
import assert from 'node:assert/strict';
import {
  decodeEventLog, decodeFunctionResult, encodeAbiParameters, encodeFunctionData,
  getAddress, keccak256, parseAbi, toEventSelector, zeroAddress,
} from 'viem';
import { runSealedBidSimulation } from '../src/fourmeme-sim.mjs';

export const reference = {
  source: 'https://www.hackquest.io/projects/MORE',
  chainId: 97,
  core: '0xB969FcaE60ff652Dd59A014a89B16053D619e4ba',
  registry: '0xC7603FD7E6bE13c727063a515651981c69a0befa',
  token: '0x54cFa364f251c062cd018216Ba26fa99b5868bEE',
  creationTx: '0x5930b568de88f2a5e665d56973c0951085dd2a05b28a2563dbc6a2307f0982b3',
};
const { core, registry, token, creationTx } = reference;
const official = {
  core: '0xd6DAC7815A3B007822E0829bcDB3f193041285Db',
  registry: '0xE5014c0616e528B0ABF7CC120A58032c1FbE7060',
};
const implementationSlot = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
// four-meme-community/openfour-docs @ 079a45e9, OpenFourCore / IOpenFourVault
const abi = parseAbi([
  'event TokenCreated(uint256 requestId, uint256 indexed presetId, address indexed creator, address indexed token, string name, string symbol, uint256 maxSupply, uint256 saleAmount, uint256 raiseAmount, uint256 initialPrice, address quoteAsset, address vault, address curveModule, address tradeModule, address migrateModule, address customData, address tokenModule, string tokenMetaUri, uint256 flags, bytes encodedTags)',
  'function tokens(address) view returns (uint32 version,address creator,uint256 presetId,address token,string name,string symbol,uint256 maxSupply,uint256 saleAmount,uint256 raiseAmount,address quoteAsset,address vault,address curveModule,address tradeModule,address migrateModule,address tokenModule,address customData,uint256 createBlock,bool exists,bool paused,bool antiSniperEnabled)',
  'function openFourCore() view returns (address)',
  'function registry() view returns (address)',
  'function fourCore() view returns (address)',
  'function token() view returns (address)',
  'function phase() view returns (uint8)',
  'function initialSaleAmount() view returns (uint256)',
  'function remainingForSale() view returns (uint256)',
  'function soldAmount() view returns (uint256)',
  'function isSoldOut() view returns (bool)',
]);
const topic = toEventSelector(abi[0]);
const keys = ['token', 'presetId', 'vault', 'quoteAsset', 'maxSupply', 'saleAmount',
  'raiseAmount', 'curveModule', 'tradeModule', 'migrateModule', 'tokenModule', 'customData'];
const project = obj => Object.fromEntries(keys.map(k => [k, String(obj[k])]));
const hash = /^0x[0-9a-f]{64}$/;

function creation(receipt) {
  assert.equal(receipt.status, '0x1');
  assert.equal(receipt.transactionHash, creationTx);
  const matches = receipt.logs.filter(l => getAddress(l.address) === core && l.topics[0] === topic);
  assert.equal(matches.length, 1);
  const [log] = matches;
  assert(!log.removed && log.blockHash === receipt.blockHash && log.transactionHash === creationTx);
  const { args } = decodeEventLog({ abi, data: log.data, topics: log.topics, strict: true });
  assert.equal(args.token, token);
  // Exclude creator, sender, signing data and arbitrary metadata from the file.
  return { block: Number(receipt.blockNumber), blockHash: receipt.blockHash,
    logIndex: Number(log.logIndex), emitter: core, topic, dataHash: keccak256(log.data),
    fields: project(args) };
}

// The transport accepts batches of public reads. State queries share one block number.
export async function observeLaunch(batch) {
  const [chain, head, receipt] = await batch([
    ['eth_chainId'], ['eth_getBlockByNumber', 'finalized', false],
    ['eth_getTransactionReceipt', creationTx],
  ]);
  assert.equal(chain, '0x61');
  const event = creation(receipt);
  const at = head.number;
  const vault = event.fields.vault;
  const calls = [
    [registry, 'openFourCore'], [core, 'registry'], [core, 'tokens', [token]],
    ...['fourCore', 'token', 'phase', 'initialSaleAmount', 'remainingForSale',
      'soldAmount', 'isSoldOut'].map(name => [vault, name]),
  ];
  const values = await batch([
    ...calls.map(([to, functionName, args = []]) => ['eth_call',
      { to, data: encodeFunctionData({ abi, functionName, args }) }, at]),
    ...[official.core, core, official.registry, registry].map(addr =>
      ['eth_getStorageAt', addr, implementationSlot, at]),
    ['eth_getBlockByNumber', at, false],
    ['eth_getBlockByNumber', receipt.blockNumber, false],
  ]);
  const [linkedCore, linkedRegistry, outputs, vaultCore, vaultToken, phase, initial,
    remaining, sold, soldOut] = calls.map(([, functionName], i) =>
      decodeFunctionResult({ abi, functionName, data: values[i] }));
  const row = Object.fromEntries(abi[1].outputs.map(({ name }, i) => [name, outputs[i]]));
  const [baseCore, forkCore, baseRegistry, forkRegistry, check, historical] = values.slice(calls.length);
  assert.equal(check.hash, head.hash);
  assert.equal(historical.hash, event.blockHash);
  assert(historical.transactions.includes(creationTx));
  const implementation = word => {
    assert.match(word, /^0x0{24}[a-f0-9]{40}$/);
    return getAddress('0x' + word.slice(-40));
  };
  const data = {
    reference, official, capturedAt: new Date().toISOString(),
    finalized: { number: Number(at), hash: head.hash, time: new Date(Number(head.timestamp) * 1000).toISOString() },
    event, implementations: [baseCore, forkCore, baseRegistry, forkRegistry].map(implementation),
    runtime: { linkedCore, linkedRegistry, createBlock: Number(row.createBlock),
      exists: row.exists, paused: row.paused, fields: project(row) },
    vault: { vaultCore, vaultToken, phase, initial: String(initial), remaining: String(remaining),
      sold: String(sold), soldOut },
  };
  return { ...data, verified: verifyLaunch(data) };
}

export function verifyLaunch(data) {
  const { event, runtime, vault, finalized, implementations } = data;
  assert.deepEqual(data.reference, reference);
  assert.deepEqual(data.official, official);
  assert.match(finalized.hash, hash);
  assert.match(event.blockHash, hash);
  assert.match(event.dataHash, hash);
  assert.equal(event.topic, topic);
  assert.equal(event.emitter, core);
  assert(event.block > 0 && event.block <= finalized.number);
  assert.equal(event.block, runtime.createBlock);
  assert.equal(runtime.linkedCore, core);
  assert.equal(runtime.linkedRegistry, registry);
  assert.equal(implementations.length, 4);
  for (const i of [0, 2]) {
    assert.notEqual(getAddress(implementations[i]), zeroAddress);
    assert.equal(implementations[i], implementations[i + 1]);
  }
  assert(runtime.exists === true && runtime.paused === false);
  assert.deepEqual(event.fields, runtime.fields);
  assert.equal(event.fields.token, token);
  assert.equal(vault.vaultCore, core);
  assert.equal(vault.vaultToken, token);
  assert.equal(vault.initial, event.fields.saleAmount);
  assert.equal(BigInt(vault.sold) + BigInt(vault.remaining), BigInt(vault.initial));
  // The observed MORE example is already migrated. Reject any contradictory replay.
  assert.equal(vault.phase, 3);
  assert.equal(vault.soldOut, true);
  assert.equal(vault.remaining, '0');
  const total = 2500000000000000000n, cap = 800000000000000000n;
  assert(total <= BigInt(vault.initial));
  const study = (domain, supply) => {
    const roundId = keccak256(encodeAbiParameters(
      ['string', 'uint256', 'address', 'bytes32', 'uint256', 'bytes32', 'address', 'uint256',
        'address', 'uint256', 'uint256', 'uint256'].map(type => ({ type })),
      [domain, 97n, core, creationTx, BigInt(event.logIndex), event.dataHash, token,
        BigInt(event.fields.presetId), event.fields.vault, BigInt(vault.initial), supply, cap],
    ));
    const run = tamperIndex => runSealedBidSimulation({
      roundId, totalAllocationWei: supply, capPerBidderWei: cap, tamperIndex,
    });
    const normal = run(null), changed = run(1);
    for (const r of [normal, changed]) {
      assert.equal(BigInt(r.totalAllocatedWei) + BigInt(r.unallocatedWei), supply);
      assert.equal(r.participants.filter(p => p.revealed).length, r === normal ? 6 : 5);
    }
    assert.equal(changed.participants[1].allocationWei, '0');
    return { roundId, supply: String(supply), allocated: normal.totalAllocatedWei,
      bid2Commitment: normal.participants[1].commitment,
      bid2Allocation: normal.participants[1].allocationWei,
      changedBid2Allocation: changed.participants[1].allocationWei };
  };
  return { phase: 'Migrated', canAllocate: false,
    inventoryCheck: study('bwl/openfour/closed/v1', BigInt(vault.remaining)),
    syntheticOnly: study('bwl/openfour/what-if/v1', total) };
}
