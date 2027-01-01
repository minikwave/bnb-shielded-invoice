// Paired testnet observations. Only public launch terms and selected Core fields are retained.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { batch, checkPortal, describeCode } from '../adapters/flap.mjs';
import { checkLaunchEvidence } from './check-launch-evidence.mjs';
import { validate, validateAnchor } from './launch-readiness.mjs';

const read = name => JSON.parse(readFileSync(new URL('../evidence/' + name + '.json', import.meta.url)));
const word = x => BigInt(x).toString(16).padStart(64, '0');
const result = x => '0x' + word(x);
const schemaFields = [
  ['name','string',0], ['symbol','string',0], ['meta','string',0], ['salt','bytes32',0],
  ['denomination','uint256',18], ['minCommits','uint256',0], ['maxCommits','uint256',0],
  ['saleDuration','uint256',0],
];

function sources(load) {
  const evidence = checkLaunchEvidence(load);
  const { after: more, last: shld } = evidence;
  const prior = load('launch-readiness');
  const priorBlock = validate(prior);
  const { vault } = more.event.fields;
  const { launcher, factory } = shld.externalCreation;
  const [official, multiplier, , registration] = prior.calls.slice(5);
  assert.equal(official.data, '0xe4860339' + word(more.reference.token));
  assert.equal(registration.data, '0x12522885' + word(launcher));
  assert.equal(multiplier.data, '0xa42ee793' + word(factory));
  assert.equal(more.reference.core, '0xB969FcaE60ff652Dd59A014a89B16053D619e4ba');
  assert.equal(official.to, more.official.core);
  assert.equal(more.runtime.exists, true);
  assert.equal(more.runtime.paused, false);
  const call = (to, data) => ({ to, data });
  const calls = {
    official, external: call(more.reference.core, official.data),
    fourCore: call(vault,'0x8ecad39d'), token: call(vault,'0xfc0c546a'),
    phase: call(vault,'0xb1c9fe6e'), remainingForSale: call(vault,'0x13e4930d'),
    isSoldOut: call(vault,'0x2da5ea17'), registration, multiplier,
    launcherDataSchema: call(factory,'0x4fae2369'), description: call(launcher,'0x7284e416'),
    denomination: call(launcher,'0x8bca6d16'), minCommits: call(launcher,'0x6c240a6d'),
    maxCommits: call(launcher,'0x556bf04e'),
  };
  return { evidence, prior, priorBlock, calls };
}

// Restrict dynamic reads to aligned words and bounded, padded UTF-8 strings.
function abi(data) {
  assert.match(data, /^0x(?:[a-f0-9]{64})+$/);
  const bytes = Buffer.from(data.slice(2), 'hex');
  function integer(offset) {
    assert.ok(Number.isSafeInteger(offset) && offset % 32 === 0 && offset >= 0 && offset + 32 <= bytes.length);
    return Number(BigInt('0x' + bytes.subarray(offset, offset + 32).toString('hex')));
  }
  function text(offset) {
    const size = integer(offset);
    const end = offset + 32 + size;
    const padded = Math.ceil(end / 32) * 32;
    assert.ok(padded <= bytes.length && bytes.subarray(end, padded).every(b => b === 0));
    return new TextDecoder('utf8', { fatal: true }).decode(bytes.subarray(offset + 32, end));
  }
  return { integer, text };
}

export function project(raw) {
  // tokens(address) output order follows adapters/openfour-launch.mjs.
  function tokenFields(value) {
    assert.match(value, /^0x(?:[a-f0-9]{64}){22,}$/);
    const words = value.slice(2).match(/.{64}/g);
    const [presetId, token, saleAmount, vault, createBlock, exists, paused] =
      [2,3,7,10,16,17,18].map(i => '0x' + words[i]);
    return { presetId, token, saleAmount, vault, createBlock, exists, paused };
  }
  const { integer, text } = abi(raw.launcherDataSchema);
  const root = integer(0);
  assert.equal(root, 32);
  const fields = root + integer(root + 32);
  assert.equal(integer(fields), schemaFields.length);
  const schema = schemaFields.map((_, i) => {
    const entry = fields + 32 + integer(fields + 32 + i * 32);
    return [text(entry + integer(entry)), text(entry + integer(entry + 32)), integer(entry + 96)];
  });
  const description = abi(raw.description);
  assert.equal(description.integer(0), 32);
  const { v, symbol, quoteToken, targetRaise, poolTokenRatio } = JSON.parse(description.text(32));
  return { ...raw, official: tokenFields(raw.official), external: tokenFields(raw.external),
    launcherDataSchema: schema, description: { v, symbol, quoteToken, targetRaise, poolTokenRatio } };
}

