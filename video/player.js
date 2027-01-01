const captions = [[0, 4.92, "Can a bidder change a sealed offer? Try this Four.meme simulation."], [5, 8.92, "Six bidders share 2.5 units. Each can receive up to 0.8."], [9, 10.92, "Reveal bid 2."], [11, 15.92, "All six sample bids pass. Bid 2 matches its commitment."], [16, 19.92, "The browser assigns bid 2 about 0.216 units."], [20, 21.92, "Now add one wei."], [22, 25.92, "The commitment stays the same. The new amount fails the check."], [26, 29.92, "Check row 2. Its allocation drops to zero."], [30, 33.92, "Bid 4 reaches the cap of 0.8 units."], [34, 35.92, "Open Review evidence."], [36, 40.92, "A temporary Solidity contract on BSC testnet accepted a 0.4-unit reveal."], [41, 42.92, "Add one wei here too."], [43, 45.92, "The contract rejected the change."], [46, 47.92, "Repeat a valid reveal."], [48, 51.92, "The second attempt failed. A bid can count only once."], [52, 53.92, "Choose OpenFour."], [54, 56.92, "The MORE vault had sold out."], [57, 58.92, "Compare the two Cores."], [59, 62.92, "The official Core had no record of MORE at block 151,661,260."], [63, 66.92, "The Core that launched MORE had a match at that same block."], [67, 68.92, "Open Recent checks."], [69, 71.92, "MORE still had zero units available."], [72, 73.92, "Switch to Flap."], [74, 77.92, "SHLD required six commitments of 0.5 tBNB each."], [78, 80.92, "Our 0.03 tBNB sample fell short. We skipped SHLD."], [81, 82.92, "Now select STRAW5."], [83, 86.92, "We entered a separate draw run by Long Straw on Flap."], [87, 91.92, "Our ticket cost 500 test USD and 0.0004 tBNB, plus gas."], [92, 95.92, "Block 151,680,463 confirms entry 13. The draw was pending."], [96, 97.92, "Choose OpenBell."], [98, 101.92, "Our guest placed order 0 in a separate testnet auction."], [102, 104.92, "OpenBell settled batch 1. OpenFour logged the buy."], [105, 107.92, "The public records confirm the claim."], [108, 109.92, "Only our receipt shows a fill."], [110, 111.92, "Select our own Public anchor."], [112, 116.92, "We deployed ShieldedInvoiceAnchor on BSC testnet and recorded two sample invoice hashes."], [117, 119.92, "The timestamp alone cannot prove payment."]];
'use strict';
const video = document.querySelector('video');
const launch = document.querySelector('.launch');
const chapters = [...document.querySelectorAll('[data-start]')];
const nav = document.querySelector('.outline');
const reading = document.querySelector('.reading');
function update() {
  const line = captions.find(([a,b]) => video.currentTime >= a && video.currentTime < b);
  reading.hidden = video.currentTime === 0 || video.ended;
  const text = line ? line[2] : '';
  if (reading.textContent !== text) reading.textContent = text;
  const playing = chapters.filter(b => Number(b.dataset.start) <= video.currentTime).at(-1);
  for (const b of chapters) {
    if (playing === b) b.setAttribute('aria-current','time');
    else b.removeAttribute('aria-current');
  }
}
function start(time) {
  if (typeof time === 'number') video.currentTime = time;
  video.play().catch(() => { launch.hidden = true; });
}
launch.addEventListener('click', () => {
  start(video.ended ? 0 : undefined);
  video.focus({preventScroll:true});
});
video.addEventListener('play', () => { launch.hidden = true; });
video.addEventListener('ended', () => { launch.hidden = false; });
video.addEventListener('error', () => { launch.hidden = true; });
for (const button of chapters) button.addEventListener('click', () => {
  start(Number(button.dataset.start));
  if (video.getBoundingClientRect().top < 0) video.scrollIntoView({block:'center'});
});
video.addEventListener('timeupdate', update);
video.addEventListener('seeked', update);
// Select a chapter without starting autoplay or making any network request for evidence.
function cueFromLink() {
  const name = location.hash.slice(1);
  const t = name === 'straw5' ? 81 : name === 'openbell' ? 96 : name === 'testnet' ? 110 : undefined;
  if (t === undefined || video.readyState < 1) return;
  video.currentTime = t;
  if (!video.ended) launch.hidden = !video.paused;
  update();
}
video.addEventListener('loadedmetadata', cueFromLink, {once:true});
window.addEventListener('hashchange', cueFromLink);
cueFromLink();
update();
nav.hidden = false;
launch.hidden = !!video.error || !video.paused;
