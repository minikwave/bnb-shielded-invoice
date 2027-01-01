import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { verifyEntry } from './straw5-entry.mjs';
import { verifyGuest } from './openbell-guest.mjs';
import { check as checkEntries } from './flap-entries.mjs';
import { check as checkMarkets } from './flap-status.mjs';
import { validate as flapWindow } from './flap-window.mjs';
import { reviewWindow } from './openfour-window.mjs';
import { compareLaunches } from './launch-comparison.mjs';
import { publicAnchor } from './public-anchor.mjs';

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
  const proof = publicAnchor(load('anchor-testnet'));
  const guest = verifyGuest(load('openbell-guest'));
  const {evidence, checks} = guest.publicVerification;
  const guestLink = (step, label) => {
    const tx = evidence.find(row => row.step === step);
    assert.equal(tx.url, 'https://testnet.bscscan.com/tx/' + tx.txHash);
    return {label, url: tx.url, block: tx.block};
  };
  const entry = verifyEntry(load('straw5-entry'));
  assert.equal(entry.entryTx, '0x3b99553a5e355e256ca678bfce58e4158763b510cf2a8276663073548657aa33');
  assert.equal(entry.entered, true);
  assert.equal(entry.ordinal, 13);
  assert.equal(entry.entryIndex, 12);
  assert.equal(entry.remainingAllowance, '0');
  const entries = checkEntries(load('flap-entries'));
  const markets = checkMarkets(load('flap-status'));
  const {straw5,range,launches,shld} = flapWindow(load('flap-window'));
  assert.equal(entry.launcher, straw5.launcher);
  assert.equal(entry.quote, straw5.quoteToken);
  assert.equal(entry.seats, straw5.seats);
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
      files:[['Entry receipt','straw5-entry'],['Launch times','flap-window'],['Activity','flap-entries'],['Token status','flap-status'],['SHLD terms','launch-comparison'],['SHLD launch','flap-round'],['Recheck','flap-recheck'],['Factory comparison','flap-fixture'],['Factory code','launch-readiness']],
      boundary:'31 Dec 2026 · Our test wallet joined Long Straw on Flap. The SHLD example is simulated.',
      cases:[scenario('Compare amounts',[
        ['Read the launcher','At block ' + block + ', SHLD specified a fixed ' + unit + ' tBNB per commitment. The minimum and maximum were both ' + count + '.'],
        ['Check the target',count + ' × ' + unit + ' tBNB matches the 3 tBNB target. These settings do not show how many people joined or whether the round is open.'],
        ['Compare the local sample','Our ' + sample + ' tBNB example passes the local commitment check but falls below the fixed amount.']
      ],'Amount mismatch','Only the amounts were compared. No deposit was attempted and no rejection was observed on-chain.',sample + ' sample · ' + unit + ' tBNB required'),
      scenario('STRAW5',[
        ['Match the draw','We entered Practice Straw 5, a third-party Long Straw draw on Flap. Its launcher and test USD contract match the creation record.'],
        ['Pay the exact price','The ticket cost ' + tickets + ' test USD plus 0.0004 tBNB. Gas was separate. The remaining allowance was zero.'],
        ['Verify entry ' + entry.ordinal,'Block ' + entry.entryBlock.toLocaleString('en-US') + ' recorded the transfer and the Entered event. The ticket key matched the contract record at index ' + entry.entryIndex + '.']
      ],'Ticket accepted','Our test wallet joined Long Straw’s draw. The draw and any claim were still pending at this snapshot.','Entry ' + entry.ordinal + ' · ' + entry.seats + ' seats'),
      scenario('Earlier activity',[
        ['Match receipt logs',entries.successfulLauncherCalls + ' successful third-party calls each matched a launcher log and a transfer of ' + tickets + ' test tokens.'],
        ['Separate calls from bidders','A wallet can make more than one call. Six winning seats do not tell us how many entries remain.'],
        ['Check market status',markets.dex.map(item=>item.symbol).join(', ') + ' had pools at block ' + markets.block + '. STRAW5 had no pool yet. These checks preceded our ticket.']
      ],'Activity verified','These 12 calls preceded our entry. Select STRAW5 to see ticket 13.',entries.transferCount + ' calls · before entry 13'),
      scenario('Check launch',[
        ['Decode SHLD creation','The Portal event and launch input identified the same factory.'],
        ['Rebuild the input','The locally encoded call data matched the original input. The preview sent no value.'],
        ['Check the factory','Portal still linked SHLD to the disabled factory. Creation time plus the configured 30 days suggests a close on ' + shld.estimatedClose.slice(0,10) + '. Actual access is unknown.']
      ],'Preview only','The factory record does not confirm permission to launch or participate.','Factory disabled'),
      scenario('Change round',[
        ['Size a sample request','One percent of the recorded 3 tBNB target is 0.03 tBNB.'],
        ['Bind the round','The local commitment ties the example to this launcher and creation event.'],
        ['Reuse it elsewhere','A different round or amount failed the local check. A repeat also failed.']
      ],'Reuse blocked','No contribution left a wallet. The check only compared synthetic input with the recorded launch terms.','0.03 tBNB · simulated')]},
    {id:'openbell',label:'OpenBell',heading:'OpenBell guest auction',
      intro:'Follow our guest order through a third-party practice auction. Each link opens a public BSC testnet transaction.',
      question:'What can the six receipts prove?',
      files:[['Guest auction record','openbell-guest']],
      boundary:'31 Dec 2026 · OpenBell ran this auction with its own OpenFour Core. Shielded Invoice did not execute the trade. The STRAW5 draw is separate.',
      cases:[scenario('Guest order',[
        ['Guest buy order ' + checks.orderId, 'OpenBell registered the token. The order book recorded our guest as the buyer.',
          [guestLink('launch','Launch'), guestLink('submitBuy','Submit buy')]],
        ['Batch ' + checks.batch + ' settled and executed', 'The order book and OpenFour both recorded a purchase of the same token.',
          [guestLink('settle','Settle'), guestLink('execute','Execute')]],
        ['Claim for order ' + checks.orderId, 'The claim matched our order. The contract marked the receipt as claimed.',
          [guestLink('prepareClaim','Prepare claim'), guestLink('claim','Claim')]]
      ],'Claim recorded','The public receipts show a batch purchase and our claim. Only the local guest session confirmed a positive fill for our order.',
        'Order ' + checks.orderId + ' · Batch ' + checks.batch)]},
    {id:'testnet',label:'Public anchor',heading:'A receipt on BSC testnet',
      intro:'We deployed ShieldedInvoiceAnchor and recorded two hashes from a synthetic invoice. BscScan shows an exact source match.',
      question:'What does our contract prove?',
      files:[['Anchor record (JSON)','anchor-testnet']],
      contract:{address:proof.contract, url:proof.contractUrl},
      boundary:'The six Four.meme bids are simulated. OpenBell and STRAW5 run on separate third-party applications.',
      cases:[scenario('Receipt timestamp',[
        ['Deploy our contract', 'Block ' + proof.deployment.block.toLocaleString('en-US') + ' · All 433 bytes of deployed code matched our local build.',
          [{label:'Deployment transaction', ...proof.deployment}]],
        ['Record a synthetic receipt', 'Block ' + proof.anchor.block.toLocaleString('en-US') + ' · The ReceiptAnchored event matched the receipt and invoice hashes.',
          [{label:'Anchor transaction', ...proof.anchor}]],
        ['Read the timestamp back', 'Two BSC nodes returned ' + proof.anchoredAt + ' for anchoredAt(receiptHash). The event and block timestamp agreed.']
      ],'Timestamp confirmed','The hashes were public by this time. Anyone can publish a hash. Authorship, payment and auction settlement require separate evidence.',
        proof.time)]}
  ];
}

export const serialize = cases => '// Generated by scripts/build-review.mjs from public evidence.\nconst reviewCases = ' +
  JSON.stringify(cases, null, 2) + ';\n';

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  writeFileSync(new URL('../review/cases.js', import.meta.url), serialize(buildCases()));
