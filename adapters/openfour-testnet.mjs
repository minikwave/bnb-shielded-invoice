// Public BSC testnet reads only. The launch and all bids stay synthetic.
import assert from 'node:assert/strict';
import {
  decodeFunctionResult, encodeFunctionData, encodeAbiParameters, getAddress,
  keccak256, parseAbi, zeroAddress,
} from 'viem';
import { fixtureRoundId } from './openfour-round.mjs';
import { runSealedBidSimulation } from '../src/fourmeme-sim.mjs';

export const source = 'https://github.com/four-meme-community/openfour-docs/blob/079a45e9c3358c9f357c84f336c7d915c9f0e9fc/developer/fork-deploy/source/bsctestnet.json';
export const rpcUrl = 'https://bsc-testnet-dataseed.bnbchain.org';
const registry = '0xE5014c0616e528B0ABF7CC120A58032c1FbE7060';
const core = '0xd6DAC7815A3B007822E0829bcDB3f193041285Db';
const presetId = 1778027615722n;
const slots = ['token', 'vault', 'curve', 'trade', 'migrate'];
const ids = [
  '0x48f90f4115ab8ef5e9e882e46964405e86bb62323d676b602350fc8baef2637e',
  '0x3e7c54e066dccd796d82c61050797d9b41fc573ce6b95b1968fb6e21c9df315b',
  '0x0e4ee145a2864ef2ac97032a3c00ed121816998110d1cf364770093ce952cb47',
  '0x379c13a7faced71bfa110d4297fd89666ac21c3407816ab9ef26027c15dce10d',
  '0x61ebdadb977338830566ff8b1ab173b121e652b69074c64dc393c15c91dc6f06',
];
// Read signatures from scripts/abi/OpenFour{Registry,Core}.json at the pinned revision.
const abi = parseAbi([
  'function openFourCore() view returns (address)',
  'function registry() view returns (address)',
  'function paused() view returns (bool)',
  'function resolvePresetImplementations(uint256) view returns ((uint256 id,string name,string description,string version,bool active,bool createEnabled,address validator,bytes32 tokenModuleId,bytes32 vaultModuleId,bytes32 curveModuleId,bytes32 tradeModuleId,bytes32 migrateModuleId,bytes32 tokenImplId,bytes32 customDataId,address author) preset,address tokenModule,address vaultModule,address curveModule,address tradeModule,address migrateModule,address customDataModule)',
  'function tokens(address) view returns (uint32 version,address creator,uint256 presetId,address token,string name,string symbol,uint256 maxSupply,uint256 saleAmount,uint256 raiseAmount,address quoteAsset,address vault,address curveModule,address tradeModule,address migrateModule,address tokenModule,address customData,uint256 createBlock,bool exists,bool paused,bool antiSniperEnabled)',
]);

function queries(sample) {
  return [
    [registry, 'openFourCore'], [core, 'registry'],
    [registry, 'paused'], [core, 'paused'],
    [registry, 'resolvePresetImplementations', [presetId]],
    [core, 'tokens', [sample.created.args.token]],
  ].map(([to, functionName, args = []]) => ({
    to, functionName, data: encodeFunctionData({ abi, functionName, args }),
  }));
}

export async function capture(sample, read) {
  const chainId = await read('eth_chainId', []);
  assert.equal(chainId, '0x61', 'Expected BSC testnet');
  const { number, hash, timestamp } = await read('eth_getBlockByNumber', ['finalized', false]);
  const calls = await Promise.all(queries(sample).map(async q => ({
    ...q, result: await read('eth_call', [{ to: q.to, data: q.data }, number]),
  })));
  const confirmed = await read('eth_getBlockByNumber', [number, false]);
  assert.equal(confirmed.hash, hash, 'Block changed during capture');
  const record = {
    source, rpcUrl, capturedAt: new Date().toISOString(), chainId,
    block: { number, hash, timestamp, tag: 'finalized' }, calls,
  };
  return { ...record, verified: replay(record, sample) };
}

export function replay(record, sample) {
  assert.equal(record.source, source);
  assert.equal(record.rpcUrl, rpcUrl);
  assert.equal(record.chainId, '0x61');
  assert.equal(record.block.tag, 'finalized');
  assert.match(record.block.hash, /^0x[0-9a-f]{64}$/);
  assert.match(record.block.number, /^0x[1-9a-f][0-9a-f]*$/);
  const plan = queries(sample);
  assert.equal(record.calls.length, plan.length);
  const results = record.calls.map(({ result, ...q }, index) => {
    assert.deepEqual(q, plan[index]);
    return decodeFunctionResult({ abi, functionName: q.functionName, data: result });
  });
  const [foundCore, foundRegistry, registryPaused, corePaused, [preset, ...implementations], token] = results;
  assert.equal(foundCore, getAddress(core));
  assert.equal(foundRegistry, getAddress(registry));
  assert.equal(registryPaused, false);
  assert.equal(corePaused, false);
  assert.equal(preset.id, presetId);
  assert.equal(preset.active, true);
  assert.equal(preset.createEnabled, true);
  const modules = Object.fromEntries(slots.map((slot, i) => {
    assert.equal(preset[slot + 'ModuleId'], ids[i], 'Unexpected ' + slot + ' module');
    assert.notEqual(implementations[i], zeroAddress);
    return [slot, implementations[i]];
  }));
  // Negative control. Never promote our invented asset into an observed launch.
  assert.equal(abi.find(f => f.name === 'tokens').outputs[17].name, 'exists');
  assert.equal(token[17], false, 'Fixture address is registered, replace the control');
  const fixtureId = fixtureRoundId(sample);
  const roundId = keccak256(encodeAbiParameters(
    [{ type: 'string' }, { type: 'bytes32' }, { type: 'address' },
      { type: 'address' }, { type: 'bytes32' }, { type: 'bytes32' }],
    ['bwl/openfour/preset-study/v1', fixtureId, registry, core, record.block.hash,
      keccak256(record.calls[4].result)],
  ));
  // This domain binds a local experiment to a read snapshot. No request goes to Core.
  const run = tamperIndex => {
    const round = runSealedBidSimulation({ roundId, seed: 42, tamperIndex,
      totalAllocationWei: sample.rules.supplyWei, capPerBidderWei: sample.rules.capWei });
    const valid = round.participants.filter(p => p.revealed).length;
    assert.equal(valid, tamperIndex === null ? 6 : 5);
    assert.equal(BigInt(round.totalAllocatedWei) + BigInt(round.unallocatedWei), BigInt(sample.rules.supplyWei));
    if (tamperIndex !== null) assert.equal(round.participants[tamperIndex].allocationWei, '0');
    return { valid, bid2AllocationWei: round.participants[1].allocationWei,
      allocatedWei: round.totalAllocatedWei, unallocatedWei: round.unallocatedWei };
  };
  return {
    blockNumber: Number(record.block.number), blockTime: new Date(Number(record.block.timestamp) * 1000).toISOString(),
    registry, core, registryPaused, corePaused, presetId: preset.id.toString(),
    name: preset.name, active: preset.active, createEnabled: preset.createEnabled, modules,
    fixtureToken: sample.created.args.token, fixtureTokenExists: token[17],
    localSimulation: { roundId, baseline: run(null), oneWeiChange: run(1) },
  };
}
