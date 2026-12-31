// Compare the documented Core and Portal on one finalized BSC testnet block.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { batch, checkPortal, describeCode } from '../adapters/flap.mjs';

const read = name => JSON.parse(readFileSync(new URL('../evidence/' + name + '.json', import.meta.url)));
const preset = read('openfour-testnet');
const more = read('openfour-recheck');
const shld = read('flap-recheck');
const control = read('flap-fixture');
const portal = control.portal.proxy.address;
const factory = shld.externalCreation.factory;
const { registry, core, modules } = preset.verified;
const arg = addr => addr.slice(2).toLowerCase().padStart(64,'0');
const calls = [
  [registry,'0x7ba9413c'], [core,'0x7b103999'], // mutual links
  [registry,'0x5c975abb'], [core,'0x5c975abb'], // paused
  [registry,'0x6c512d72' + BigInt('1778027615722').toString(16).padStart(64,'0')],
  [core,'0xe4860339' + arg(more.reference.token)], // tokens(MORE) on official Core
  [portal,'0xa42ee793' + arg(factory)], // launcherFactoryMultiplier(SHLD factory)
  [portal,'0xa42ee793' + arg(control.factory.address)],
  [portal,'0x12522885' + arg(shld.externalCreation.launcher)], // getLauncher
  [portal,'0x30e66cd2'], // featureFlags
  [portal,'0xbc778a25'], // SALT_LOCK_FEE
].map(([to,data]) => ({to,data}));
const targets = {...modules, factory};

export function validateAnchor(anchor) {
  assert.equal(anchor.chainId,97);
  assert.equal(anchor.txHash,null);
  assert.equal(anchor.mode,'read-only');
  assert.equal(anchor.allReadingsMatch,true);
  assert.ok(Number.isSafeInteger(anchor.block));
  assert.equal(anchor.explorer.block,'https://testnet.bscscan.com/block/'+anchor.block);
  assert.equal(anchor.blockTag,'0x'+anchor.block.toString(16));
  assert.match(anchor.blockHash,/^0x[0-9a-f]{64}$/);
  assert.ok(anchor.block > Math.max(more.finalized.number, shld.state.block));
  for (const key of ['proxy','version','implementation'])
    assert.deepEqual(anchor[key],control.portal[key],'Portal '+key+' changed');
  assert.deepEqual(anchor.endpoints.map(e=>e.url),control.portal.endpoints.map(e=>e.url));
  assert.equal(new Set(anchor.endpoints.map(e=>e.url)).size,3);
  assert.ok(anchor.endpoints.every(e=>Number.isSafeInteger(e.finalizedAtStart)));
  assert.equal(anchor.block,Math.min(...anchor.endpoints.map(e=>e.finalizedAtStart)));
}

export function validate(record) {
  const {anchor, observations} = record;
  validateAnchor(anchor);
  assert.equal(observations.length,3);
  assert.deepEqual(record.calls,calls);
  assert.notEqual(core.toLowerCase(),more.reference.core.toLowerCase());
  assert.equal(calls[0].to,'0xE5014c0616e528B0ABF7CC120A58032c1FbE7060');
  assert.equal(calls[1].to,'0xd6DAC7815A3B007822E0829bcDB3f193041285Db');
  assert.equal(calls[5].data.slice(-40),'54cfa364f251c062cd018216ba26fa99b5868bee');
  assert.equal(factory,'0xA7e901f89b46d771E83Cce30C93CEcbB431bA5DB');
  assert.equal(portal,'0x000042108465206185A077Edc3F3fd2b49060000');
  for (const obs of observations) {
    assert.deepEqual(obs,observations[0],'RPC disagreement');
    assert.equal(obs.hash,anchor.blockHash);
    assert.equal(obs.results.length,calls.length);
    // Match full ABI return data including preset ID, five module addresses and both flags.
    assert.deepEqual(obs.results.slice(0,5),preset.calls.slice(0,5).map(c=>c.result));
    assert.deepEqual(obs.results.slice(0,4),[core,registry,'0x0','0x0'].map(addr=>'0x'+arg(addr)));
    const words = obs.results[4].slice(2).match(/.{64}/g);
    assert.deepEqual(words.slice(1,6),Object.values(modules).map(arg));
    assert.equal(BigInt('0x'+words[7]),1778027615722n);
    assert.deepEqual(words.slice(11,13),['1'.padStart(64,'0'),'1'.padStart(64,'0')]);
    assert.equal(obs.results[5],preset.calls[5].result,'Official Core record differs from absent token');
    assert.match(obs.results[5].slice(2+64*17,2+64*18),/^0{64}$/);
    // Disabled and 10000 bps for both real and sentinel addresses.
    assert.deepEqual(obs.results.slice(6,8),Array(2).fill('0x'+'2710'.padStart(128,'0')));
    assert.equal(obs.results[8],'0x'+arg(factory),'Portal registration changed');
    assert.equal(obs.results[9],'0x'+'0'.repeat(64));
    assert.equal(obs.results[10],'0x'+BigInt(shld.state.saltLockFeeWei).toString(16).padStart(64,'0'));
    assert.equal(obs.code.factory.bytes,6357);
    for (const [key,address] of Object.entries(targets)) {
      const code = obs.code[key];
      assert.equal(code.address,address);
      assert.ok(Number.isSafeInteger(code.bytes) && code.bytes>0);
      assert.match(code.sha256,/^[0-9a-f]{64}$/);
    }
    assert.equal(obs.sentinelCode,'0x');
  }
  return anchor.block;
}

export async function capture(run=batch) {
  const anchor = await checkPortal(run);
  const tag = anchor.blockTag;
  const observations = await Promise.all(anchor.endpoints.map(async ({url})=>{
    const results = [];
    for (const group of [calls.slice(0,6),calls.slice(6)]) {
      results.push(...await run(url,group.map(c=>['eth_call',[c,tag]])));
    }
    const [block,sentinelCode,...raw] = await run(url,[
      ['eth_getBlockByNumber',[tag,false]],
      ['eth_getCode',[control.factory.address,tag]],
      ...Object.values(targets).map(addr=>['eth_getCode',[addr,tag]])
    ]);
    assert.equal(block.number,tag);
    const code = Object.fromEntries(Object.entries(targets).map(([key,address],i)=>
      [key,{address,...describeCode(raw[i])}]));
    return {hash:block.hash,results,code,sentinelCode};
  }));
  const record = {anchor,calls,observations};
  validate(record);
  return record;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2]==='--live') console.log(JSON.stringify(await capture(),null,2));
  else console.log('Verified launch checks at BSC testnet block',validate(read('launch-readiness')));
}
