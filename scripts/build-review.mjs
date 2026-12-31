import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const read = name => JSON.parse(readFileSync(new URL('../evidence/' + name + '.json', import.meta.url)));
const scenario = (label, steps, verdict, why, measure) => ({label, steps, verdict, why, measure});
export function buildCases(load = read) {
  const e = load('openfour-evm'), s = e.synthetic;
  const later = load('openfour-recheck'), again = load('flap-recheck');
  assert.equal(later.reference.chainId,97);
  assert.equal(later.verified.canAllocate,false);
  assert.equal(later.verified.inventoryCheck.supply,'0');
  assert.equal(again.chainId,97);
  assert.equal(again.state.enabled,false);
  assert.equal(again.local.txHash,null);
  assert.equal(e.chainId,97);
  assert.equal(e.bothRpcResultsEqual,true);
  assert.equal(e.broadcastByScript,false);
  assert.equal(e.deployedAddress,null);
  assert.equal(e.txHash,null);
  assert.equal(e.reads.length,2);
  assert.equal(e.reads[0].raw,e.reads[1].raw);
  assert.equal(e.thirdParty.remainingForSale,'0');
  assert.equal(e.thirdParty.commitRejected,true);
  assert.equal(s.bidAmountWei,'400000000000000000');
  for (const key of ['commitAccepted','duplicateCommitRejected','earlyRevealRejected',
      'lateCommitRejected','changedRevealRejected','validRevealAccepted','duplicateRevealRejected'])
    assert.equal(s[key],true,key);
  const open = load('openfour-testnet').verified;
  const launch = load('openfour-launch').verified;
  const flap = load('flap-round');
  assert.ok(open.active && open.createEnabled && !open.fixtureTokenExists);
  assert.equal(Object.keys(open.modules).length,5);
  assert.equal(launch.phase,'Migrated');
  assert.equal(launch.canAllocate,false);
  assert.equal(launch.inventoryCheck.allocated,'0');
  assert.equal(flap.externalCreation.localCalldataMatches,true);
  assert.equal(flap.state.enabled,false);
  assert.equal(flap.local.contributionWei,'30000000000000000');
  assert.equal(flap.state.terms.targetRaise,'3000000000000000000');
  assert.ok(flap.local.changedRoundRejected && flap.local.repeatRejected && flap.local.validAccepted);
  const first = ['Commit a 0.4 unit bid', 'Our temporary contract recorded a commitment for a synthetic bidder. The sample salt is public.'];
  const window = ['Open the reveal window','The coordinator switched phases. Early reveals and late commitments were rejected.'];
  return [
    {id:'bids',label:'Solidity bids',question:'What happens when a bidder changes the amount?',
      files:[['BSC execution','openfour-evm'],['Preset reads','openfour-testnet']],
      boundary:'Block ' + e.finalized + ' · Two BSC testnet RPCs returned identical results for our temporary contract. No deployment or purchase.',
      cases:[scenario('Original bid',[first,window,['Reveal the same amount','The amount and salt matched the commitment. The contract accepted the reveal once.']],
        'Reveal accepted','This checks a bid against its commitment. It does not allocate a token or settle a trade.','0.4 units · synthetic bid'),
        scenario('Add 1 wei',[first,window,['Try 0.400000000000000001','The extra wei changed the commitment. The altered reveal failed, leaving the original bid available.']],
          'Change rejected','The bidder could still reveal the committed amount after a failed attempt.','1 wei difference'),
        scenario('Repeat reveal',[first,['Reveal once','The original reveal succeeded. The contract marked that address as already revealed.'],
          ['Try the same reveal again','The contract refused the duplicate. It also blocked a second commitment from the same bidder.']],
          'Duplicate rejected','A repeated submission cannot count as another bid in this round.','1 accepted · 1 rejected')]},
    {id:'inventory',label:'OpenFour',question:'Is this sale still open?',
      files:[['Launch and vault','openfour-launch'],['Recheck','openfour-recheck'],['Testnet preset','openfour-testnet'],['Solidity check','openfour-evm']],
      boundary:'MORE published the launch. Inventory remained zero at block ' + later.finalized.number + '. OpenFour did not execute our bid rules.',
      cases:[scenario('Closed sale',[
        ['Locate the launch','The creation event for MORE’s testnet example matched its Core record.'],
        ['Check inventory','The vault had migrated. Its remaining balance for sale was zero.'],
        ['Deny the commitment','The temporary contract read that vault directly. With zero inventory it rejected a new bid.']
      ],'Sale closed','Every bidder received zero in our local allocation check. No balance changed.','0 units available'),
      scenario('Preset only',[
        ['Read the registry','The official testnet Registry and Core pointed to each other at block ' + open.blockNumber + '.'],
        ['Inspect Bonding V1','The active preset listed five modules and allowed creation at that block.'],
        ['Look up the example asset','Core had no record of the synthetic token from our original demo.']
      ],'No token found','A working preset does not establish that an example asset was launched.','5 modules · 0 demo tokens')]},
    {id:'flap',label:'Flap',question:'Does the launch input match its event?',
      files:[['SHLD launch','flap-round'],['Recheck','flap-recheck'],['Factory comparison','flap-fixture']],
      boundary:'The independent Shielded Launch project created SHLD. We read its public testnet record and simulated participation locally.',
      cases:[scenario('Check launch',[
        ['Decode SHLD creation','The Portal event and launch input identified the same factory.'],
        ['Rebuild the input','The locally encoded call data matched the original input. The preview sent no value.'],
        ['Check current status','The factory was disabled at blocks ' + flap.state.block + ' and ' + again.state.block + '. Existing sales may have separate rules.']
      ],'Preview only','The factory record does not confirm permission to launch or participate.','Factory disabled'),
      scenario('Change round',[
        ['Size a sample request','One percent of the recorded 3 tBNB target is 0.03 tBNB.'],
        ['Bind the round','The local commitment ties the example to this launcher and creation event.'],
        ['Reuse it elsewhere','A different round or amount failed the local check. A repeat also failed.']
      ],'Reuse blocked','No contribution left a wallet. The check only compared synthetic input with the recorded launch terms.','0.03 tBNB · simulated')]}
  ];
}

export const serialize = cases => '// Generated by scripts/build-review.mjs from public evidence.\nconst reviewCases = ' +
  JSON.stringify(cases, null, 2) + ';\n';

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  writeFileSync(new URL('../review/cases.js', import.meta.url), serialize(buildCases()));
