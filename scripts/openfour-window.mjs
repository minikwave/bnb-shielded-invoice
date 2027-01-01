// Offline review of a short BSC testnet window. No RPC, wallet or dependency needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const load = name => JSON.parse(readFileSync(new URL('../evidence/' + name + '.json', import.meta.url)));
const more = load('openfour-launch');
const topic = '0x7dae4dcd1b20eb0445e7cc1d02b3e2e7f32fa63081a0e764732c269f2b8f228f';
const selectors = {
  fourCore: '0x8ecad39d', token: '0xfc0c546a', quoteAsset: '0xfdf262b7',
  phase: '0xb1c9fe6e', initialSaleAmount: '0xa5ae7793', soldAmount: '0xfa1a5f59',
  remainingForSale: '0x13e4930d', isSoldOut: '0x2da5ea17', totalRaised: '0xc5c4744c',
};
const word = /^0x[0-9a-f]{64}$/;
const utc = seconds => new Date(seconds * 1000).toISOString();

// The first six bytes of keccak256(topic bytes) are 0x286b550183d1.
// Each big-endian pair selects a bit in the 2048-bit Ethereum log bloom.
export function possibleCreation(bloom) {
  assert.match(bloom, /^0x[0-9a-f]{512}$/);
  const value = BigInt(bloom);
  return [0x286b, 0x5501, 0x83d1].every(pair => (value & (1n << BigInt(pair & 2047))) !== 0n);
}

function verifyHeaders({ rpc, chain, control, finalized, headers, capturedAt, topic: signature }) {
  assert.equal(rpc, 'https://bsc-testnet-dataseed.bnbchain.org');
  assert.equal(chain, '0x61');
  assert.equal(signature, topic);
  assert.equal(signature, more.event.topic);
  assert.equal(control.number, more.event.block);
  assert.equal(control.hash, more.event.blockHash);
  assert.ok(possibleCreation(control.logsBloom), 'Historical positive control failed');
  assert.equal(headers.length, 32);
  assert.equal(finalized.number, 151662654);
  assert.equal(finalized.hash, '0xf865c249d97990aa69b91c1b87bb1b985022af91c49ec30d2d2050ff0f4a4d5d');
  assert.deepEqual(headers.at(-1), finalized);
  assert.ok(Date.parse(capturedAt) >= finalized.timestamp * 1000);
  const possibleBlocks = [];
  for (const [i, h] of headers.entries()) {
    assert.equal(h.number, finalized.number - 31 + i);
    assert.match(h.hash, word);
    assert.match(h.parentHash, word);
    assert.ok(Number.isSafeInteger(h.timestamp) && h.timestamp > 0);
    if (i) {
      assert.equal(h.parentHash, headers[i - 1].hash);
      assert.ok(h.timestamp >= headers[i - 1].timestamp);
    }
    if (possibleCreation(h.logsBloom)) possibleBlocks.push(h.number);
  }
  return { from: headers[0].number, to: finalized.number, fromUtc: utc(headers[0].timestamp),
    toUtc: utc(finalized.timestamp), blocks: headers.length, possibleBlocks };
}

function verifyList(list) {
  assert.equal(list.endpoint, 'https://four.meme/meme-api/v1/public/token/search');
  assert.deepEqual(list.query, { type: 'NEW', listType: 'NOR', pageIndex: 1,
    pageSize: 30, status: 'PUBLISH', sort: 'DESC' });
  assert.equal(list.status, 200);
  assert.equal(list.code, 0);
  assert.equal(list.records.length, list.query.pageSize);
  assert.ok(Number.isFinite(Date.parse(list.capturedAt)));
  for (const row of list.records) {
    assert.deepEqual(row, { networkCode: 0, chainId: null, version: 9 });
  }
  return { capturedAt: list.capturedAt, rows: list.records.length, networkCode: 0,
    chain97Identified: false };
}

function verifyVault(reads) {
  const { fields } = more.event;
  assert.equal(reads.length, Object.keys(selectors).length);
  const values = {};
  for (const [i, [name, data]] of Object.entries(selectors).entries()) {
    const read = reads[i];
    assert.equal(read.name, name);
    assert.equal(read.to, fields.vault);
    assert.equal(read.data, data);
    assert.match(read.result, word);
    values[name] = BigInt(read.result);
  }
  assert.equal(values.fourCore, BigInt(more.event.emitter));
  assert.equal(values.token, BigInt(fields.token));
  assert.equal(values.quoteAsset, BigInt(fields.quoteAsset));
  assert.equal(values.phase, 3n);
  assert.equal(values.isSoldOut, 1n);
  assert.equal(values.initialSaleAmount, BigInt(fields.saleAmount));
  assert.equal(values.soldAmount + values.remainingForSale, values.initialSaleAmount);
  assert.equal(values.remainingForSale, 0n);
  assert.equal(values.totalRaised, BigInt(fields.raiseAmount));
  return { project: 'MORE', phase: 'Migrated', soldOut: true,
    soldTokenUnits: String(values.soldAmount), remainingTokenUnits: String(values.remainingForSale),
    quoteAsset: fields.quoteAsset, targetQuoteUnits: fields.raiseAmount,
    raisedQuoteUnits: String(values.totalRaised), deadlineUtc: null, requiredBid: null,
    permissionVerified: false };
}

export function reviewWindow(snapshot = load('openfour-window')) {
  return { window: verifyHeaders(snapshot), publicList: verifyList(snapshot.list),
    thirdParty: verifyVault(snapshot.reads), activeParticipationVerified: false };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log(JSON.stringify(reviewWindow(), null, 2));
}
