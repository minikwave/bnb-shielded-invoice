// Optional read-only Zcash tx lookup (Blockchair public API) used as the
// receipt verifier's `txLookup`. Public explorers can only confirm that a
// shielded transaction exists and is mined — they cannot see its amount,
// recipient or memo. Never pass private data to the lookup URL.
import { ZCASH } from './config.mjs';

export const BLOCKCHAIR_ZCASH_TX = 'https://api.blockchair.com/zcash/dashboards/transaction/';

/**
 * @param {string} txid 64-hex Zcash txid
 * @returns {Promise<{found:boolean, confirmed:boolean, blockHeight:number|null, time:string|null, fee:number|null, source:string}>}
 */
export async function blockchairZcashTxLookup(txid, { fetchFn = globalThis.fetch, timeoutMs = 15000 } = {}) {
  const id = String(txid ?? '').toLowerCase();
  if (!ZCASH.txidPattern.test(id)) {
    return { found: false, confirmed: false, blockHeight: null, time: null, fee: null, source: 'blockchair' };
  }
  const res = await fetchFn(`${BLOCKCHAIR_ZCASH_TX}${id}`, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`blockchair HTTP ${res.status}`);
  const json = await res.json();
  const entry = json?.data?.[id];
  if (!entry) {
    return { found: false, confirmed: false, blockHeight: null, time: null, fee: null, source: 'blockchair' };
  }
  const tx = entry.transaction ?? {};
  const blockHeight = typeof tx.block_id === 'number' ? tx.block_id : null;
  return {
    found: true,
    confirmed: blockHeight !== null && blockHeight > 0,
    blockHeight,
    time: tx.time ?? null,
    fee: tx.fee ?? null,
    source: 'blockchair',
  };
}
