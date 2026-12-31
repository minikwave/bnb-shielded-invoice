import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyEntry,checkReceipt,replay} from '../scripts/straw5-entry.mjs';
import {buildCases} from '../scripts/build-review.mjs';
import {readFileSync} from 'node:fs';

const record=verifyEntry();
const address='0x'+'03'.repeat(20);
const word=n=>BigInt(n).toString(16).padStart(64,'0');
const tag=n=>'0x'+word(n);
const value=500n*10n**18n;
const price=tag(value);
function fixture(){
  const r=record;
  const tx={chainId:'0x61',from:address,to:r.launcher,hash:r.entryTx,blockHash:r.entryBlockHash,blockNumber:tag(r.entryBlock),
    value:tag(400000000000000n),input:'0xd4734f4a'+word(32)+word(96)+'a3'.repeat(96)};
  const app={chainId:'0x61',from:address,to:r.quote,hash:r.approvalTx,blockHash:tag(3),blockNumber:tag(r.entryBlock-6),
    value:'0x0',input:'0x095ea7b3'+word(r.launcher)+word(value)};
  const log=(t,contract,topics,data)=>({address:contract,topics,data,blockHash:t.blockHash,transactionHash:t.hash,removed:false});
  const receipt=(t,logs)=>({...t,transactionHash:t.hash,status:'0x1',logs,gasUsed:tag(207813),effectiveGasPrice:tag(125000000)});
  const a=receipt(app,[log(app,r.quote,['0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925',tag(address),tag(r.launcher)],price)]);
  const b=receipt(tx,[
    log(tx,r.quote,['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',tag(address),tag(r.launcher)],price),
    log(tx,r.launcher,['0xb6fd8c45cc3179470a3187d092b90e5c003137b502dee828ed4aba08d714cec6',tag(12),tag(address)],'0x')]);
  return [tx,b,app,a];
}

test('entry 13 is traced to one approval and a successful launcher call',()=>{
  checkReceipt(record,...fixture());
  const group=buildCases().find(g=>g.id==='flap');
  assert(group.files.some(([,file])=>file==='straw5-entry'));
  const straw=group.cases.find(r=>r.label==='STRAW5');
  assert.equal(straw.verdict,'Ticket accepted');
  assert.match(straw.why,/pending/);
  for(const page of ['demo','review','video']){
    const html=readFileSync(new URL('../'+page+'/index.html',import.meta.url),'utf8');
    assert(html.includes('https://testnet.bscscan.com/tx/'+record.entryTx));
  }
});
test('edited claims or substituted sources cannot be passed off as the snapshot',()=>{
  for(const patch of [{chainId:56},{ordinal:12},{remainingAllowance:'1'},{statusAtRead:'winner'},{sources:[]}])
    assert.throws(()=>verifyEntry({...record,...patch}),assert.AssertionError);
});
test('a transfer alone, a reverted call or a mismatched ticket cannot establish entry',()=>{
  for(const mutate of [
    ([,b])=>b.logs.pop(),([,b])=>b.logs[1].topics[1]=tag(13),([,b])=>b.status='0x0',
    ([,b])=>b.logs[0].data=tag(value-1n),([t])=>t.value='0x0',([,b])=>b.logs[1].removed=true,
    ([,,a])=>a.from=record.quote,([,,,a])=>a.logs[0].topics[2]=tag(address)
  ]){
    const args=fixture();mutate(args);assert.throws(()=>checkReceipt(record,...args),assert.AssertionError);
  }
});
test('replay is read-only and checks the key, historical stage and remaining allowance',async()=>{
  const [tx,...data]=fixture();
  const anchor={hash:record.readBlockHash};
  const check=(i,replacement)=>async(url,calls)=>{
    assert(calls.every(([m])=>['eth_call','eth_chainId','eth_getTransactionByHash','eth_getTransactionReceipt','eth_getBlockByNumber'].includes(m)));
    if(calls[0][0]==='eth_chainId')return ['0x61',{hash:record.entryBlockHash,timestamp:Date.parse(record.timeUTC)/1000},anchor,tx,...data];
    const state=['0x'+word(32)+word(1)+tx.input.slice(138)+word(address)+word(0),tag(1),tag(13),tag(0),tag(200000000000000n),tag(200000000000000n),tag(0),anchor];
    if(i!==undefined)state[i]=replacement;
    return state;
  };
  assert.equal(await replay(record,check()),record);
  for(const i of [0,3,6,7])await assert.rejects(replay(record,check(i,tag(9))),assert.AssertionError);
});
