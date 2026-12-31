import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { check as checkEntries } from './flap-entries.mjs';
import { check as checkMarkets } from './flap-status.mjs';
import { validate as flapWindow } from './flap-window.mjs';
import { reviewWindow } from './openfour-window.mjs';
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
  const scan = reviewWindow(load('openfour-window'));
  const entries = checkEntries(load('flap-entries'));
  const markets = checkMarkets(load('flap-status'));
  const {straw5,range,launches,shld} = flapWindow(load('flap-window'));
  assert.equal(shld.denominationWei, unitWei);
  assert.equal(scan.activeParticipationVerified, false);
  assert.equal(scan.thirdParty.remainingTokenUnits, '0');
  assert.equal(scan.window.possibleBlocks.length, 0);
  const tickets = BigInt(straw5.ticketPriceRaw) / 10n**BigInt(straw5.quoteDecimals);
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
      files:[['Recent checks','openfour-window'],['Both Cores','launch-comparison'],['Launch and vault','openfour-launch'],['Recheck','openfour-recheck'],['Testnet preset','openfour-testnet'],['Solidity check','openfour-evm'],['Core lookup','launch-readiness']],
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
      ],'External Core only','The two Cores keep separate token records. The vault pointed to the external Core and had no inventory left.','1 token · 2 Core lookups'),
      scenario('Recent checks',[
        ['Read the vault again','At block ' + scan.window.to + ', MORE was still sold out. Recorded proceeds matched the target.'],
        ['Review the listing','None of the ' + scan.publicList.rows + ' public listings identified BSC testnet chain 97. A network code alone cannot identify the chain.'],
        ['Limit the claim','The ' + scan.window.blocks + ' headers cover only 14 seconds. None included the tracked creation event. Earlier launches could still be open.']
      ],'Access unknown','This sample does not establish an open Four.meme launch. No bids were placed.','31 Dec 2026 · public reads')]},
    {id:'flap',label:'Flap',question:'Which launches can we verify?',
      files:[['Launch times','flap-window'],['Activity','flap-entries'],['Token status','flap-status'],['SHLD terms','launch-comparison'],['SHLD launch','flap-round'],['Recheck','flap-recheck'],['Factory comparison','flap-fixture'],['Factory code','launch-readiness']],
      boundary:'Third-party launches on BSC testnet. Checked on 31 Dec 2026 at 09:40 UTC. No tickets purchased or funds moved.',
      cases:[scenario('Compare amounts',[
        ['Read the launcher','At block ' + block + ', SHLD specified a fixed ' + unit + ' tBNB per commitment. The minimum and maximum were both ' + count + '.'],
        ['Check the target',count + ' × ' + unit + ' tBNB matches the 3 tBNB target. These settings do not show how many people joined or whether the round is open.'],
        ['Compare the local sample','Our ' + sample + ' tBNB example passes the local commitment check but falls below the fixed amount.']
      ],'Amount mismatch','Only the amounts were compared. No deposit was attempted and no rejection was observed on-chain.',sample + ' sample · ' + unit + ' tBNB required'),
      scenario('STRAW5',[
        ['Check the closing time','Of ' + launches.length + ' Portal launches in ' + (range.toBlock-range.fromBlock+1).toLocaleString('en-US') + ' blocks, STRAW5 had an explicit close after the check. Four had closed and one was unclear.'],
        ['Read the ticket price',tickets + ' ERC-20 test tokens labelled ' + straw5.quoteSymbol + ' per ticket. The token symbol does not establish monetary value.'],
        ['Check availability','The contract specifies ' + straw5.seats + ' winning seats. The launcher balance does not tell us how many entries remain.']
      ],'Access unknown','The closing time was still ahead. Wallet eligibility and remaining capacity were unverified. No entry was attempted.',straw5.closesAt.slice(0,10)+' · '+straw5.closesAt.slice(11,19)+' UTC'),
      scenario('Activity',[
        ['Match receipt logs',entries.successfulLauncherCalls + ' successful third-party calls each matched a launcher log and a transfer of ' + tickets + ' test tokens.'],
        ['Separate calls from bidders','A wallet can make more than one call. Six winning seats do not tell us how many entries remain.'],
        ['Check market status',markets.dex.map(item=>item.symbol).join(', ') + ' had pools at block ' + markets.block + '. STRAW5 had no mapped pool. Entry conditions remain unknown.']
      ],'Activity verified','We checked prior transactions only. No ticket purchase, signature or deposit was made by this demo.',entries.transferCount + ' calls · access unknown'),
      scenario('Check launch',[
        ['Decode SHLD creation','The Portal event and launch input identified the same factory.'],
        ['Rebuild the input','The locally encoded call data matched the original input. The preview sent no value.'],
        ['Check the factory','Portal still linked SHLD to the disabled factory. Creation time plus the configured 30 days suggests a close on ' + shld.estimatedClose.slice(0,10) + '. Actual access is unknown.']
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
