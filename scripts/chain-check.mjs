#!/usr/bin/env node
// Read-only network checks. NO transaction, NO signature, NO wallet.
//   - Hinkal API /ping + /supported-chains (is BNB Chain 56 live?)
//   - BSC testnet chainId + Flap Pool Launch Portal bytecode
//   - BSC mainnet chainId / block number
//   - Zcash: Blockchair stats + one public-tx lookup smoke test of the verifier's txLookup
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BNB } from '../src/config.mjs';
import { checkHinkalReadOnly } from '../src/hinkal-gate.mjs';
import { checkFlapPortalReadOnly } from '../src/flap-stub.mjs';
import { blockchairZcashTxLookup } from '../src/zcash-explorer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function rpc(url, method, params = [], timeoutMs = 10000) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await res.json();
  if (json.error) throw new Error(`${method}: ${json.error.message}`);
  return json.result;
}

async function zcashReadOnly() {
  const out = { source: 'blockchair', stats: null, smoke: null, error: null };
  try {
    const statsRes = await fetch('https://api.blockchair.com/zcash/stats', { signal: AbortSignal.timeout(15000) });
    const statsJson = await statsRes.json();
    const d = statsJson.data ?? {};
    out.stats = { blocks: d.blocks ?? null, bestBlockHeight: d.best_block_height ?? null, transactions: d.transactions ?? null };
    const listRes = await fetch('https://api.blockchair.com/zcash/transactions?limit=1&sort=id(desc)', {
      signal: AbortSignal.timeout(15000),
    });
    const listJson = await listRes.json();
    const row = listJson.data?.[0];
    if (row?.hash) {
      const lookup = await blockchairZcashTxLookup(row.hash);
      out.smoke = { txid: row.hash, ...lookup, note: 'public mainnet tx lookup smoke test (not an invoice payment)' };
    }
  } catch (error) {
    out.error = error?.message ?? String(error);
  }
  return out;
}

async function main() {
  const out = {
    checkedAt: new Date().toISOString(),
    readOnly: true,
    note: 'READ-ONLY checks only — no transaction was signed, sent or paid.',
    hinkal: await checkHinkalReadOnly(),
    flap: await checkFlapPortalReadOnly(),
    bnb: { mainnet: {}, testnet: {} },
    zcash: await zcashReadOnly(),
  };
  try {
    out.bnb.mainnet.chainId = Number.parseInt(await rpc(BNB.mainnetRpc, 'eth_chainId'), 16);
    out.bnb.mainnet.blockNumber = Number.parseInt(await rpc(BNB.mainnetRpc, 'eth_blockNumber'), 16);
  } catch (error) {
    out.bnb.mainnet.error = error?.message ?? String(error);
  }
  try {
    out.bnb.testnet.chainId = Number.parseInt(await rpc(BNB.testnetRpc, 'eth_chainId'), 16);
    out.bnb.testnet.blockNumber = Number.parseInt(await rpc(BNB.testnetRpc, 'eth_blockNumber'), 16);
  } catch (error) {
    out.bnb.testnet.error = error?.message ?? String(error);
  }
  await mkdir(path.join(root, 'report'), { recursive: true });
  await writeFile(path.join(root, 'report', 'chain-check.json'), JSON.stringify(out, null, 2) + '\n');
  console.log(JSON.stringify(out, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
