import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

export function assertDry(policy) {
  assert.equal(policy.mode,'dry-run');
  assert.equal(policy.allowBroadcast,false);
  for(const rail of ['zec','hinkal']){
    assert.equal(policy[rail].manualApproval,false);
    assert.deepEqual(policy[rail].reviewRangeUSD,[1,5]);
  }
}

export function readData(relative) {
  return JSON.parse(readFileSync(new URL('../'+relative,import.meta.url),'utf8'));
}
export function example() {
  assertDry(readData('review-policy.json'));
  const {receipt:r}=readData('report/dryrun.receipt.json');
  assert.equal(r.simulated,true);
  assert.equal(r.bnbAnchor.chainId,97);
  assert.equal(r.bnbAnchor.status,'PENDING_ANCHOR');
  assert.equal(r.bnbAnchor.txHash,null);
  assert.equal(r.bnbAnchor.contract,null);
  assert.equal(r.bnbAnchor.receiptHash,r.receiptHash);
  assert.equal(r.bnbAnchor.criteriaHash,r.invoice.criteriaHash);
  for(const hash of [r.receiptHash,r.invoice.criteriaHash]){
    assert.match(hash,/^0x[a-f0-9]{64}$/);
    assert(BigInt(hash)>0n);
  }
  return {receiptHash:r.receiptHash,criteriaHash:r.invoice.criteriaHash};
}
