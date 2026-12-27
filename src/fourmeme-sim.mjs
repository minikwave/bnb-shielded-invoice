// Four.meme / OpenFour — simulation-only stub.
//
// Idea (to bolt on later, lightweight): a "sealed-bid" launch round built on
// OpenFour's module architecture — bids are committed as hashes, revealed after
// the commit window, and allocated by a public rule (pro-rata with a per-wallet
// cap). What stays private: who bid what (until reveal). What stays public: the
// allocation rule, the final allocation and every commitment.
//
// Everything here is SIMULATION_ONLY with synthetic data: no token, no
// transaction, no mainnet deployment, no token purchase, no OpenFour contract call.
import { createHash } from 'node:crypto';
import { encodeAbiParameters, getAddress, isAddress, keccak256 } from 'viem';

export const SIMULATION_LABEL = 'SIMULATION_ONLY — synthetic data, no token, no transaction, no mainnet deployment';

export function computeBidCommitment({ roundId, bidder, bidAmountWei, salt }) {
  if (!isAddress(bidder ?? '')) throw new Error('bidder must be a valid EVM address');
  if (!/^0x[0-9a-fA-F]{64}$/.test(salt ?? '')) throw new Error('salt must be 0x + 32 bytes');
  const encoded = encodeAbiParameters(
    [{ type: 'string' }, { type: 'address' }, { type: 'uint256' }, { type: 'bytes32' }],
    [String(roundId), bidder, BigInt(bidAmountWei), salt.toLowerCase()],
  );
  return keccak256(encoded);
}

export function verifyBidReveal(commitment, reveal) {
  try {
    return computeBidCommitment(reveal) === commitment;
  } catch {
    return false;
  }
}

/** Pro-rata allocation with a per-bidder cap (bigint wei). Dust goes to largest remainders. */
export function allocateProRataWithCap(bids, total, cap) {
  if ([...bids, total, cap].some(v => typeof v !== 'bigint' || v < 0n)) {
    throw new RangeError('Expected non-negative bigint quantities');
  }
  const allocations = new Array(bids.length).fill(0n);
  let active = bids.map((b, i) => ({ i, b })).filter((x) => x.b > 0n);
  let remaining = total;
  while (active.length > 0) {
    const sum = active.reduce((acc, x) => acc + x.b, 0n);
    if (sum <= remaining) {
      for (const x of active) {
        const give = x.b > cap ? cap : x.b;
        allocations[x.i] = give;
        remaining -= give;
      }
      active = [];
      break;
    }
    const shares = active.map((x) => {
      const num = remaining * x.b;
      return { ...x, share: num / sum, rem: num % sum };
    });
    // Lock capped rows before distributing rounding dust, including exact caps.
    const over = shares.filter((s) => s.share >= cap);
    if (over.length === 0) {
      let distributed = 0n;
      for (const s of shares) {
        allocations[s.i] = s.share;
        distributed += s.share;
      }
      let dust = remaining - distributed;
      const order = [...shares].sort((a, b) => (b.rem > a.rem ? 1 : b.rem < a.rem ? -1 : a.i - b.i));
      for (let k = 0; k < order.length && dust > 0n; k += 1) {
        allocations[order[k].i] += 1n;
        dust -= 1n;
      }
      remaining = 0n;
      active = [];
      break;
    }
    for (const s of over) {
      allocations[s.i] = cap;
      remaining -= cap;
    }
    const overSet = new Set(over.map((s) => s.i));
    active = active.filter((x) => !overSet.has(x.i));
  }
  return { allocations, unallocated: remaining };
}

function pseudoHex(seed, label) {
  return createHash('sha256').update(`${seed}|${label}`).digest('hex');
}

function syntheticParticipants({ roundId, seed, count }) {
  const list = [];
  for (let i = 0; i < count; i += 1) {
    const addrHex = pseudoHex(`${roundId}|${seed}|addr`, String(i)).slice(0, 40);
    const bidder = getAddress(`0x${addrHex}`);
    const salt = `0x${pseudoHex(`${roundId}|${seed}|salt`, String(i))}`;
    // 0.10 ~ 0.85 synthetic token units (18 decimals)
    const rand = BigInt(`0x${pseudoHex(`${roundId}|${seed}|bid`, String(i)).slice(0, 16)}`);
    const bidAmountWei = 100_000_000_000_000_000n + (rand % 750_000_000_000_000_000n);
    list.push({ bidder, salt, bidAmountWei });
  }
  return list;
}

