// Replay a bounded testnet window. Only public launch terms are retained.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { batch } from '../adapters/flap.mjs';

const portal = '0x000042108465206185A077Edc3F3fd2b49060000';
const rpc = 'https://bsc-testnet-rpc.publicnode.com';
const topic = '0xea7f50fa3b1e6ae1ab196f7eac047851a7e3ae23feb2ec0c8098f4ca1181ca03';
const first = 151657593;
const last = 151662592;
const lastHash = '0xc05f78fbd1604221235b163ede883ecb8b3c843d5010f3eed259f66881eeabeb';
const drawFactory = '0x1ff77902becdca7cad62554ecaa62123fc8d97ad';
const quote = '0x190c989d5665a0e404b444b53cae9abcfb600157';
const zero = '0x' + '0'.repeat(40);
const read = name => JSON.parse(readFileSync(new URL('../evidence/' + name + '.json', import.meta.url)));
const previous = read('flap-recheck').externalCreation;
const schema = read('launch-comparison').observations[0].results.launcherDataSchema;
const drawSchema = [
  ['name','string',0], ['symbol','string',0], ['meta','metadata',0], ['quoteToken','address',0],
  ['ticketPrice','uint256',18], ['seats','uint256',0], ['closesAt','time',0],
  ['claimWindow','uint256',0], ['taxBps','uint256',0], ['gate','address',0],
];
const tag = n => '0x' + n.toString(16);
const utc = seconds => new Date(Number(seconds) * 1000).toISOString();
const block = n => ['eth_getBlockByNumber', [tag(n), false]];
const view = (to, data) => ['eth_call', [{ to, data }, tag(last)]];
const arg = address => address.slice(2).padStart(64, '0');

function words(hex) {
  assert.match(hex, /^0x(?:[a-f0-9]{64})+$/);
  const data = Buffer.from(hex.slice(2), 'hex');
  function word(offset) {
    assert.ok(Number.isSafeInteger(offset) && offset >= 0 && offset % 32 === 0 && offset+32 <= data.length);
    return '0x' + data.subarray(offset, offset+32).toString('hex');
  }
  function count(offset) {
    const n = Number(word(offset));
    assert.ok(Number.isSafeInteger(n));
    return n;
  }
  function address(offset) {
    const raw = word(offset);
    assert.match(raw, /^0x0{24}[0-9a-f]{40}$/);
    return '0x' + raw.slice(-40);
  }
  function text(offset) {
    const size = count(offset);
    const end = offset+32+size;
    const next = Math.ceil(end / 32) * 32;
    assert.ok(next <= data.length && data.subarray(end,next).every(b => b === 0));
    return new TextDecoder('utf8', { fatal: true }).decode(data.subarray(offset+32, end));
  }
  return { count, text, address, decimal: offset => BigInt(word(offset)).toString() };
}

function checkSchema(raw, expected) {
  const { count, text } = words(raw);
  assert.equal(count(0), 32);
  assert.equal(count(96), 0); // single struct
  const fields = 32 + count(64);
  assert.equal(count(fields), expected.length);
  const base = fields+32;
  expected.forEach(([name,type,decimals], i) => {
    const entry = base + count(base+32*i);
    assert.equal(text(entry+count(entry)), name);
    assert.equal(text(entry+count(entry+32)), type);
    assert.equal(count(entry+96), decimals);
    const help = text(entry+count(entry+64));
    if (name === 'saleDuration') assert.equal(help, 'Commit window in seconds');
    if (name === 'gate') assert.match(help, /zero address: open to all/i);
  });
}

// newLauncher(address,bytes), with one abi.encode(struct) inside bytes.
export function creation(input, factory) {
  assert.equal(input.slice(0,10), '0x2d9bc0de');
  const { count, text, address, decimal } = words('0x' + input.slice(10));
  assert.equal(address(0), factory);
  assert.equal(count(32), 64);
  assert.equal(count(64), (input.length-10)/2 - 96);
  assert.equal(count(96), 32);
  const start = 128;
  const isShld = factory === previous.factory.toLowerCase();
  assert.ok(isShld || factory === drawFactory);
  assert.equal(count(start), 32 * (isShld ? schema : drawSchema).length);
  const symbol = text(start+count(start+32));
  if (isShld) return {
    symbol, denominationWei: decimal(start+128), minCommits: count(start+160),
    maxCommits: count(start+192), saleDuration: count(start+224),
  };
  return {
    symbol, quoteToken: address(start+96), ticketPriceRaw: decimal(start+128),
    seats: count(start+160), closesAt: utc(count(start+192)), gate: address(start+288),
  };
}

function terms(raw) {
  const { symbol, quoteToken, targetRaise } = JSON.parse(raw);
  assert.match(symbol, /^[A-Z0-9]{1,12}$/);
  assert.match(quoteToken, /^0x[0-9a-f]{40}$/);
  assert.match(targetRaise, /^[1-9][0-9]{0,77}$/);
  return { symbol, quoteToken, targetRaise };
}

