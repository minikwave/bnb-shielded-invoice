import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checkLaunchEvidence } from './check-launch-evidence.mjs';
import { validate } from './launch-readiness.mjs';

const read = name => JSON.parse(readFileSync(new URL('../evidence/' + name + '.json', import.meta.url)));
const scenario = (label, steps, verdict, why, measure) => ({label, steps, verdict, why, measure});
export function buildCases(load = read) {
  const { probe: e, after: later, preset } = checkLaunchEvidence(load);
  const joint = validate(load('launch-readiness'));
  const open = preset.verified;
  assert.ok(open.active && open.createEnabled && !open.fixtureTokenExists);
  assert.equal(Object.keys(open.modules).length,5);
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
      files:[['Launch and vault','openfour-launch'],['Recheck','openfour-recheck'],['Testnet preset','openfour-testnet'],['Solidity check','openfour-evm'],['Core lookup','launch-readiness']],
      boundary:'MORE published the launch. Inventory remained zero at block ' + later.finalized.number + '. OpenFour did not execute our bid rules.',
      cases:[scenario('Closed sale',[
        ['Locate the launch','The creation event for MORE’s testnet example matched its Core record.'],
        ['Check inventory','The vault had migrated. Its remaining balance for sale was zero.'],
        ['Deny the commitment','The temporary contract read that vault directly. With zero inventory it rejected a new bid.']
      ],'Sale closed','Every bidder received zero in our local allocation check. No balance changed.','0 units available'),
      scenario('Preset only',[
        ['Read the registry','Three testnet RPCs agreed on the official Registry and Core at block ' + joint + '.'],
        ['Inspect Bonding V1','The preset allowed creation. All five module addresses had runtime code.'],
        ['Look up MORE','The official Core had no record of MORE. The earlier launch used a separate Core.']
      ],'No token found','A working preset does not establish that an example asset was launched.','5 modules · 0 MORE records')]},
    {id:'flap',label:'Flap',question:'Does the launch input match its event?',
      files:[['SHLD launch','flap-round'],['Recheck','flap-recheck'],['Factory comparison','flap-fixture'],['Factory code','launch-readiness']],
      boundary:'The independent Shielded Launch project created SHLD. We read its public testnet record and simulated participation locally.',
      cases:[scenario('Check launch',[
        ['Decode SHLD creation','The Portal event and launch input identified the same factory.'],
        ['Rebuild the input','The locally encoded call data matched the original input. The preview sent no value.'],
        ['Check current status','At block ' + joint + ' Portal still linked SHLD to the original factory. Its disabled flag and multiplier matched an address without code.']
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
