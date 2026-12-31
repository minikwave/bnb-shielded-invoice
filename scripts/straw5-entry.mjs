import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {batch} from '../adapters/flap.mjs';
import {validate} from './flap-window.mjs';

const source = new URL('../evidence/straw5-entry.json',import.meta.url);
const {straw5:launch} = validate();
const word = n => BigInt(n).toString(16).padStart(64,'0');
const tag = n => '0x'+n.toString(16);
const usd = 500n * 10n**18n;
const entered = '0xb6fd8c45cc3179470a3187d092b90e5c003137b502dee828ed4aba08d714cec6';
const transfer = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const approved = '0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925';

// The digest pins the published snapshot, not chain authenticity. --replay checks the chain.
export function verifyEntry(r=JSON.parse(readFileSync(source,'utf8'))) {
  assert.equal(createHash('sha256').update(JSON.stringify(r)).digest('hex'),'8f47481c57c6bcd126c86d599e9d7f6cf9d570ef612629685f51e30e8a1346d7');
  assert.equal(r.chainId,97);
  assert.equal(r.launcher,launch.launcher);
  assert.equal(r.quote,launch.quoteToken);
  assert.equal(r.seats,launch.seats);
  assert.equal(r.closesUTC,launch.closesAt);
  assert(r.timeUTC<r.closesUTC && r.entryBlock>launch.block && r.readBlock>=r.entryBlock);
  assert.equal(r.tokenDebit, Number(BigInt(launch.ticketPriceRaw)/10n**18n));
  assert.equal(r.entryIndex+1,r.ordinal);
  assert.equal(r.ordinal,13);
  assert.equal(r.entered,true);
  assert.equal(r.remainingAllowance,'0');
  return r;
}

export function checkReceipt(r,tx,receipt,approval,prior) {
  verifyEntry(r);
  assert.match(tx.from,/^0x[0-9a-f]{40}$/);
  for (const [t,rc,h,to] of [[tx,receipt,r.entryTx,r.launcher],[approval,prior,r.approvalTx,r.quote]]) {
    assert.equal(Number(t.chainId),97);
    assert.equal(t.hash,h);
    assert.equal(rc.transactionHash,h);
    assert.equal(t.to,to);
    assert.equal(rc.to,to);
    assert.equal(t.from,tx.from);
    assert.equal(rc.from,tx.from);
    assert.equal(rc.status,'0x1');
    assert.equal(rc.blockHash,t.blockHash);
    assert.equal(rc.blockNumber,t.blockNumber);
  }
  assert.equal(tx.blockHash,r.entryBlockHash);
  assert.equal(Number(tx.blockNumber),r.entryBlock);
  assert(Number(approval.blockNumber)<r.entryBlock);
  assert.equal(BigInt(approval.value),0n);
  assert.equal(approval.input,'0x095ea7b3'+word(r.launcher)+word(usd));
  assert.equal(BigInt(tx.value),BigInt(r.tipWei)+BigInt(r.gasMoneyWei));
  assert.equal(BigInt(receipt.gasUsed)*BigInt(receipt.effectiveGasPrice),BigInt(r.entryGasFeeWei));
  assert.equal(tx.input.length,330);
  assert.equal(tx.input.slice(0,138),'0xd4734f4a'+word(32)+word(96));
  const user='0x'+word(tx.from), target='0x'+word(r.launcher);
  function event(rc,address,topics,data) {
    const hits=rc.logs.filter(x=>x.address===address && x.topics[0]===topics[0]);
    assert.equal(hits.length,1);
    const [l]=hits;
    assert(!l.removed);
    assert.equal(l.blockHash,rc.blockHash);
    assert.equal(l.transactionHash,rc.transactionHash);
    assert.deepEqual(l.topics,topics);
    assert.equal(l.data,data);
  }
  event(prior,r.quote,[approved,user,target],'0x'+word(usd));
  event(receipt,r.quote,[transfer,user,target],'0x'+word(usd));
  event(receipt,r.launcher,[entered,'0x'+word(r.entryIndex),user],'0x');
}

export async function replay(r=verifyEntry(),run=batch) {
  verifyEntry(r);
  for(const url of r.sources){
    const read=calls=>run(url,calls);
    const header=n=>['eth_getBlockByNumber',[tag(n),false]];
    const pair=h=>[['eth_getTransactionByHash',[h]],['eth_getTransactionReceipt',[h]]];
    const [net,block,at,tx,receipt,approval,prior]=await read([
      ['eth_chainId',[]],header(r.entryBlock),header(r.readBlock),...pair(r.entryTx),...pair(r.approvalTx)
    ]);
    assert.equal(net,'0x61');
    assert.equal(block.hash,r.entryBlockHash);
    assert.equal(new Date(Number(block.timestamp)*1000).toISOString(),r.timeUTC);
    assert.equal(at.hash,r.readBlockHash);
    checkReceipt(r,tx,receipt,approval,prior);
    // Both endpoints retain receipts. Only the archive is required to retain historical state.
    if (url !== 'https://bsc-testnet-rpc.publicnode.com') continue;
    const view=(data,to=r.launcher)=>['eth_call',[{to,data},tag(r.readBlock)]];
    const [entry,flag,count,left,tip,gas,stage,anchor]=await read([
      view('0xcd7b5d17'+word(r.entryIndex)+word(r.ordinal)),view('0x17b299aa'+word(tx.from)),
      view('0x89f3beb6'),view('0xdd62ed3e'+word(tx.from)+word(r.launcher),r.quote),
      view('0x2755cd2d'),view('0xbbbd6cc3'),view('0xc040e6b8'),header(r.readBlock)
    ]);
    assert.equal(anchor.hash,r.readBlockHash);
    assert.equal(entry,'0x'+word(32)+word(1)+tx.input.slice(138)+word(tx.from)+word(0));
    assert.equal(BigInt(flag),1n);
    assert.equal(Number(count),r.entrantCount);
    assert.equal(BigInt(left),BigInt(r.remainingAllowance));
    assert.equal(BigInt(tip),BigInt(r.tipWei));
    assert.equal(BigInt(gas),BigInt(r.gasMoneyWei));
    assert.equal(Number(stage),0);
  }
  return r;
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const live=process.argv[2]==='--replay';
  const r=live?await replay():verifyEntry();
  console.log(JSON.stringify({mode:live?'two receipt sources and one state archive':'offline snapshot',entry:r.ordinal,tx:r.entryTx,status:r.statusAtRead}));
}
