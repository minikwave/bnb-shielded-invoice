// Count only successful third-party launcher calls carrying a matching ERC-20 transfer.
// No account identifiers, individual transaction hashes, inputs or launcher log data are saved.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { batch } from '../adapters/flap.mjs';
import { validate } from './flap-window.mjs';

const { rpc, straw5: draw, range } = validate();
const topic = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const recipient = '0x'+draw.launcher.slice(2).padStart(64,'0');
const tag = n => '0x'+n.toString(16);
const stamp = b => new Date(Number(b.timestamp)*1000).toISOString();

export function matchTransfer(log, receipt) {
  assert.equal(log.address,draw.quoteToken);
  assert.equal(log.topics.length,3);
  assert.equal(log.topics[0],topic);
  assert.equal(log.topics[2],recipient);
  assert.ok(!log.removed);
  assert.equal(log.data,'0x'+BigInt(draw.ticketPriceRaw).toString(16).padStart(64,'0'));
  assert.ok(Number(log.blockNumber)>=draw.block && Number(log.blockNumber)<=range.toBlock);
  assert.equal(receipt.transactionHash,log.transactionHash);
  assert.equal(receipt.status,'0x1');
  assert.equal(receipt.to,draw.launcher);
  assert.equal(receipt.blockHash,log.blockHash);
  assert.equal(receipt.blockNumber,log.blockNumber);
  const hit=receipt.logs.filter(l=>l.address===log.address && l.logIndex===log.logIndex);
  assert.equal(hit.length,1);
  assert.ok(hit[0].data===log.data && hit[0].topics.join()===log.topics.join());
  assert.equal(receipt.logs.filter(l=>l.address===draw.launcher).length,1);
}

export async function capture(run=batch) {
  const read = calls=>run(rpc,calls);
  const [chain]=await read([['eth_chainId',[]]]);
  assert.equal(chain,'0x61');
  const filter={address:draw.quoteToken,fromBlock:tag(draw.block),toBlock:tag(range.toBlock)};
  const [incoming,outgoing,anchor]=await read([
    ['eth_getLogs',[{...filter,topics:[topic,null,recipient]}]],
    ['eth_getLogs',[{...filter,topics:[topic,recipient]}]],
    ['eth_getBlockByNumber',[filter.toBlock,false]],
  ]);
  assert.equal(anchor.hash,range.toHash);
  assert.equal(outgoing.length,0);
  assert.equal(incoming.length,12);
  assert.equal(new Set(incoming.map(l=>l.transactionHash)).size,incoming.length);
  const receipts=[];
  for (let i=0;i<incoming.length;i+=6) {
    receipts.push(...await read(incoming.slice(i,i+6).map(l=>['eth_getTransactionReceipt',[l.transactionHash]])));
  }
  const blocks=[...new Set(incoming.map(l=>l.blockNumber))];
  const headers=await read(blocks.map(n=>['eth_getBlockByNumber',[n,false]]));
  let total=0n;
  for (const [i,log] of incoming.entries()) {
    matchTransfer(log,receipts[i]);
    const b=headers.find(h=>h.number===log.blockNumber);
    assert.equal(b.hash,log.blockHash);
    assert.ok(stamp(b)>=draw.createdAt && stamp(b)<draw.closesAt);
    total+=BigInt(log.data);
  }
  return check({schema:'flap-entries/v1',chainId:97,symbol:draw.symbol,rpc,
    fromBlock:draw.block,toBlock:range.toBlock,toHash:range.toHash,
    firstTime:stamp(headers[0]),lastTime:stamp(headers.at(-1)),
    transferCount:incoming.length,successfulLauncherCalls:receipts.length,launcherLogs:receipts.length,
    outgoingTransfers:outgoing.length,unitRaw:draw.ticketPriceRaw,totalRaw:total.toString(),
    thirdParty:true,participationConfirmed:false,txHash:null,
    interpretation:'Matching transfers in successful launcher calls. Ticket acceptance, winners, unique people and further availability are unknown.',
    standard:'https://eips.ethereum.org/EIPS/eip-20'});
}

export function check(r=JSON.parse(readFileSync(new URL('../evidence/flap-entries.json',import.meta.url)))) {
  assert.equal(r.schema,'flap-entries/v1');
  assert.equal(r.chainId,97);
  assert.equal(r.symbol,draw.symbol);
  assert.equal(r.fromBlock,draw.block);
  assert.equal(r.toBlock,range.toBlock);
  assert.equal(r.toHash,range.toHash);
  assert.equal(r.firstTime,'2026-12-31T09:31:52.000Z');
  assert.equal(r.lastTime,'2026-12-31T09:31:58.000Z');
  assert.ok(r.lastTime<draw.closesAt);
  assert.equal(r.transferCount,12);
  assert.equal(r.successfulLauncherCalls,r.transferCount);
  assert.equal(r.launcherLogs,r.transferCount);
  assert.equal(r.outgoingTransfers,0);
  assert.equal(r.unitRaw,draw.ticketPriceRaw);
  assert.equal(r.totalRaw,draw.launcherBalanceRaw);
  assert.equal(BigInt(r.transferCount)*BigInt(r.unitRaw),BigInt(r.totalRaw));
  assert.equal(r.txHash,null);
  assert.equal(r.participationConfirmed,false);
  assert.equal(r.thirdParty,true);
  return r;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  console.log(JSON.stringify(process.argv[2]==='--replay' ? await capture() : check(),null,2));
}