export function compareLaunches(load = read) {
  const { evidence, prior, priorBlock, calls } = sources(load);
  const { after: more, last: shld } = evidence;
  const { anchor, observations, calls: saved } = load('launch-comparison');
  validateAnchor(anchor);
  assert.ok(anchor.block > priorBlock && anchor.blockHash !== prior.anchor.blockHash);
  assert.deepEqual(saved, calls);
  assert.deepEqual(observations.map(o => o.url), anchor.endpoints.map(e => e.url));
  const { fields, block } = more.event;
  const { state, externalCreation, local } = shld;
  assert.equal(state.launcherBytes, 82);
  assert.equal(state.factoryBytes, prior.observations[0].code.factory.bytes);
  assert.equal(state.multiplierBps, 10000);
  const zero = result(0);
  const expected = {
    official: { presetId: zero, token: zero, saleAmount: zero, vault: zero, createBlock: zero, exists: zero, paused: zero },
    external: { presetId: result(fields.presetId), token: result(fields.token), saleAmount: result(fields.saleAmount),
      vault: result(fields.vault), createBlock: result(block), exists: result(1), paused: zero },
    fourCore: result(more.reference.core), token: result(fields.token), phase: result(3),
    remainingForSale: zero, isSoldOut: result(1),
    registration: result(externalCreation.factory), multiplier: prior.observations[0].results[6],
    launcherDataSchema: schemaFields, description: state.terms,
    denomination: result(500000000000000000n), minCommits: result(6), maxCommits: result(6),
  };
  const { results, launcherCode } = observations[0];
  assert.deepEqual(results, expected);
  assert.deepEqual(results.description, { v: 1, symbol: 'SHLD', quoteToken: '0x'+'0'.repeat(40),
    targetRaise: '3000000000000000000', poolTokenRatio: '500000000000000000' });
  assert.equal(launcherCode.bytes, state.launcherBytes);
  assert.equal(launcherCode.sha256, 'f7ba3a75f67a1a743ce9e94dec884c4bc9ff81199c07c941dddc6bc1d02d6b96');
  for (const obs of observations) {
    assert.equal(obs.hash, anchor.blockHash);
    assert.deepEqual(obs.results, results, 'Launch reads disagree');
    assert.deepEqual(obs.launcherCode, launcherCode);
    assert.deepEqual(obs.factoryCode, prior.observations[0].code.factory);
  }
  const unit = BigInt(results.denomination);
  const count = Number(results.maxCommits);
  assert.equal(unit * BigInt(count), BigInt(results.description.targetRaise));
  const sampleMatches = BigInt(local.contributionWei) === unit;
  assert.equal(sampleMatches, false);
  return { ...evidence, priorBlock, block: anchor.block, unitWei: String(unit), count, sampleMatches };
}

export async function captureComparison(run = batch) {
  const { calls, prior } = sources(read);
  const anchor = await checkPortal(run);
  validateAnchor(anchor);
  const tag = anchor.blockTag;
  const factory = calls.launcherDataSchema.to;
  const observations = await Promise.all(anchor.endpoints.map(async ({ url }) => {
    const entries = Object.entries(calls);
    const raw = {};
    for (let i = 0; i < entries.length; i += 7) {
      const group = entries.slice(i, i + 7);
      const data = await run(url, group.map(([, c]) => ['eth_call', [c, tag]]));
      group.forEach(([name], j) => { raw[name] = data[j]; });
    }
    assert.equal(raw.official, prior.observations[0].results[5]);
    const [block, launcherCode, factoryCode] = await run(url, [
      ['eth_getBlockByNumber', [tag, false]], ['eth_getCode', [calls.description.to, tag]],
      ['eth_getCode', [factory, tag]],
    ]);
    assert.equal(block.number, tag);
    return { url, hash: block.hash, results: project(raw), launcherCode: describeCode(launcherCode),
      factoryCode: { address: factory, ...describeCode(factoryCode) } };
  }));
  const record = { anchor, calls, observations };
  compareLaunches(name => name === 'launch-comparison' ? record : read(name));
  return record;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv[2] === '--live') console.log(JSON.stringify(await captureComparison(), null, 2));
  else {
    const { block, unitWei, count, sampleMatches } = compareLaunches();
    console.log('BSC testnet block', block, '· MORE exists on the external Core only. Zero inventory.');
    console.log('SHLD unit (wei)', unitWei, '· min/max commits', count, '· sample matches', sampleMatches);
    console.log('No participation attempted. Current availability unknown.');
  }
}
