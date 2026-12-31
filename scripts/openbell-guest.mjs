// Third-party OpenBell guest auction. Never invoke its live guest loop here.
// ABI reference: https://github.com/sidecoo/openbell/blob/main/scripts/lib/zamaRelayer.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { batch } from '../adapters/flap.mjs';

const source = new URL('../evidence/openbell-guest.json', import.meta.url);
const steps = ['launch', 'submitBuy', 'settle', 'execute', 'prepareClaim', 'claim'];
const snapshotDigest = 'fe14be9e6f838c5ae55a54433a2f3f5a6fd2a5dbcd8251636283edb00f9ab790';

// This digest pins the captured file and its RPC destinations. Only --replay queries the chain.
export function verifyGuest(record = JSON.parse(readFileSync(source, 'utf8'))) {
  const { publicVerification: p, localObservation } = record;
  assert.equal(p.chainId, 97);
  assert.equal(record.matchedPublicReceipts, steps.length);
  assert.deepEqual(p.evidence.map(e => e.step), steps);
  assert.equal(new Set(p.evidence.map(e => e.txHash)).size, steps.length);
  let previous = 0;
  for (const e of p.evidence) {
    assert.equal(e.status, 'success');
    assert.equal(e.url, 'https://testnet.bscscan.com/tx/' + e.txHash);
    assert(e.block > previous && e.block <= p.finalizedBlock);
    previous = e.block;
  }
  const c = p.checks;
  assert.equal(c.orderId, 0);
  assert.equal(c.batch, 1);
  assert.equal(c.orderCount, 3);
  assert.equal(c.phaseName, 'EXECUTED');
  assert.equal(c.tradePresetId, 9200002);
  assert.equal(c.prepareClaimId, c.orderId);
  assert.deepEqual(c.claimIds, [c.orderId]);
  assert.equal(c.claimedEventId, c.orderId);
  assert.equal(c.refundOnly, false);
  assert.equal(c.receiptClaimed, true);
  assert.equal(localObservation.hasFill, true);
  assert.match(localObservation.scope, /original guest run only/);
  assert.equal(createHash('sha256').update(JSON.stringify(record)).digest('hex'), snapshotDigest);
  return record;
}

const core = '0x9b5f27951ce989dee426ac236f0d8880f7280f12';
const auction = '0x19ed513028a97452de06bc6b862a31ef59f8cc1f';
const launcher = '0x469e7730a3ea1d2b36d21dd97c0f8f7307e76b74';
const book = '0x73f0206c779a7bd024e81744dd1f5e1216480ddf';
const token = '0xbd2106a6d436bfb424c98f0486c96e948825310d';
const topics = {
  TokenCreated:  '0x7dae4dcd1b20eb0445e7cc1d02b3e2e7f32fa63081a0e764732c269f2b8f228f',
  Registered:    '0x80f14537f293579e836d1dd2a841c8bd34883f234c60e5603dba99c52bdc2a0c',
  Submitted:     '0x362236df28f0dac1348b2fffac475eae1ff04b1ac7202fb0ae63385ca216555c',
  Bought:        '0x82b4b2bd9b3d0c2c24132537bd8862ac79821ae11cee27b2e5f2224982d887f8',
  TradeExecuted: '0x8728ba77a8dc0cbf185f23fe65b61fc658a37975e027062c3114394222a10f3f',
  Claimed:       '0x09df812ba7188e56719168c531ec106e5e6b42706ff8a7f54c8033b4c93acef7',
};
const word = n => BigInt(n).toString(16).padStart(64, '0');
const topic = n => '0x' + word(n);
const hex = n => '0x' + n.toString(16);
const header = n => ['eth_getBlockByNumber', [hex(n), false]];
const time = b => new Date(Number(b.timestamp) * 1000).toISOString();

function event(rc, address, name) {
  const matches = rc.logs.filter(l => l.address === address && l.topics[0] === topics[name]);
  assert.equal(matches.length, 1, name);
  const [log] = matches;
  assert.equal(log.removed, false);
  assert.equal(log.transactionHash, rc.transactionHash);
  assert.equal(log.blockHash, rc.blockHash);
  return log;
}

