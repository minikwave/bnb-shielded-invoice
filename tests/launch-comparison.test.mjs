import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildCases } from '../scripts/build-review.mjs';
import { captureComparison, compareLaunches, project } from '../scripts/launch-comparison.mjs';

const read = name => JSON.parse(readFileSync(new URL('../evidence/' + name + '.json', import.meta.url)));
const archive = () => read('launch-comparison');
const word = n => BigInt(n).toString(16).padStart(64,'0');
function reject(change) {
  const record = archive();
  change(record);
  assert.throws(() => buildCases(name => name === 'launch-comparison' ? record : read(name)), assert.AssertionError);
}

test('the same MORE address exists only on the external Core and its vault is empty', () => {
  const { calls, observations } = archive();
  const { after, block } = compareLaunches();
  assert.equal(block, 151661260);
  assert.equal(calls.official.data, calls.external.data);
  assert.notEqual(calls.official.to, calls.external.to);
  assert.equal(calls.external.to, after.event.emitter);
  for (const { results } of observations) {
    assert.equal(BigInt(results.official.exists), 0n);
    assert.equal(BigInt(results.external.exists), 1n);
    assert.equal(BigInt(results.remainingForSale), 0n);
  }
});

test('the 1% example fails the SHLD denomination comparison without asserting availability', () => {
  const { unitWei, count, sampleMatches } = compareLaunches();
  assert.equal(BigInt(unitWei) * BigInt(count), 3000000000000000000n);
  assert.equal(sampleMatches, false);
  const [amount] = buildCases().find(g => g.id === 'flap').cases;
  assert.equal(amount.verdict, 'Amount mismatch');
  assert.match(amount.measure, /0\.03 sample · 0\.5 tBNB required/);
  assert.match(amount.why, /No deposit was attempted/);
  assert.match(amount.steps[1][1], /whether the round is open/);
});

test('a stale height, mixed block, repeated endpoint, altered target or wrong selector blocks the review', () => {
  for (const edit of [
    r => r.anchor.chainId = 56,
    r => r.anchor.blockTag = 'latest',
    r => r.anchor.txHash = read('flap-round').externalCreation.txHash,
    r => r.observations[1].hash = read('launch-readiness').anchor.blockHash,
    r => r.observations[2] = r.observations[0],
    r => r.calls.external.to = r.calls.official.to,
    r => r.calls.denomination.data = r.calls.maxCommits.data,
    r => r.calls.description.to = r.calls.launcherDataSchema.to,
  ]) reject(edit);
});

test('even unanimous readings cannot contradict the two Core records, vault, Portal or SHLD terms', () => {
  for (const edit of [
    o => o.results.official.exists = o.results.external.exists,
    o => o.results.external.presetId = o.results.official.presetId,
    o => o.results.external.createBlock = o.results.phase,
    o => o.results.external.vault = o.results.token,
    o => o.results.remainingForSale = o.results.isSoldOut,
    o => o.results.registration = o.results.token,
    o => o.results.launcherDataSchema[4][2] = 0,
    o => o.results.description.targetRaise = '30000000000000000',
    o => o.results.denomination = '0x' + word(30000000000000000n),
    o => o.results.minCommits = '0x' + word(5),
    o => o.results.maxCommits = '0x' + word(7),
    o => o.launcherCode.sha256 = 'f'.repeat(64),
  ]) reject(r => r.observations.forEach(edit));
});

test('projected public fields omit the creator, titles and schema descriptions and reject bad offsets', () => {
  const sample = archive().observations[0].results;
  const string = text => word(Buffer.byteLength(text)) + Buffer.from(text).toString('hex')
    .padEnd(64 * Math.ceil(Buffer.byteLength(text) / 32), '0');
  const entries = sample.launcherDataSchema.map(([name, type, decimals]) =>
    word(128) + word(192) + word(256) + word(decimals) + string(name) + string(type) + string('unused'));
  const schema = '0x' + [32,96,128,0,0,8].map(word).join('') +
    entries.map((entry, i) => word(256 + i * entry.length / 2)).join('') + entries.join('');
  const official = read('launch-readiness').observations[0].results[5];
  const external = official.slice(2).match(/.{64}/g);
  external[1] = word(0xcafe);
  external[17] = word(1);
  const description = '0x' + word(32) + string(JSON.stringify({ ...sample.description, titleEn: 'unused' }));
  const raw = { official, external: '0x' + external.join(''), launcherDataSchema: schema, description };
  const data = project(raw);
  assert.equal(data.external.exists, sample.external.exists);
  assert.deepEqual(data.description, sample.description);
  assert.deepEqual(data.launcherDataSchema, sample.launcherDataSchema);
  assert.doesNotMatch(JSON.stringify(data), /unused|cafe/);
  assert.throws(() => project({ ...raw, launcherDataSchema: '0x' + word(32) + word(96) + word(129) }));
  assert.throws(() => project({ ...raw, description: '0x' + word(32) + word(500) }));
});

test('wrong-chain RPC stops the comparison before contract reads', async () => {
  await assert.rejects(captureComparison(async (url, calls) => {
    assert.match(url, /\.bnbchain\.org$/);
    assert.deepEqual(calls, [['eth_chainId',[]], ['eth_getBlockByNumber',['finalized',false]]]);
    return ['0x38', { number: '0x1234' }];
  }), /Expected chain 97/);
});