/**
 * Run a full sealed-bid simulation: commit → reveal → allocate.
 * `participants` may be supplied; otherwise synthetic (labelled) participants are generated.
 */
export function runSealedBidSimulation({
  roundId = 'sim-round-1',
  seed = 42,
  count = 6,
  totalAllocationWei = 2_500_000_000_000_000_000n,
  capPerBidderWei = 800_000_000_000_000_000n,
  participants,
  tamperIndex = null,
} = {}) {
  const total = BigInt(totalAllocationWei);
  const cap = BigInt(capPerBidderWei);
  const entries = (participants ?? syntheticParticipants({ roundId, seed, count })).map((p) => ({
    ...p,
    bidAmountWei: BigInt(p.bidAmountWei),
    commitment: computeBidCommitment({ roundId, bidder: p.bidder, bidAmountWei: p.bidAmountWei, salt: p.salt }),
  }));
  // Reveal phase (deterministic reversal order to prove order does not matter).
  const revealOrder = [...entries.keys()].reverse();
  const reveals = [];
  for (const idx of revealOrder) {
    const entry = entries[idx];
    const revealedAmount = idx === tamperIndex ? entry.bidAmountWei + 1n : entry.bidAmountWei;
    const reveal = { roundId, bidder: entry.bidder, bidAmountWei: revealedAmount, salt: entry.salt };
    const valid = verifyBidReveal(entry.commitment, reveal);
    reveals.push({ index: idx, bidder: entry.bidder, valid, revealedAmountWei: revealedAmount });
  }
  const validEntries = entries.filter((_, idx) => reveals.find((r) => r.index === idx)?.valid);
  const { allocations, unallocated } = allocateProRataWithCap(
    validEntries.map((e) => e.bidAmountWei),
    total,
    cap,
  );
  let cursor = 0;
  const resultRows = entries.map((entry, idx) => {
    const reveal = reveals.find((r) => r.index === idx);
    let allocationWei = 0n;
    if (reveal.valid) {
      allocationWei = allocations[cursor];
      cursor += 1;
    }
    return {
      bidder: entry.bidder,
      commitment: entry.commitment,
      revealed: reveal.valid,
      revealedAmountWei: reveal.valid ? entry.bidAmountWei.toString() : null,
      allocationWei: allocationWei.toString(),
    };
  });
  const totalValidBids = validEntries.reduce((acc, e) => acc + e.bidAmountWei, 0n);
  const totalAllocated = resultRows.reduce((acc, r) => acc + BigInt(r.allocationWei), 0n);
  return {
    kind: 'fourmeme-sealed-bid-simulation',
    simulated: true,
    label: SIMULATION_LABEL,
    createdAt: new Date().toISOString(),
    roundId,
    rule: 'sealed-bid commit → reveal → pro-rata allocation capped per bidder',
    totalAllocationWei: total.toString(),
    capPerBidderWei: cap.toString(),
    totalValidBidWei: totalValidBids.toString(),
    oversubscribed: totalValidBids > total,
    totalAllocatedWei: totalAllocated.toString(),
    unallocatedWei: unallocated.toString(),
    participants: resultRows,
    reveals: reveals.map((r) => ({ bidder: r.bidder, valid: r.valid })),
    tampered: tamperIndex !== null ? reveals.find((r) => r.index === tamperIndex)?.valid === false : null,
    privacyModel: {
      privateUntilReveal: ['bidder ↔ bid amount link (hash commitment only on the public list)'],
      publicAlways: ['commitment hashes', 'allocation rule', 'revealed bids after the reveal window', 'final allocation'],
      notProvided: ['transaction privacy', 'on-chain anonymity — this is a launch-mechanism design, not a mixer'],
    },
  };
}

/** Selective-disclosure proof for a holdings basket (commit now, reveal to an auditor later). */
export function createHoldingsDisclosureProof({ holdings, salt }) {
  if (!Array.isArray(holdings) || holdings.length === 0) throw new Error('holdings must be a non-empty array');
  if (!/^0x[0-9a-fA-F]{64}$/.test(salt ?? '')) throw new Error('salt must be 0x + 32 bytes');
  const payload = { holdings, salt: salt.toLowerCase() };
  const commitment = keccak256(encodeAbiParameters([{ type: 'string' }], [JSON.stringify(payload)]));
  return { commitment, payload };
}

export function verifyHoldingsDisclosure(commitment, payload) {
  try {
    return keccak256(encodeAbiParameters([{ type: 'string' }], [JSON.stringify(payload)])) === commitment;
  } catch {
    return false;
  }
}