function checkReceipts(p, pairs) {
  const receipts = {};
  for (const [i, e] of p.evidence.entries()) {
    const tx = pairs[2*i], rc = pairs[2*i + 1];
    assert.equal(tx.chainId, '0x61');
    assert.equal(tx.hash, e.txHash);
    assert.equal(rc.transactionHash, e.txHash);
    assert.equal(rc.status, '0x1');
    assert.equal(tx.to, i === 0 ? launcher : book);
    assert.equal(rc.to, tx.to);
    assert.equal(rc.from, tx.from);
    for (const obj of [tx, rc]) {
      assert.equal(obj.blockHash, e.blockHash);
      assert.equal(Number(obj.blockNumber), e.block);
    }
    receipts[e.step] = rc;
  }
  const [launch, , bid, , settle, , execute, , prepare, , claim] = pairs;
  const {orderId, batch: batchId, tradePresetId} = p.checks;
  const preset = topic(tradePresetId);
  assert.equal(launch.input.slice(0, 10), '0x5eaba9e5');
  const created = event(receipts.launch, core, 'TokenCreated');
  assert.equal(created.topics[1], preset);
  assert.equal(created.topics[3], topic(token));
  assert.deepEqual(event(receipts.launch, auction, 'Registered').topics.slice(1), [topic(token), topic(book)]);
  assert.equal(bid.input.slice(0, 10), '0x3f56e6cf');
  assert.equal(bid.input.slice(74, 138), word(batchId));
  const submitted = event(receipts.submitBuy, book, 'Submitted');
  assert.deepEqual(submitted.topics.slice(1), [topic(orderId), topic(batchId), topic(bid.from)]);
  assert.equal(submitted.data, topic(1));
  assert.equal(settle.input.slice(0, 74), '0x396ecb91' + word(batchId));
  assert.equal(execute.input, '0x61461954');
  const trade = event(receipts.execute, core, 'TradeExecuted');
  assert.deepEqual(trade.topics.slice(1), [topic(token), topic(book), preset]);
  assert.equal(trade.data.slice(0, 66), topic(1)); // isBuy
  const bought = event(receipts.execute, book, 'Bought');
  assert(BigInt(bought.data.slice(0, 66)) > 0n); // Batch lots only. No individual fill inference.
  assert.equal(prepare.input, '0x7702f365' + word(orderId));
  assert.equal(claim.input, '0x6ba4c138' + word(32) + word(1) + word(orderId));
  const claimed = event(receipts.claim, book, 'Claimed');
  assert.deepEqual(claimed.topics.slice(1), [topic(orderId)]);
  assert.equal(claimed.data, topic(0)); // refundOnly = false
  return bid.from;
}

// Only the archive is required to retain historical eth_call results.
// The guest's local decryption is outside the scope of every RPC check.
async function checkState(p, owner, read) {
  const {orderId, batch: batchId, orderCount, auctionPhase} = p.checks;
  const view = (to, data, block = p.finalizedBlock) => ['eth_call', [{to, data}, hex(block)]];
  const receipt = block => view(book, '0xa2aa4337' + word(orderId), block);
  const history = p.order0States[0].states;
  const [instance, asset, phase, counts, final, ...states] = await read([
    view(auction, '0x7ca81460' + word(token)), // book(token)
    view(book, '0xfc0c546a'), // token()
    view(auction, '0x4b3a2a6a' + word(token)), // phase(token)
    view(book, '0x92a623c5' + word(batchId)), // counts(batch)
    receipt(), ...history.map(h => receipt(h.block)), header(p.finalizedBlock),
  ]);
  assert.equal(states.pop().hash, p.finalizedHash);
  assert.equal(instance, topic(book));
  assert.equal(asset, topic(token));
  assert.equal(phase, topic(auctionPhase));
  assert.equal(counts, topic(orderCount) + word(0));
  for (const [i, bytes] of [...states, final].entries()) {
    const claimed = history[i]?.claimed ?? true;
    assert.equal(bytes.length, 2 + 14 * 64);
    assert(bytes.startsWith(topic(owner) + word(batchId) + word(1) + word(Number(claimed))),
      'Unexpected receipt owner, batch, side or claim flag');
  }
}

export async function replay(record = verifyGuest(), run = batch) {
  const {publicVerification: p, rpcProviders} = verifyGuest(record);
  const owners = await Promise.all(rpcProviders.map(async url => {
    const read = calls => run(url, calls);
    const [chain, tip, anchor, ...headers] = await read([
      ['eth_chainId', []], ['eth_getBlockByNumber', ['finalized', false]],
      header(p.finalizedBlock), ...p.evidence.map(e => header(e.block)),
    ]);
    assert.equal(chain, '0x61');
    assert(Number(tip.number) >= p.finalizedBlock);
    assert.equal(anchor.hash, p.finalizedHash);
    assert.equal(time(anchor), p.asOfUTC);
    for (const [i, e] of p.evidence.entries()) {
      assert.equal(Number(headers[i].number), e.block);
      assert.equal(headers[i].hash, e.blockHash);
      assert.equal(time(headers[i]), e.utc);
    }
    const pairs = await read(p.evidence.flatMap(({txHash}) => [
      ['eth_getTransactionByHash', [txHash]], ['eth_getTransactionReceipt', [txHash]],
    ]));
    const owner = checkReceipts(p, pairs);
    if (url === p.order0States[0].provider) await checkState(p, owner, read);
    return owner;
  }));
  assert(owners[0] === owners[1], 'Owner mismatch across RPC endpoints');
  return record;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const live = process.argv[2] === '--replay';
  const r = live ? await replay() : verifyGuest();
  const {orderId, batch: batchId, receiptClaimed} = r.publicVerification.checks;
  console.log(JSON.stringify({
    mode: live ? 'two receipt sources and one state archive' : 'offline snapshot',
    receipts: r.matchedPublicReceipts, orderId, batch: batchId, receiptClaimed,
    individualFill: 'local observation only',
  }));
}
