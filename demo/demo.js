'use strict';

// Node checks the synthetic reveals. The browser recomputes every allocation.
const { round, anchor, asset } = snapshot;
const el = id => document.getElementById(id);
const show = (id, value) => { el(id).textContent = String(value); };
const short = address => address.slice(0, 8) + '…' + address.slice(-6);
const units = wei => wei.padStart(19, '0').replace(/(\d{18})$/, '.$1').replace(/\.?0+$/, '');

function selectView(bids) {
  el('privateButton').setAttribute('aria-pressed', String(bids));
  el('publicButton').setAttribute('aria-pressed', String(!bids));
  el('privateView').hidden = !bids;
  el('publicView').hidden = bids;
  show('title', bids ? 'Four.meme sealed bids' : 'Public receipt anchor');
  show('context', bids ? 'Simulation only · Synthetic bids' : 'BSC testnet · Chain 97 · Recorded evidence');
}

let currentStage = 'sealed';
let lowerCap = false;

function calculateRound(rejected) {
  const total = BigInt(round.total);
  const cap = lowerCap ? BigInt(round.cap) / 2n : BigInt(round.cap);
  const bids = round.amounts.map(BigInt);
  const active = bids.map((amount, i) => rejected && i === 1 ? 0n : amount);
  const { allocations, unallocated } = allocateProRataWithCap(active, total, cap);
  const assigned = allocations.reduce((a, b) => a + b, 0n);
  if (assigned + unallocated !== total || unallocated < 0n ||
      allocations.some((v, i) => v < 0n || v > cap || v > active[i])) {
    throw new Error('Allocation exceeds the bid, wallet cap or available supply');
  }
  allocations.forEach((share, i) => {
    const bad = rejected && i === 1;
    const capped = !bad && share === cap;
    show('bid' + (i + 1), bids[i] + (bad ? 1n : 0n));
    show('result' + (i + 1), bad ? 'Rejected' : capped ? 'Capped' : 'Valid');
    show('share' + (i + 1), share);
    const tr = el('bidRow' + (i + 1));
    tr.classList.toggle('invalid', bad);
    tr.classList.toggle('capped', capped);
  });
  show('cap', units(String(cap)) + ' units' + (lowerCap ? ' · What if' : ''));
  show('limit', (lowerCap ? 'What if' : 'Recorded rules') + ' · Cap ' + units(String(cap)) + ' units');
  show('assigned', assigned);
  show('unallocated', unallocated);
  show('roundSupply', total);
  show('conservation', 'Supply and caps checked');
  show('auditNote', 'The browser recalculates shares from recorded reveal checks. ' +
    (lowerCap ? 'This smaller cap is hypothetical. No bid receives more than it requested.'
      : rejected ? 'Bid 2 receives zero. Bid 4 hits the cap. Unused units stay in the pool.'
      : 'The six valid bids exceed supply, so they split the round in proportion to their bids.'));
  el('baseCase').setAttribute('aria-pressed', String(!rejected));
  el('alteredCase').setAttribute('aria-pressed', String(rejected));
  el('lowerCap').setAttribute('aria-pressed', String(lowerCap));
  show('lowerCap', lowerCap ? 'Restore 0.8 cap' : 'Try 0.4 cap');
  return allocations[1];
}

function render(stage) {
  currentStage = stage;
  const sealed = stage === 'sealed';
  if (sealed) lowerCap = false;
  el('audit').hidden = sealed;
  const rejected = stage === 'tampered' && round.tamperRejected;
  const count = rejected ? round.tamperAccepted : round.accepted;
  show('accepted', sealed ? 'Awaiting reveal' : count + ' of ' + round.count + ' valid');
  show('amount', sealed ? 'Hidden' : rejected ? BigInt(round.wei) + 1n : round.wei);
  show('bidder', sealed ? 'Hidden' : short(round.bidder));
  show('allocation', sealed ? 'Pending' : calculateRound(rejected));
  if (sealed) show('cap', units(round.cap) + ' units');
  show('verdict', sealed ? 'Sealed' : rejected ? 'Rejected' : 'Accepted');
  show('reason', sealed ? 'Only the commitment is shown before reveal.'
    : rejected ? 'One extra wei invalidates this bid.'
    : 'The recorded reveal matches the commitment.');
  el('outcome').classList.toggle('waiting', sealed);
  el('outcome').classList.toggle('bad', rejected);
  el('glyph').setAttribute('d', sealed ? 'M12 6v6l4 2' : rejected ? 'M8 8l8 8m0-8-8 8' : 'M7 12l3 3 7-7');
  el('reveal').disabled = !sealed;
  el('tamper').disabled = sealed || rejected;
  el('reset').disabled = sealed;
}

show('roundId', round.id);
show('count', round.count);
show('supply', units(round.total) + ' units');
show('cap', units(round.cap) + ' units');
show('originalHash', round.commitment);
show('status', anchor.time);
el('status').setAttribute('datetime', anchor.anchoredAtUTC);
show('readback', anchor.anchoredAt);
show('contract', anchor.contract);
el('contractLink').href = anchor.contractUrl;
for (const action of ['deployment', 'anchor']) {
  el(action + 'Tx').href = anchor[action].url;
  show(action + 'Block', 'Block ' + anchor[action].block.toLocaleString('en-US'));
}
show('receiptHash', anchor.receiptHash);
show('criteriaHash', anchor.criteriaHash);
show('preview', short(asset.token) + ' · Manager V' + asset.version + ' · ' +
  asset.quote + ' quote · ' + (asset.migrated ? 'Migrated' : 'Bonding curve'));
el('privateButton').onclick = () => selectView(true);
el('publicButton').onclick = () => selectView(false);
el('reveal').onclick = () => render('valid');
el('tamper').onclick = () => render('tampered');
el('reset').onclick = () => render('sealed');
el('baseCase').onclick = () => render('valid');
el('alteredCase').onclick = () => render('tampered');
el('lowerCap').onclick = () => {
  lowerCap = !lowerCap;
  render(currentStage);
};
render('sealed');
selectView(true);
