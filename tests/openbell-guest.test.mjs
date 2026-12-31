import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toEventSelector, toFunctionSelector } from 'viem';
import { verifyGuest, replay } from '../scripts/openbell-guest.mjs';

const record = verifyGuest();
const p = record.publicVerification;
const word = n => BigInt(n).toString(16).padStart(64, '0');
const hex = n => '0x' + word(n);
const contract = {
  book: '0x73f0206c779a7bd024e81744dd1f5e1216480ddf',
  token: '0xbd2106a6d436bfb424c98f0486c96e948825310d',
  core: '0x9b5f27951ce989dee426ac236f0d8880f7280f12',
  auction: '0x19ed513028a97452de06bc6b862a31ef59f8cc1f',
  launcher: '0x469e7730a3ea1d2b36d21dd97c0f8f7307e76b74',
};
const {book, token, core, auction, launcher} = contract;
const guest = '0x' + '01'.repeat(20), operator = '0x' + '02'.repeat(20);

// Synthetic logs omit unrelated events and encrypted payloads. No network calls in tests.
function fixture() {
  const header = (number, hash, utc) => ({number, hash, timestamp: Date.parse(utc)/1000});
  const anchor = header(p.finalizedBlock, p.finalizedHash, p.asOfUTC);
  const headers = ['0x61', anchor, anchor, ...p.evidence.map(e => header(e.block,e.blockHash,e.utc))];
  const inputs = [
    '0x5eaba9e5',
    toFunctionSelector('submitBuy(bytes32,uint64,bytes32,bytes32,bytes)') + word(42) + word(1),
    toFunctionSelector('settle(uint64,bytes,bytes)') + word(1),
    toFunctionSelector('execute()'),
    toFunctionSelector('prepareClaim(uint256)') + word(0),
    toFunctionSelector('claim(uint256[])') + word(32) + word(1) + word(0),
  ];
  const pairs = p.evidence.map(({txHash, blockHash, block}, i) => {
    const fields = {to:i ? book : launcher, from:i===1 ? guest : operator, blockHash, blockNumber:block};
    const tx = {...fields, chainId:'0x61', hash:txHash, input:inputs[i]};
    const rc = {...fields, status:'0x1', transactionHash:txHash, logs:[]};
    return [tx,rc];
  });
  function event(i, address, signature, indexed, data = []) {
    const [,rc] = pairs[i];
    const {blockHash, transactionHash} = rc;
    const first = signature.startsWith('0x') ? signature : toEventSelector(signature);
    const topics = [first, ...indexed.map(hex)];
    rc.logs.push({address, blockHash, transactionHash, removed:false, topics, data:'0x'+data.map(word).join('')});
  }
  event(0,core,'0x7dae4dcd1b20eb0445e7cc1d02b3e2e7f32fa63081a0e764732c269f2b8f228f',[9200002,operator,token]);
  event(0,auction,'Registered(address,address,address,address)',[token,book]);
  event(1,book,'Submitted(uint256,uint64,address,bool)',[0,1,guest],[1]);
  event(3,book,'Bought(uint64,uint256,uint64,uint256)',[],[1,1,1,0]);
  event(3,core,'TradeExecuted(address,address,uint256,bool,address,address,'+'uint256,'.repeat(11)+'uint256)',[token,book,9200002],[1]);
  event(5,book,'Claimed(uint256,bool)',[0],[0]);
  const receipt = claimed => hex(guest)+word(1)+word(1)+word(claimed)+word(0).repeat(10);
  const state = [hex(book),hex(token),hex(9),hex(3)+word(0),receipt(1),receipt(0),receipt(0),receipt(1),anchor];
  const run = async (url,calls) => {
    assert(record.rpcProviders.includes(url));
    for (const [method] of calls)
      assert(['eth_chainId','eth_getTransactionByHash','eth_getTransactionReceipt','eth_getBlockByNumber','eth_call'].includes(method));
    if (calls[0][0] === 'eth_chainId') return headers;
    if (calls[0][0] === 'eth_getTransactionByHash') {
      assert.deepEqual(calls.filter((_,i) => i%2).map(([,args]) => args[0]),p.evidence.map(e => e.txHash));
      return pairs.flat();
    }
    assert.equal(url,p.order0States[0].provider);
    assert.deepEqual(calls.slice(4,8).map(([,args]) => Number(args[1])),
      [p.finalizedBlock, ...[1,3,5].map(i => p.evidence[i].block)]);
    return state;
  };
  return {headers,pairs,state,run};
}

test('six distinct OpenBell records stay separate from the local fill observation', () => {
  assert.equal(p.evidence.length,6);
  assert.match(record.scope,/Third-party OpenBell/);
  assert.equal(p.checks.hasFill, undefined);
  for (const mutation of [
    r => r.publicVerification.evidence.reverse(),
    r => r.publicVerification.evidence[0].url = 'https://example.com',
    r => r.rpcProviders.pop(),
    r => r.localObservation.scope = 'public proof',
    r => r.publicVerification.checks.hasFill = true,
  ]) {
    const altered = structuredClone(record);
    mutation(altered);
    assert.throws(() => verifyGuest(altered),assert.AssertionError);
  }
});

test('read-only replay links order 0 to batch 1 even with an operator-submitted claim', async () => {
  assert.equal(await replay(record,fixture().run), record);
});

test('wrong chain, headers, selectors, book, batch, trader, receipt owner or refund cannot pass', async () => {
  for (const mutation of [
    f => f.headers[0] = '0x38',
    f => f.headers[4].hash = hex(0),
    f => f.pairs[0][1].logs[1].topics[2] = hex(core),
    f => f.pairs[1][1].logs[0].topics[3] = hex(operator),
    f => f.pairs[2][0].input = '0x396ecb91'+word(2),
    f => f.pairs[3][1].logs[1].topics[2] = hex(token),
    f => f.pairs[3][1].logs[1].data = hex(0),
    f => f.pairs[4][0].input = '0x7702f365'+word(1),
    f => f.pairs[5][1].status = '0x0',
    f => f.pairs[5][1].logs[0].removed = true,
    f => f.pairs[5][1].logs[0].data = hex(1),
    f => f.state[2] = hex(8),
    f => f.state[4] = f.state[4].replace(hex(guest),hex(operator)),
    f => f.state[7] = f.state[6],
  ]) {
    const f = fixture();
    mutation(f);
    await assert.rejects(replay(record,f.run), assert.AssertionError);
  }
});