function parseLog(log) {
  assert.equal(log.address, portal.toLowerCase());
  assert.deepEqual(log.topics, [topic]);
  assert.ok(!log.removed);
  const { count, text, address } = words(log.data);
  assert.equal(count(96), 128);
  return { txHash: log.transactionHash, block: Number(log.blockNumber), blockHash: log.blockHash,
    logIndex: Number(log.logIndex), launcher: address(0), factory: address(32), ...terms(text(128)) };
}

export function classify(at, close) {
  if (close === null) return 'unknown';
  assert.equal(new Date(at).toISOString(), at);
  assert.equal(new Date(close).toISOString(), close);
  return Date.parse(at) < Date.parse(close) ? 'before-close' : 'past-close';
}

export async function capture(run = batch) {
  const [chain] = await run(rpc, [['eth_chainId', []]]);
  assert.equal(chain, '0x61');
  const [lo, hi, receipt, logs] = await run(rpc, [
    block(first), block(last), ['eth_getTransactionReceipt', [previous.txHash]],
    ['eth_getLogs', [{ address: portal, topics: [topic], fromBlock: tag(first), toBlock: tag(last) }]],
  ]);
  assert.equal(lo.number, tag(first));
  assert.equal(hi.number, tag(last));
  assert.equal(hi.hash, lastHash);
  const range = { fromBlock: first, toBlock: last, fromHash: lo.hash, toHash: hi.hash,
    fromTime: utc(lo.timestamp), toTime: utc(hi.timestamp) };
  assert.equal(receipt.status, '0x1');
  assert.equal(receipt.transactionHash, previous.txHash);
  assert.equal(receipt.blockHash, previous.blockHash);
  assert.equal(logs.length, 6);
  const sample = parseLog(receipt.logs.find(l => Number(l.logIndex) === previous.logIndex));
  assert.equal(sample.launcher, previous.launcher.toLowerCase());
  assert.equal(sample.factory, previous.factory.toLowerCase());
  assert.equal(sample.txHash, previous.txHash);
  const events = [sample, ...logs.map(parseLog)];
  const [shield, draw] = await run(rpc, [sample.factory, drawFactory].map(f => view(f,'0x4fae2369')));
  checkSchema(shield, schema);
  checkSchema(draw, drawSchema);
  const inputs = await run(rpc, events.map(e => ['eth_getTransactionByHash', [e.txHash]]));
  const blocks = await run(rpc, events.map(e => block(e.block)));
  const registrations = await run(rpc, events.map(e => view(portal, '0x12522885'+arg(e.launcher))));
  const descriptions = await run(rpc, events.map(e => view(e.launcher, '0x7284e416')));
  const [shld, ...launches] = events.map((e,i) => {
    const tx = inputs[i], header = blocks[i];
    assert.equal(tx.hash, e.txHash);
    assert.equal(tx.blockHash, e.blockHash);
    assert.equal(tx.blockNumber, tag(e.block));
    assert.equal(header.hash, e.blockHash);
    assert.equal(header.number, tx.blockNumber);
    assert.equal(words(registrations[i]).address(0), e.factory);
    const d = words(descriptions[i]);
    assert.equal(d.count(0), 32);
    const { symbol, quoteToken, targetRaise } = e;
    assert.deepEqual(terms(d.text(32)), { symbol, quoteToken, targetRaise });
    const row = { ...e, createdAt: utc(header.timestamp) };
    if (tx.to !== portal.toLowerCase()) {
      assert.equal(symbol, 'JJJJ');
      return { ...row, direct: false, status: 'unknown', closesAt: null };
    }
    const args = creation(tx.input, e.factory);
    assert.equal(args.symbol, symbol);
    if (i === 0) {
      const estimatedClose = utc(Number(header.timestamp) + args.saleDuration);
      return { ...row, ...args, estimatedClose,
        status: classify(range.toTime, estimatedClose) === 'before-close' ? 'before-estimated-close' : 'past-estimated-close' };
    }
    assert.equal(args.quoteToken, quoteToken);
    return { ...row, ...args, direct: true, status: classify(range.toTime, args.closesAt) };
  });
  const candidate = launches.find(e => e.symbol === 'STRAW5');
  assert.equal(candidate.quoteToken, quote);
  const [ticker, precision, balance, native, pinned] = await run(rpc, [
    view(quote,'0x95d89b41'), view(quote,'0x313ce567'), view(quote,'0x70a08231'+arg(candidate.launcher)),
    ['eth_getBalance', [shld.launcher, tag(last)]], block(last),
  ]);
  assert.equal(pinned.hash, lastHash);
  shld.launcherBalanceWei = BigInt(native).toString();
  const straw5 = { ...candidate, quoteSymbol: words(ticker).text(32),
    quoteDecimals: words(precision).count(0), launcherBalanceRaw: words(balance).decimal(0) };
  const report = { schema: 'flap-window/v1', chainId: 97, portal, rpc, topic, range,
    shld, launches, straw5, participationConfirmed: false, txHash: null };
  validate(report);
  return report;
}

