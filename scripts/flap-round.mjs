// Read-only interoperability check against an independently published third-party example.
// No account, wallet, arbitrary RPC method, raw creator data or mutable contract call.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  decodeEventLog, decodeFunctionData, decodeFunctionResult, encodeFunctionData, getAddress,
  keccak256, parseAbi, size, stringToHex, toEventSelector, zeroAddress,
} from 'viem';
import {
  FLAP_EVENT_ABI, FLAP_PORTAL_ABI, buildNewLauncherCalldata, createPrivateParticipationPlan,
  computeParticipationCommitment, computeParticipationNullifier,
} from '../src/flap-stub.mjs';

const rpc = 'https://bsc-testnet.bnbchain.org';
const portal = '0x000042108465206185A077Edc3F3fd2b49060000';
const externalTx = '0x8eb0a79e55332216b917c745e320b2c4a1250a42ca2078acc1b4ff1149effc2b';
const factory = '0xA7e901f89b46d771E83Cce30C93CEcbB431bA5DB';
const launcher = '0x8D85185C003399Af0c75e1946fE68C0a111c5916';
const abi = parseAbi([
  'function getLauncher(address) view returns (address)',
  'function launcherFactoryMultiplier(address) view returns (bool, uint16)',
  'function featureFlags() view returns (uint256)',
  'function SALT_LOCK_FEE() view returns (uint256)',
  'function factorySpecVersion() view returns (string)',
  'function description() view returns (string)',
]);

