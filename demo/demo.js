'use strict';

// Replay public outputs only. The Node simulation verifies the bids.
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
  show('title', bids ? 'Sealed-bid replay' : 'Public anchor preview');
  show('context', bids ? 'Four.meme / OpenFour · Simulation only' : 'ZEC invoice · Simulated dry run');
}

function render(stage) {
  const sealed = stage === 'sealed';
  const rejected = stage === 'tampered' && round.tamperRejected;
  const count = rejected ? round.tamperAccepted : round.accepted;
  show('accepted', sealed ? 'Awaiting reveal' : count + ' of ' + round.count + ' valid');
  show('amount', sealed ? 'Hidden' : rejected ? BigInt(round.wei) + 1n : round.wei);
  show('bidder', sealed ? 'Hidden' : short(round.bidder));
  show('allocation', sealed ? 'Pending' : rejected ? 0 : round.allocated);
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
show('status', anchor.status);
show('receiptHash', anchor.receiptHash);
show('criteriaHash', anchor.criteriaHash);
show('preview', short(asset.token) + ' · Manager V' + asset.version + ' · ' +
  asset.quote + ' quote · ' + (asset.migrated ? 'Migrated' : 'Bonding curve'));
el('privateButton').onclick = () => selectView(true);
el('publicButton').onclick = () => selectView(false);
el('reveal').onclick = () => render('valid');
el('tamper').onclick = () => render('tampered');
el('reset').onclick = () => render('sealed');
render('sealed');
selectView(true);
