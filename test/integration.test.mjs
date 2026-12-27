import {test} from 'node:test';
import assert from 'node:assert/strict';
import {payInvoiceWithShieldedZec} from '../src/zcash-adapter.mjs';
import {allocateProRataWithCap} from '../src/fourmeme-sim.mjs';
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
