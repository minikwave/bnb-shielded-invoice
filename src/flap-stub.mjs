// Flap — Pool Launch protocol (BNB Chain) — TESTNET PREVIEW STUB + private participation guard.
//
// Facts (docs.flap.sh, fetched 2026-12-26):
//   - Pool Launch Portal is 0x000042108465206185A077Edc3F3fd2b49060000 on BOTH
//     BNB Chain (56) and BNB Chain Testnet (97). (It is NOT the bonding-curve Portal.)
//   - Mainnet is beta: a LauncherFactory must be audited and enabled on the Portal by Flap.
//   - Testnet preview: /create/launcher?chain=bnb-testnet&factory=<YOUR_FACTORY> works
//     before Flap enables the factory; launchers are always created THROUGH the Portal:
//       newLauncher(address launcherFactory, bytes data) external payable returns (address launcher)
//
// This stub never sends a transaction. It builds calldata/preview URLs and a
// commit-reveal private participation plan (SIMULATED, labelled as such).
import { encodeAbiParameters, encodeFunctionData, isAddress, keccak256, stringToHex } from 'viem';
import { BNB, FLAP } from './config.mjs';

export class FlapStubError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'FlapStubError';
    this.code = code;
  }
}

export const FLAP_PORTAL_ABI = Object.freeze([
  {
    type: 'function',
    name: 'newLauncher',
    stateMutability: 'payable',
    inputs: [
      { name: 'launcherFactory', type: 'address' },
      { name: 'data', type: 'bytes' },
    ],
    outputs: [{ name: 'launcher', type: 'address' }],
  },
  {
    type: 'function',
    name: 'launcherFactoryMultiplier',
    stateMutability: 'view',
    inputs: [{ name: 'factory', type: 'address' }],
    outputs: [
      { name: 'enabled', type: 'bool' },
      { name: 'multiplierBps', type: 'uint16' },
    ],
  },
]);

export const FLAP_EVENT_ABI = Object.freeze([
  {
    type: 'event',
    name: 'FlapNewLauncherCreated',
    inputs: [
      { indexed: false, name: 'launcher', type: 'address' },
      { indexed: false, name: 'launcherFactory', type: 'address' },
      { indexed: false, name: 'creator', type: 'address' },
      { indexed: false, name: 'description', type: 'string' },
    ],
  },
]);

export function buildFlapTestnetPreviewUrl(factory) {
  if (!isAddress(factory ?? '')) {
    throw new FlapStubError('INVALID_FACTORY', 'factory must be a valid EVM address');
  }
  return FLAP.testnetPreviewUrlTemplate.replace('{factory}', factory);
}

/** Calldata for Portal.newLauncher(factory, data) — testnet preview only, never broadcast here. */
export function buildNewLauncherCalldata({ factory, data = '0x' }) {
  if (!isAddress(factory ?? '')) {
    throw new FlapStubError('INVALID_FACTORY', 'factory must be a valid EVM address');
  }
  if (typeof data !== 'string' || !/^0x([0-9a-fA-F]{2})*$/.test(data)) {
    throw new FlapStubError('INVALID_DATA', 'data must be 0x-prefixed hex bytes');
  }
  const calldata = encodeFunctionData({
    abi: FLAP_PORTAL_ABI,
    functionName: 'newLauncher',
    args: [factory, data],
  });
  return {
    chainId: FLAP.testnetChainId,
    to: FLAP.poolLaunchPortal,
    value: '0',
    calldata,
    calldataHash: keccak256(calldata),
    note: 'SIMULATED — built locally, NOT broadcast. Mainnet requires Flap audit + Portal enablement.',
  };
}

export function computeParticipationCommitment({ roundId, participant, contributionWei, salt }) {
  const encoded = encodeAbiParameters(
    [{ type: 'string' }, { type: 'address' }, { type: 'uint256' }, { type: 'bytes32' }],
    [String(roundId), participant, BigInt(contributionWei), normalizeSalt(salt)],
  );
  return keccak256(encoded);
}

export function computeParticipationNullifier({ roundId, salt }) {
  return keccak256(stringToHex(`flap-private-participation|${roundId}|${normalizeSalt(salt)}`));
}

