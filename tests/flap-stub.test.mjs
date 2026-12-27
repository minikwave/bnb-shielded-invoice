import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeFunctionData } from 'viem';
import { FLAP } from '../src/config.mjs';
import {
  FLAP_PORTAL_ABI,
  FlapStubError,
  buildFlapTestnetPreviewUrl,
  buildNewLauncherCalldata,
  checkFlapPortalReadOnly,
  computeParticipationCommitment,
  computeParticipationNullifier,
  createPrivateParticipationPlan,
} from '../src/flap-stub.mjs';

const FACTORY = '0x000000000000000000000000000000000000dEaD';
const PARTICIPANT = '0x000000000000000000000000000000000000cafe';
const SALT = `0x${'11'.repeat(32)}`;

test('Pool Launch Portal constant is the official address on both chains', () => {
  assert.equal(FLAP.poolLaunchPortal.toLowerCase(), '0x000042108465206185a077edc3f3fd2b49060000');
  assert.equal(FLAP.poolLaunchPortal, '0x000042108465206185A077Edc3F3fd2b49060000');
});

test('testnet preview URL uses chain=bnb-testnet and factory param', () => {
  const url = buildFlapTestnetPreviewUrl(FACTORY);
  assert.equal(url, `https://flap.sh/create/launcher?chain=bnb-testnet&factory=${FACTORY}`);
  assert.throws(() => buildFlapTestnetPreviewUrl('not-an-address'), (e) => e instanceof FlapStubError && e.code === 'INVALID_FACTORY');
});

test('newLauncher calldata targets the Portal and decodes back', () => {
  const built = buildNewLauncherCalldata({ factory: FACTORY, data: '0x1234' });
  assert.equal(built.to, FLAP.poolLaunchPortal);
  assert.equal(built.chainId, 97);
  assert.match(built.note, /SIMULATED/);
  const decoded = decodeFunctionData({ abi: FLAP_PORTAL_ABI, data: built.calldata });
  assert.equal(decoded.functionName, 'newLauncher');
  assert.equal(decoded.args[0].toLowerCase(), FACTORY.toLowerCase());
  assert.equal(decoded.args[1], '0x1234');
  assert.throws(() => buildNewLauncherCalldata({ factory: FACTORY, data: '0xzz' }), (e) => e.code === 'INVALID_DATA');
});

test('participation commitment and nullifier are deterministic and salt-bound', () => {
  const c1 = computeParticipationCommitment({ roundId: 'r1', participant: PARTICIPANT, contributionWei: '100', salt: SALT });
  const c2 = computeParticipationCommitment({ roundId: 'r1', participant: PARTICIPANT, contributionWei: '100', salt: SALT });
  const c3 = computeParticipationCommitment({ roundId: 'r1', participant: PARTICIPANT, contributionWei: '101', salt: SALT });
  const c4 = computeParticipationCommitment({ roundId: 'r1', participant: PARTICIPANT, contributionWei: '100', salt: `0x${'22'.repeat(32)}` });
  assert.match(c1, /^0x[0-9a-f]{64}$/);
  assert.equal(c1, c2);
  assert.notEqual(c1, c3);
  assert.notEqual(c1, c4);
  const n1 = computeParticipationNullifier({ roundId: 'r1', salt: SALT });
  assert.equal(n1, computeParticipationNullifier({ roundId: 'r1', salt: SALT }));
  assert.notEqual(n1, computeParticipationNullifier({ roundId: 'r2', salt: SALT }));
  assert.equal(n1.toLowerCase().includes('11'.repeat(32)), false, 'nullifier must not leak the salt');
});

test('private participation plan is SIMULATED and carries guards', () => {
  const plan = createPrivateParticipationPlan({
    roundId: 'r1',
    participant: PARTICIPANT,
    contributionWei: '10000000000000000',
    salt: SALT,
    factory: FACTORY,
  });
  assert.equal(plan.simulated, true);
  assert.equal(plan.chainId, 97);
  assert.equal(plan.portal, FLAP.poolLaunchPortal);
  assert.equal(plan.commitment, computeParticipationCommitment({ roundId: 'r1', participant: PARTICIPANT, contributionWei: '10000000000000000', salt: SALT }));
  assert.equal(plan.nullifier, computeParticipationNullifier({ roundId: 'r1', salt: SALT }));
  assert.equal(plan.previewUrl, buildFlapTestnetPreviewUrl(FACTORY));
  assert.ok(plan.guards.length >= 6);
  assert.ok(plan.guards.some((g) => /mainnet/i.test(g)));
  assert.equal(plan.commitCalldataPreview.to, FLAP.poolLaunchPortal);
  assert.throws(() => createPrivateParticipationPlan({ roundId: 'r1', participant: 'bad', contributionWei: '1', salt: SALT }), (e) => e.code === 'INVALID_PARTICIPANT');
  assert.throws(() => createPrivateParticipationPlan({ roundId: 'r1', participant: PARTICIPANT, contributionWei: '1', salt: '0x12' }), (e) => e.code === 'INVALID_SALT');
});

test('checkFlapPortalReadOnly: parses chainId + bytecode via injected fetch', async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body.method);
    if (body.method === 'eth_chainId') return { json: async () => ({ result: '0x61' }) };
    return { json: async () => ({ result: '0x6080604052' }) };
  };
  const res = await checkFlapPortalReadOnly({ fetchFn: fakeFetch });
  assert.equal(res.chainId, 97);
  assert.equal(res.portalHasCode, true);
  assert.equal(res.codeSizeBytes, 5);
  assert.deepEqual(calls, ['eth_chainId', 'eth_getCode']);
  const empty = await checkFlapPortalReadOnly({ fetchFn: async (u, i) => ({ json: async () => ({ result: JSON.parse(i.body).method === 'eth_chainId' ? '0x61' : '0x' }) }) });
  assert.equal(empty.portalHasCode, false);
  const err = await checkFlapPortalReadOnly({ fetchFn: async () => { throw new Error('rpc down'); } });
  assert.match(err.error, /rpc down/);
});