async function batch(calls) {
  const body = calls.map(([method, params], id) => ({ jsonrpc: '2.0', id, method, params }));
  const response = await fetch(rpc, {
    method: 'POST', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  assert.ok(response.ok, 'HTTP ' + response.status);
  const answers = await response.json();
  assert.equal(answers.length, body.length);
  return body.map(({ id, method }) => {
    const reply = answers.find(item => item.id === id && item.jsonrpc === '2.0');
    assert.ok(reply?.result != null && !reply.error, 'RPC failed on ' + method);
    return reply.result;
  });
}

// Persist only the numeric terms and token label. Discard creator and free-form text.
export function terms(text) {
  const { v, symbol, quoteToken, targetRaise, poolTokenRatio } = JSON.parse(text);
  assert.equal(v, 1);
  assert.equal(symbol, 'SHLD');
  assert.equal(quoteToken, zeroAddress);
  assert.match(targetRaise, /^[1-9][0-9]{0,77}$/);
  assert.match(poolTokenRatio, /^[1-9][0-9]{0,18}$/);
  assert.ok(BigInt(poolTokenRatio) <= 10n ** 18n);
  return { v, symbol, quoteToken, targetRaise, poolTokenRatio };
}

export function inspectExternal(tx, receipt) {
  assert.equal(tx.hash, externalTx);
  assert.equal(receipt.transactionHash, externalTx);
  assert.equal(receipt.status, '0x1');
  assert.equal(getAddress(tx.to), portal);
  assert.equal(getAddress(receipt.to), portal);
  assert.equal(tx.blockHash, receipt.blockHash);
  assert.equal(tx.blockNumber, receipt.blockNumber);
  const topic = toEventSelector('FlapNewLauncherCreated(address,address,address,string)');
  const events = receipt.logs.filter(l => getAddress(l.address) === portal && l.topics[0] === topic);
  assert.equal(events.length, 1);
  const { args } = decodeEventLog({ abi: FLAP_EVENT_ABI, ...events[0] });
  assert.equal(args.launcher, launcher);
  assert.equal(args.launcherFactory, factory);
  const call = decodeFunctionData({ abi: FLAP_PORTAL_ABI, data: tx.input });
  assert.equal(call.functionName, 'newLauncher');
  assert.equal(call.args[0], factory);
  const preview = buildNewLauncherCalldata({ factory, data: call.args[1] });
  assert.equal(preview.chainId, 97);
  assert.equal(preview.to, portal);
  assert.ok(preview.calldata === tx.input, 'Calldata mismatch');
  return { terms: terms(args.description), launchData: call.args[1], evidence: {
    thirdParty: true, txHash: externalTx, block: Number(tx.blockNumber), blockHash: tx.blockHash,
    event: 'FlapNewLauncherCreated', logIndex: Number(events[0].logIndex),
    launcher, factory, valueWei: BigInt(tx.value).toString(),
    payloadBytes: size(call.args[1]), calldataHash: preview.calldataHash,
    localCalldataMatches: true, localPreviewValueWei: preview.value,
  } };
}

// The participation checks are local. Portal.newLauncher is a creation call only.
export function simulate(launchData, targetRaise) {
  const roundId = 'flap:97:' + launcher + ':' + externalTx;
  const plan = createPrivateParticipationPlan({
    roundId, participant: '0x000000000000000000000000000000000000cafe',
    contributionWei: (BigInt(targetRaise) / 100n).toString(),
    salt: keccak256(stringToHex('public demonstration only:' + roundId)),
    factory, launcherData: launchData,
  });
  const seen = new Set();
  function admit(reveal) {
    if (reveal.roundId !== roundId || computeParticipationCommitment(reveal) !== plan.commitment) return false;
    const key = computeParticipationNullifier(reveal);
    if (key !== plan.nullifier || seen.has(key)) return false;
    seen.add(key);
    return true;
  }
  const changedAmountRejected = !admit({ ...plan.reveal, contributionWei: '1' });
  const changedRoundRejected = !admit({ ...plan.reveal, roundId: roundId + '-other' });
  const validAccepted = admit(plan.reveal);
  const repeatRejected = !admit(plan.reveal);
  assert.ok(changedAmountRejected && changedRoundRejected && validAccepted && repeatRejected);
  return { simulated: true, txHash: null, roundId, contributionWei: plan.reveal.contributionWei,
    commitment: plan.commitment, nullifier: plan.nullifier, changedAmountRejected,
    changedRoundRejected, validAccepted, repeatRejected, previewCalldataHash: plan.commitCalldataPreview.calldataHash };
}

export async function collect() {
  const [chain, block, tx, receipt] = await batch([
    ['eth_chainId', []], ['eth_getBlockByNumber', ['finalized', false]],
    ['eth_getTransactionByHash', [externalTx]], ['eth_getTransactionReceipt', [externalTx]],
  ]);
  assert.equal(chain, '0x61');
  const source = inspectExternal(tx, receipt);
  assert.ok(Number(block.number) > source.evidence.block);
  const views = [
    [portal, 'getLauncher', [launcher]], [portal, 'launcherFactoryMultiplier', [factory]],
    [portal, 'featureFlags', []], [portal, 'SALT_LOCK_FEE', []],
    [factory, 'factorySpecVersion', []], [launcher, 'description', []],
  ];
  const [pinned, factoryCode, launcherCode, ...responses] = await batch([
    ['eth_getBlockByNumber', [block.number, false]],
    ['eth_getCode', [factory, block.number]], ['eth_getCode', [launcher, block.number]],
    ...views.map(([to, functionName, args]) =>
      ['eth_call', [{ to, data: encodeFunctionData({ abi, functionName, args }) }, block.number]]),
  ]);
  assert.equal(pinned.hash, block.hash);
  assert.ok(size(factoryCode) > 0 && size(launcherCode) > 0);
  const [registeredFactory, [enabled, multiplierBps], flags, fee, version, description] =
    responses.map((data, index) => decodeFunctionResult({ abi, functionName: views[index][1], data }));
  assert.equal(registeredFactory, factory);
  assert.equal(version, 'lf-v1');
  assert.ok(multiplierBps <= 10000);
  assert.deepEqual(terms(description), source.terms);
  const local = simulate(source.launchData, source.terms.targetRaise);
  assert.equal(local.previewCalldataHash, source.evidence.calldataHash);
  return {
    schema: 'flap-round/v1', observedAt: new Date().toISOString(), chainId: 97, rpc, portal,
    externalSource: 'https://github.com/gaengji7512/flap-shielded-launch/blob/main/README.md',
    externalCreation: source.evidence,
    state: { block: Number(block.number), blockHash: block.hash, registeredFactory, version,
      factoryBytes: size(factoryCode), launcherBytes: size(launcherCode), enabled, multiplierBps,
      featureFlags: flags.toString(), creationPauseBit: Boolean(flags & 1n), saltLockFeeWei: fee.toString(),
      descriptionMatchesEventTerms: true, terms: source.terms },
    local,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = await collect();
  mkdirSync(new URL('../out/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../out/flap-round.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
  console.log('out/flap-round.json', report.state.block, 'Third-party creation verified. Local simulation only.');
}
