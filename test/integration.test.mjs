import {test} from 'node:test';
import assert from 'node:assert/strict';
import {payInvoiceWithShieldedZec} from '../src/zcash-adapter.mjs';
import {allocateProRataWithCap, runSealedBidSimulation} from '../src/fourmeme-sim.mjs';
import {fixtureRoundId} from '../adapters/openfour-round.mjs';
import {computeReceiptHash,validatePublicReceipt} from '../src/receipt.mjs';
import {buildAnchorCalldata,decodeAnchorCalldata} from '../src/bnb-anchor.mjs';
import {HINKAL} from '../src/config.mjs';
import {keccak256} from 'viem';
import {assertDry,readData,example} from '../scripts/invoice.mjs';
import {fixturePreview} from '../adapters/fixture.mjs';

test('arbitrary wallet objects stop before any send, including mock labels',async()=>{
  let touched=false;
  for(const provider of [{},{__mock:true}]) {
    const adapter={provider,isConnected:true,signAndSendTransaction(){touched=true}};
    await assert.rejects(payInvoiceWithShieldedZec(adapter,{}),e=>e.code==='LIVE_DISABLED');
  }
  assert.equal(touched,false);
});
test('both payment reviews remain disabled, including after editing a flag',()=>{
  const p=readData('review-policy.json');assertDry(p);
  assert.equal(HINKAL.realFundsAllowed,false);
  assert.deepEqual([HINKAL.amountFloorUsd,HINKAL.amountCapUsd],[1,5]);
  for(const rail of ['zec','hinkal']){
    assert.throws(()=>assertDry({...p,[rail]:{...p[rail],manualApproval:true}}));
    assert.throws(()=>assertDry({...p,[rail]:{...p[rail],reviewRangeUSD:[1,6]}}));
  }
  assert.throws(()=>assertDry({...p,allowBroadcast:true}));
});
test('a capped bid gets no rounding dust above its cap',()=>{
  const {allocations,unallocated}=allocateProRataWithCap([5n,1n],3n,2n);
  assert.deepEqual(allocations,[2n,1n]);assert.equal(unallocated,0n);
  assert.throws(()=>allocateProRataWithCap([-1n],1n,1n));
});
test('small synthetic rounds conserve supply and honor every cap',()=>{
  for(let t=0n;t<=14n;t++) for(let c=0n;c<6n;c++) {
    const bids=[13n,7n,3n,2n,0n];
    const {allocations,unallocated}=allocateProRataWithCap(bids,t,c);
    assert.equal(allocations.reduce((a,b)=>a+b,unallocated),t);
    assert(allocations.every((a,i)=>a>=0n&&a<=c&&a<=bids[i]));
  }
});
test('Helper3 fixture feeds both the round and the invoice dry run',async()=>{
  const preview=await fixturePreview(),round=readData('report/fourmeme-sim.json');
  assert.deepEqual(preview,round.fixtureAsset);
  assert.equal(round.tamperCheck.rejectedAllocationWei,'0');
  const steps=readData('report/dryrun.summary.json').steps;
  assert.equal(steps.length,8);assert(steps.every(s=>s.ok));
  assert.deepEqual(steps[7].fixtureAsset,preview);
});
test('receipt core, calldata, simulation input and generated public digest agree',()=>{
  const {receipt}=readData('report/dryrun.receipt.json');
  assert.equal(validatePublicReceipt(receipt).ok,true);
  assert.equal(computeReceiptHash(receipt),receipt.receiptHash);
  const args=example(),encoded=buildAnchorCalldata(args);
  assert.deepEqual(decodeAnchorCalldata(encoded),args);
  assert.equal(keccak256(encoded),receipt.bnbAnchor.calldataHash);
  assert.equal((encoded.length-2)/2,68);
});

test('OpenFour model rejects incompatible synthetic creation, runtime and policy fields', () => {
  const sample = readData('adapters/openfour.fixture.json');
  for (const change of [
    x => x.mode = 'live', x => x.chainId = 56, x => x.created.address = x.created.args.token,
    x => x.read.result.paused = true, x => x.read.result.exists = false,
    x => x.read.token = x.core, x => x.read.result.presetId = '8',
    x => x.read.result.vault = x.core, x => x.read.result.createBlock = '102',
    x => x.read.result.saleAmount = '7', x => x.rules.revealUntil = '150',
    x => x.rules.supplyWei = '2500000000000000001', x => x.rules.capWei = '0',
  ]) {
    const copy = structuredClone(sample);
    change(copy);
    assert.throws(() => fixtureRoundId(copy));
  }
});

test('A synthetic OpenFour round binds the launch and cap to the bid commitment', () => {
  const sample = readData('adapters/openfour.fixture.json');
  const roundId = fixtureRoundId(sample);
  assert.match(roundId, /^0x[a-f0-9]{64}$/);
  const participants = [{bidder:sample.created.args.token, bidAmountWei:123n, salt:'0x'+'44'.repeat(32)}];
  const run = id => runSealedBidSimulation({roundId:id, participants}).participants[0];
  assert.equal(run(roundId).revealed, true);
  const different = structuredClone(sample);
  different.rules.capWei = '400000000000000000';
  assert.notEqual(run(roundId).commitment, run(fixtureRoundId(different)).commitment);
  sample.read.token = sample.created.args.token = '0x'+'55'.repeat(20);
  assert.notEqual(run(roundId).commitment, run(fixtureRoundId(sample)).commitment);
});
