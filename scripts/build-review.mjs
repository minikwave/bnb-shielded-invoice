import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { compareLaunches } from './launch-comparison.mjs';

const read = name => JSON.parse(readFileSync(new URL('../evidence/' + name + '.json', import.meta.url)));
const scenario = (label, steps, verdict, why, measure) => ({label, steps, verdict, why, measure});
export function buildCases(load = read) {
  const { probe: e, after: later, last, preset, priorBlock, block, count, unitWei, sampleMatches } = compareLaunches(load);
  assert.equal(sampleMatches, false);
  const tBNB = wei => wei.padStart(19, '0').replace(/(\d{18})$/, '.$1').replace(/\.?0+$/, '');
  const unit = tBNB(unitWei), sample = tBNB(last.local.contributionWei);
  const short = address => address.slice(0,6) + '…' + address.slice(-4);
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
      files:[['Both Cores','launch-comparison'],['Launch and vault','openfour-launch'],['Recheck','openfour-recheck'],['Testnet preset','openfour-testnet'],['Solidity check','openfour-evm'],['Core lookup','launch-readiness']],
      boundary:'MORE published the launch. Inventory remained zero at block ' + block + '. OpenFour did not execute our bid rules.',
      cases:[scenario('Closed sale',[
        ['Locate the launch','The creation event for MORE’s testnet example matched its Core record.'],
        ['Check inventory','The vault had migrated. Its remaining balance for sale was zero.'],
        ['Deny the commitment','The temporary contract read that vault directly. With zero inventory it rejected a new bid.']
      ],'Sale closed','Every bidder received zero in our local allocation check. No balance changed.','0 units available'),
      scenario('Compare Cores',[
        ['Check the preset','At block ' + priorBlock + ', Bonding V1 allowed creation. All five module addresses had code.'],
        ['Query the official Core','At block ' + block + ', the official Core ' + short(later.official.core) + ' returned exists = false for MORE.'],
        ['Query the event emitter','At the same block, ' + short(later.reference.core) + ' returned exists = true for the same token. The vault and creation block matched the event.']
      ],'External Core only','The two Cores keep separate token records. The vault pointed to the external Core and had no inventory left.','1 token · 2 Core lookups')]},
    {id:'flap',label:'Flap',question:'Does the sample fit the SHLD round?',
      files:[['SHLD terms','launch-comparison'],['SHLD launch','flap-round'],['Recheck','flap-recheck'],['Factory comparison','flap-fixture'],['Factory code','launch-readiness']],
      boundary:'The independent Shielded Launch project created SHLD. We read its public testnet record and simulated participation locally.',
      cases:[scenario('Compare amounts',[
        ['Read the launcher','At block ' + block + ', SHLD specified a fixed ' + unit + ' tBNB per commitment. The minimum and maximum were both ' + count + '.'],
        ['Check the target',count + ' × ' + unit + ' tBNB matches the 3 tBNB target. These settings do not show how many people joined or whether the round is open.'],
        ['Compare the local sample','Our ' + sample + ' tBNB example passes the local commitment check but falls below the fixed amount.']
      ],'Amount mismatch','Only the amounts were compared. No deposit was attempted and no rejection was observed on-chain.',sample + ' sample · ' + unit + ' tBNB required'),
      scenario('Check launch',[
        ['Decode SHLD creation','The Portal event and launch input identified the same factory.'],
        ['Rebuild the input','The locally encoded call data matched the original input. The preview sent no value.'],
        ['Check the factory','At block ' + block + ' Portal still linked SHLD to its original factory. The factory was disabled. Its flag alone cannot determine if the existing round is open.']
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
