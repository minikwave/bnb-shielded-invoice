// Proposed off-chain input boundary for a Four.meme simulation.
// The event and read are decoded fixture projections. This file has no provider.
import { encodeAbiParameters, getAddress, keccak256, zeroAddress } from 'viem';

const address = input => {
  const normalized = getAddress(input);
  if (normalized === zeroAddress) throw new Error('Expected nonzero address');
  return normalized;
};

const positive = input => {
  if (typeof input !== 'string' || !/^[1-9][0-9]*$/.test(input)) {
    throw new Error('Expected a positive decimal string');
  }
  return BigInt(input);
};

// Compare the same launch as seen by TokenCreated and core.tokens(token).
// A real reader would need an independently trusted Core and finalized block.
export function fixtureRoundId({ mode, chainId, core, created, read, rules }) {
  if (mode !== 'synthetic' || chainId !== 97) throw new Error('Only synthetic chain 97 inputs');
  const event = created.args;
  const token = address(event.token);
  const preset = positive(event.presetId);
  const vault = address(event.vault);
  const supply = positive(event.saleAmount);
  const block = positive(created.blockNumber);
  const registry = address(core);
  const config = read.result;
  if (registry !== address(created.address) || registry !== address(read.address) ||
      read.method !== 'tokens' || token !== address(read.token) ||
      !config || config.exists !== true || config.paused !== false ||
      preset !== positive(config.presetId) || vault !== address(config.vault) ||
      block !== positive(config.createBlock) || supply !== positive(config.saleAmount)) {
    throw new Error('Launch records disagree or token is unavailable');
  }
  const cap = positive(rules.capWei);
  const available = positive(rules.supplyWei);
  const commitUntil = positive(rules.commitUntil);
  const revealUntil = positive(rules.revealUntil);
  if (available > supply || cap > available || block >= commitUntil || commitUntil >= revealUntil) {
    throw new Error('Invalid round rules');
  }
  // This identifier belongs to our local design. OpenFour does not issue it.
  return keccak256(encodeAbiParameters(
    ['string','uint256','address','address','uint256','address','uint256',
      'uint256','uint256','uint256','uint256'].map(type => ({ type })),
    ['bwl/openfour/pro-rata/v1', BigInt(chainId), registry, token, preset, vault, block,
      available, cap, commitUntil, revealUntil],
  ));
}