function normalizeSalt(salt) {
  if (typeof salt !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(salt)) {
    throw new FlapStubError('INVALID_SALT', 'salt must be a 0x-prefixed 32-byte hex string');
  }
  return salt.toLowerCase();
}

/**
 * Private participation guard plan: a participant commits to a contribution
 * (commitment only) and reveals later. What this hides is the LINK between a
 * wallet and the participant's intent/identity — not on-chain value, which is
 * public whenever native BNB moves.
 */
export function createPrivateParticipationPlan({
  roundId,
  participant,
  contributionWei,
  salt,
  factory = '0x000000000000000000000000000000000000dEaD',
  launcherData = '0x',
} = {}) {
  if (typeof roundId !== 'string' || roundId.trim().length === 0) throw new FlapStubError('INVALID_ROUND_ID', 'roundId required');
  if (!isAddress(participant ?? '')) throw new FlapStubError('INVALID_PARTICIPANT', 'participant must be an EVM address');
  if (!/^\d+$/.test(String(contributionWei))) throw new FlapStubError('INVALID_AMOUNT', 'contributionWei must be an integer string');
  const normalizedSalt = normalizeSalt(salt);
  const commitment = computeParticipationCommitment({ roundId, participant, contributionWei, salt: normalizedSalt });
  const nullifier = computeParticipationNullifier({ roundId, salt: normalizedSalt });
  const calldataPreview = buildNewLauncherCalldata({ factory, data: launcherData });
  return {
    kind: 'flap-private-participation-plan',
    simulated: true,
    createdAt: new Date().toISOString(),
    chainId: FLAP.testnetChainId,
    protocol: 'Flap Pool Launch (testnet preview)',
    portal: FLAP.poolLaunchPortal,
    previewUrl: buildFlapTestnetPreviewUrl(factory),
    factory,
    roundId,
    commitment,
    nullifier,
    // Reveal data: keep private until the commit phase is closed, then publish to verify.
    reveal: { roundId, participant, contributionWei: String(contributionWei), salt: normalizedSalt },
    commitCalldataPreview: calldataPreview,
    guards: [
      'Commit phase publishes ONLY the commitment (keccak256 of roundId, participant, contributionWei, salt). Keep salt and participant private until reveal.',
      'Use a fresh, previously unused wallet for this round so the participation is not linked to your main / KYC address.',
      'Nullifier = keccak256("flap-private-participation|roundId|salt") — record it to reject double participation in the same round.',
      'What stays PUBLIC: launcher creation tx, any native BNB contributed on-chain, pool trades after launch. This hides the identity/intent link, not on-chain value.',
      'Mainnet beta: never call Portal.newLauncher on mainnet until Flap has audited and enabled your factory. Use the BNB Chain Testnet preview URL only.',
      'Create launchers ONLY via Portal.newLauncher (never call the factory directly). description() JSON must disclose fees and every revenue party. A launcher launches once (LauncherAlreadyLaunched).',
      'Launcher sets (extensionID, extensionData) = LaunchExtensionHelper.encodeCreator(creator) so the launch event shows the real creator.',
    ],
    limits: [
      'Testnet preview only — not a mainnet integration until Flap enables the factory.',
      'No transaction is signed or sent by this scaffold.',
    ],
  };
}

/** Read-only: BSC testnet chainId + Portal bytecode presence. No transaction. */
export async function checkFlapPortalReadOnly({
  rpcUrl = BNB.testnetRpc,
  fetchFn = globalThis.fetch,
  timeoutMs = 10000,
} = {}) {
  const out = {
    rpcUrl,
    chainId: null,
    portal: FLAP.poolLaunchPortal,
    portalHasCode: false,
    codeSizeBytes: 0,
    error: null,
  };
  try {
    const rpc = async (method, params) => {
      const res = await fetchFn(rpcUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const json = await res.json();
      if (json.error) throw new Error(`${method}: ${json.error.message}`);
      return json.result;
    };
    out.chainId = Number.parseInt(await rpc('eth_chainId', []), 16);
    const code = await rpc('eth_getCode', [FLAP.poolLaunchPortal, 'latest']);
    out.portalHasCode = typeof code === 'string' && code !== '0x' && code.length > 2;
    out.codeSizeBytes = out.portalHasCode ? (code.length - 2) / 2 : 0;
  } catch (error) {
    out.error = error?.message ?? String(error);
  }
  return out;
}
