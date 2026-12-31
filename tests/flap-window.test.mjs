import assert from 'node:assert/strict';
import test from 'node:test';
import { capture, classify, creation, validate } from '../scripts/flap-window.mjs';

const word = n => BigInt(n).toString(16).padStart(64, '0');
const string = s => word(s.length)+Buffer.from(s).toString('hex').padEnd(64, '0');
function input(factory, symbol, fields) {
  const offset = (3+fields.length)*32;
  const data = [32, offset, offset+64, offset+128, ...fields].map(word).join('') +
    string('Example') + string(symbol) + string('CID');
  return '0x2d9bc0de' + [factory, 64, data.length/2].map(word).join('') + data;
}

test('one explicit future cutoff, four past cutoffs, one unknown and a separate estimate', () => {
  const r = validate();
  assert.equal(r.range.toBlock-r.range.fromBlock+1, 5000);
  assert.ok(r.shld.block < r.range.fromBlock);
  assert.equal(r.shld.estimatedClose, '2027-01-22T07:49:11.000Z');
  assert.equal(r.shld.closesAt, undefined);
  assert.deepEqual(r.launches.filter(e => e.status === 'before-close').map(e => e.symbol), ['STRAW5']);
  assert.equal(r.launches.filter(e => e.status === 'past-close').length, 4);
  assert.equal(r.launches[0].status, 'unknown');
  assert.equal(r.participationConfirmed, false);
  assert.equal(r.txHash, null);
  assert.doesNotMatch(JSON.stringify(r), /creator|participant|calldata|description|authSig|salt|remainingSeats/i);
});

test('cutoff comparisons use pinned UTC and exclude the boundary', () => {
  const t = '2027-01-03T09:31:33.000Z';
  assert.equal(classify(t, null), 'unknown');
  assert.equal(classify(t, t), 'past-close');
  assert.equal(classify('2027-01-03T09:31:32.999Z', t), 'before-close');
  assert.throws(() => classify('invalid', t));
});

test('creation decoder separates seconds from absolute times and validates the envelope', () => {
  const { shld, straw5 } = validate();
  const data = input(shld.factory, 'SHLD', [1, 500000000000000000n, 6, 6, 2592000]);
  assert.deepEqual(creation(data, shld.factory), {
    symbol: 'SHLD', denominationWei: '500000000000000000', minCommits: 6, maxCommits: 6, saleDuration: 2592000,
  });
  const draw = input(straw5.factory, 'STRAW5', [straw5.quoteToken, 500000000000000000000n, 6, 1798968693, 600, 100, 0]);
  assert.equal(creation(draw, straw5.factory).closesAt, straw5.closesAt);
  assert.throws(() => creation(data, straw5.factory));
  assert.throws(() => creation(data.slice(0, -64), shld.factory));
  assert.throws(() => creation(data.replace(word(320), word(321)), shld.factory));
  assert.throws(() => creation(data.replace('2d9bc0de','00000000'), shld.factory));
});

test('a token balance and winner count are not a capacity or acceptance claim', () => {
  const { straw5 } = validate();
  const unit = 10n ** BigInt(straw5.quoteDecimals);
  assert.equal(BigInt(straw5.ticketPriceRaw), 500n*unit);
  assert.equal(BigInt(straw5.launcherBalanceRaw), 6000n*unit);
  assert.equal(straw5.seats, 6);
  assert.equal(straw5.remainingSeats, undefined);
  assert.equal(straw5.participants, undefined);
});

test('edits to scope, sources, terms, outcome or balances fail offline', () => {
  for (const change of [
    r => r.chainId = 56, r => r.range.toBlock++, r => r.range.fromTime = r.range.toTime,
    r => r.shld.saleDuration++, r => r.shld.estimatedClose = r.straw5.closesAt,
    r => r.launches[0].closesAt = r.straw5.closesAt, r => r.launches.pop(),
    r => r.launches[1].txHash = '0x'+'a'.repeat(64), r => r.straw5.quoteDecimals = 6,
    r => r.straw5.gate = r.shld.launcher, r => r.straw5.launcherBalanceRaw = '0',
    r => r.participationConfirmed = true, r => r.txHash = r.straw5.txHash,
  ]) {
    const data = validate();
    change(data);
    assert.throws(() => validate(data), assert.AssertionError);
  }
});

test('replay stops on any other network before requesting launch data', async () => {
  let count = 0;
  await assert.rejects(capture(async (url, calls) => {
    count++;
    assert.equal(url, 'https://bsc-testnet-rpc.publicnode.com');
    assert.deepEqual(calls, [['eth_chainId', []]]);
    return ['0x38'];
  }), assert.AssertionError);
  assert.equal(count, 1);
});