export function validate(report = read('flap-window')) {
  const { range, shld, launches, straw5 } = report;
  assert.equal(report.schema, 'flap-window/v1');
  assert.equal(report.chainId, 97);
  assert.equal(report.portal, portal);
  assert.equal(report.rpc, rpc);
  assert.equal(report.topic, topic);
  assert.equal(report.participationConfirmed, false);
  assert.equal(report.txHash, null);
  assert.equal(range.fromBlock, first);
  assert.equal(range.toBlock, last);
  assert.equal(range.toHash, lastHash);
  assert.equal(range.fromTime, '2026-12-31T09:03:14.000Z');
  assert.equal(range.toTime, '2026-12-31T09:40:49.000Z');
  assert.equal(shld.block, previous.block);
  assert.equal(shld.blockHash, previous.blockHash);
  assert.equal(shld.txHash, previous.txHash);
  assert.equal(shld.launcher, previous.launcher.toLowerCase());
  assert.equal(shld.factory, previous.factory.toLowerCase());
  assert.equal(shld.symbol, 'SHLD');
  assert.equal(shld.quoteToken, zero);
  assert.equal(shld.createdAt, '2026-12-23T07:49:11.000Z');
  assert.equal(shld.saleDuration, 2592000);
  assert.equal(shld.estimatedClose, utc(Date.parse(shld.createdAt)/1000 + shld.saleDuration));
  assert.equal(classify(range.toTime, shld.estimatedClose), 'before-close');
  assert.equal(shld.status, 'before-estimated-close');
  assert.equal(shld.denominationWei, '500000000000000000');
  assert.equal(shld.minCommits, 6);
  assert.equal(shld.maxCommits, 6);
  assert.equal(shld.targetRaise, '3000000000000000000');
  assert.equal(BigInt(shld.denominationWei)*BigInt(shld.maxCommits), BigInt(shld.targetRaise));
  assert.equal(shld.launcherBalanceWei, '0');
  assert.deepEqual(launches.map(e => e.symbol), ['JJJJ','STRAW1','STRAW2','SEEN','FEW','STRAW5']);
  assert.equal(new Set(launches.map(e => e.txHash)).size, launches.length);
  for (const [i, e] of launches.entries()) {
    assert.match(e.txHash, /^0x[0-9a-f]{64}$/);
    assert.match(e.blockHash, /^0x[0-9a-f]{64}$/);
    assert.ok(e.block >= first && e.block <= last);
    assert.ok(e.createdAt >= range.fromTime && e.createdAt <= range.toTime);
    assert.equal(e.status, classify(range.toTime, e.closesAt));
    assert.equal(e.direct, i !== 0);
    if (!e.direct) {
      assert.equal(e.closesAt, null);
      continue;
    }
    assert.equal(e.factory, drawFactory);
    assert.equal(e.gate, zero);
    assert.equal(e.status, e.symbol === 'STRAW5' ? 'before-close' : 'past-close');
    assert.equal(e.quoteToken, e.symbol === 'FEW' ? zero : quote);
    assert.equal(BigInt(e.ticketPriceRaw)*BigInt(e.seats), BigInt(e.targetRaise));
  }
  const { quoteSymbol, quoteDecimals, launcherBalanceRaw, ...terms } = straw5;
  assert.deepEqual(terms, launches.at(-1));
  assert.equal(straw5.closesAt, '2027-01-03T09:31:33.000Z');
  assert.equal(straw5.ticketPriceRaw, '500000000000000000000');
  assert.equal(straw5.seats, 6);
  assert.equal(quoteSymbol, 'USD');
  assert.equal(quoteDecimals, 18);
  assert.equal(launcherBalanceRaw, '6000000000000000000000');
  // Pin all projected fields including source hashes. A replay must match the archived sample.
  const digest = createHash('sha256').update(JSON.stringify(report)).digest('hex');
  assert.equal(digest, 'b5d933a766a77d1c8d8afa1d69c1850000fbf1ebf6de5244067b549f381da714');
  return report;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv[2] === '--replay') console.log(JSON.stringify(await capture(), null, 2));
  else {
    const { range, shld, launches } = validate();
    console.log('BSC testnet', range.fromBlock, 'through', range.toBlock, 'as of', range.toTime);
    for (const e of launches) console.log(e.symbol, e.status, e.closesAt ?? 'indirect creation');
    console.log('SHLD estimated close', shld.estimatedClose, '· participation unverified');
  }
}
