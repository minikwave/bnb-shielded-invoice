const captions = [[0.0, 4.42, "One extra wei can change who receives a share."], [4.5, 8.02, "Can a bidder change an offer after seeing other bids?"], [8.1, 12.42, "We replayed a Four.meme simulation with six sealed bids."], [12.5, 17.82, "The round offers 2.5 units, shared in proportion to each bid and capped at 0.8 per bidder."], [17.9, 23.12, "Bid 2 is still hidden. Its commitment binds the round, bidder, amount and a secret salt."], [23.2, 26.32, "Reveal the original bid. The commitment matches."], [26.4, 29.42, "All six bids are valid."], [29.5, 34.02, "Look at the last three digits of the amount. They read 008."], [34.1, 38.62, "The simulator assigns this bidder a share of the round."], [38.7, 41.52, "Now add just one wei to the reveal."], [41.6, 44.92, "It ends in 009. The commitment stays the same."], [45.0, 49.72, "The altered bid fails verification. Only five valid bids remain."], [49.8, 54.62, "Bid 2 now receives zero."], [54.7, 58.42, "Reset the round. The amount is hidden again."], [58.5, 65.72, "The asset preview uses simulated Four.meme data. We never launched or bought a token."], [65.8, 71.02, "Three BSC testnet nodes agreed that the existing Flap proxy contains 2,787 bytes of code."], [71.1, 74.62, "What would a public invoice record reveal?"], [74.7, 78.82, "A simulated ZEC invoice gives us a receipt hash."], [78.9, 83.72, "The second hash commits to the invoice terms."], [83.8, 89.62, "An anchor would expose both hashes, the sender’s address and the block timestamp."], [89.7, 94.62, "The amount, recipient and memo stay outside the anchor."], [94.7, 100.02000000000001, "A timestamp can show that a record existed. Payment still needs separate evidence."], [100.1, 106.72, "We ran the contract in temporary BSC testnet state. The anchor is still pending."], [106.8, 110.92, "No transaction was broadcast. ZEC and Hinkal stayed locked."], [111.0, 115.32, "Both examples run without a funded wallet."], [115.4, 119.92, "Replay the one-wei change and inspect the receipt."]];
'use strict';
const video = document.querySelector('video');
const launch = document.querySelector('.launch');
const chapters = [...document.querySelectorAll('[data-start]')];
const nav = document.querySelector('.outline');
const reading = document.querySelector('.reading');
function update() {
  const line = captions.find(([a,b]) => video.currentTime >= a && video.currentTime < b);
  reading.hidden = video.currentTime === 0 || video.ended;
  if (line && reading.textContent !== line[2]) reading.textContent = line[2];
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
update();
nav.hidden = false;
launch.hidden = !!video.error || !video.paused;
