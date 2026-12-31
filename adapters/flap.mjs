// Reads a common finalized BSC testnet block through three official RPC URLs.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';

const RPC = [
  'https://bsc-testnet-dataseed.bnbchain.org',
  'https://bsc-testnet.bnbchain.org',
  'https://bsc-prebsc-dataseed.bnbchain.org',
];
const PORTAL = '0x000042108465206185A077Edc3F3fd2b49060000';
const SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const EXPLORER = 'https://testnet.bscscan.com';

export async function batch(url, calls) {
  const body = calls.map(([method, params], id) => ({ jsonrpc: '2.0', id, method, params }));
  const res = await fetch(url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const replies = await res.json();
  if (!Array.isArray(replies) || replies.length !== calls.length) throw new Error('Invalid RPC batch');
  return body.map(({ id, method }) => {
    const result = replies.find(r => r.id === id && r.jsonrpc === '2.0');
    if (result?.result == null || result.error) throw new Error('RPC failed on ' + method);
    return result.result;
  });
}

export function describeCode(hex) {
  if (typeof hex !== 'string' || !/^0x(?:[0-9a-f]{2})+$/i.test(hex)) throw new Error('Empty or invalid code');
  const code = Buffer.from(hex.slice(2), 'hex');
  return { bytes: code.length, sha256: createHash('sha256').update(code).digest('hex') };
}

function versionString(raw) {
  if (typeof raw !== 'string' || !/^0x[0-9a-f]{192}$/i.test(raw)) throw new Error('Invalid version result');
  const data = Buffer.from(raw.slice(2), 'hex');
  if (BigInt('0x' + raw.slice(2, 66)) !== 32n) throw new Error('Invalid version offset');
  const n = Number(BigInt('0x' + raw.slice(66, 130)));
  const version = data.subarray(64, 64 + n).toString('utf8');
  if (n > 32 || !/^v\d+\.\d+\.\d+$/.test(version)) throw new Error('Invalid version');
  return version;
}

export async function checkPortal(run = batch) {
  const tips = await Promise.all(RPC.map(url => run(url, [
    ['eth_chainId', []], ['eth_getBlockByNumber', ['finalized', false]]
  ])));
  if (tips.some(([id]) => id !== '0x61')) throw new Error('Expected chain 97');
  const height = Math.min(...tips.map(([, block]) => Number(block.number)));
  if (!Number.isSafeInteger(height) || height < 1) throw new Error('Invalid block number');
  const tag = '0x' + height.toString(16);
  const readings = await Promise.all(RPC.map(async endpoint => {
    const [block, code, slot, rawVersion] = await run(endpoint, [
      ['eth_getBlockByNumber', [tag, false]],
      ['eth_getCode', [PORTAL, tag]],
      ['eth_getStorageAt', [PORTAL, SLOT, tag]],
      ['eth_call', [{ to: PORTAL, data: '0x54fd4d50' }, tag]], // version()
    ]);
    if (block.number !== tag || !/^0x[0-9a-f]{64}$/i.test(block.hash)) throw new Error('Invalid block');
    if (!/^0x0{24}[0-9a-f]{40}$/i.test(slot) || BigInt(slot) === 0n) throw new Error('Invalid implementation');
    const implementation = '0x' + slot.slice(-40);
    const [logic] = await run(endpoint, [['eth_getCode', [implementation, tag]]]);
    return {
      blockHash: block.hash, blockTime: new Date(Number(block.timestamp) * 1000).toISOString(),
      proxy: { address: PORTAL, ...describeCode(code) }, version: versionString(rawVersion),
      implementation: { address: implementation, ...describeCode(logic) },
    };
  }));
  if (!readings.every(r => isDeepStrictEqual(r, readings[0]))) throw new Error('RPC disagreement');
  if (readings[0].proxy.bytes !== 2787) throw new Error('Portal runtime size changed');
  return {
    observedAt: new Date().toISOString(), network: 'BSC testnet', chainId: 97,
    target: 'Flap Pool Launch Portal', mode: 'read-only', txHash: null,
    block: height, blockTag: tag, ...readings[0],
    endpoints: RPC.map((url, i) => ({ url, finalizedAtStart: Number(tips[i][1].number) })),
    allReadingsMatch: true,
    explorer: { address: EXPLORER + '/address/' + PORTAL + '#code', block: EXPLORER + '/block/' + height },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(await checkPortal(), null, 2));
}
