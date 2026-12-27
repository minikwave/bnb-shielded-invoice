// Four.meme Classic Helper3. Only reads metadata for the invoice preview.
// An injected reader avoids hardcoding an unverified BSC testnet deployment.
const ZERO = '0x' + '0'.repeat(40);

function address(value, allowZero = false) {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(value)
      || (!allowZero && value === ZERO)) throw new Error('Invalid address');
  return value.toLowerCase();
}

function decodeAddress(word, allowZero = false) {
  if (!word.startsWith('0'.repeat(24))) throw new Error('Invalid address padding');
  return address('0x' + word.slice(24), allowZero);
}

export async function previewInvoiceAsset({ token, helper, read }) {
  const asset = address(token);
  const to = address(helper);
  if (await read('eth_chainId', []) !== '0x61') throw new Error('Expected chain 97');
  const data = '0x1f69565f' + asset.slice(2).padStart(64, '0'); // getTokenInfo(address)
  const raw = await read('eth_call', [{ to, data }, 'latest']);
  if (typeof raw !== 'string' || !/^0x[0-9a-fA-F]{768}$/.test(raw)) {
    throw new Error('Expected 12 ABI words from Helper3');
  }
  const words = raw.slice(2).match(/.{64}/g);
  const version = BigInt('0x' + words[0]);
  const migrated = BigInt('0x' + words[11]);
  if (version !== 1n && version !== 2n) throw new Error('Unknown manager version');
  if (migrated > 1n) throw new Error('Invalid liquidityAdded');
  const quote = decodeAddress(words[2], true);
  return {
    provider: 'Four.meme Classic', chainId: 97, token: asset, helper: to,
    version: Number(version), tokenManager: decodeAddress(words[1]),
    quoteAsset: quote === ZERO ? 'tBNB' : quote,
    liquidityAdded: Boolean(migrated), displayOnly: true,
  };
}
