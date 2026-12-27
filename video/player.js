const captions = [[0.0, 4.42, "What if a bidder changes an offer at reveal?"], [4.5, 9.72, "Shielded Invoice simulates a Four.meme launch with six sealed bids."], [9.8, 16.02, "The round offers 2.5 units. Each bidder can receive at most 0.8, in proportion to the bid."], [16.1, 21.62, "Bid 2 is hidden. Its commitment binds the round, bidder, amount and salt."], [21.7, 26.92, "Reveal the bid. The recorded check accepts it. All six bids are valid."], [27.0, 31.42, "The original amount ends in 008."], [31.5, 36.62, "This bidder receives about 0.216 units."], [36.7, 41.92, "Now add a single wei at reveal. The amount ends in 009."], [42.0, 46.62, "The commitment stays the same. Only five bids still match."], [46.7, 51.42, "Bid 2 loses its entire allocation."], [51.5, 55.02, "Where did that share go? Let's audit all six bids."], [55.1, 60.92, "With the original bids, the browser assigns all 2.5 units using the recorded rules."], [61.0, 65.92, "Bid 2 gets zero in the altered case. The browser recalculates each share."], [66.0, 70.32, "Bid 4 reaches the 0.8-unit cap."], [70.4, 76.42, "About 0.132 units stay in the pool. No bidder gets more than requested."], [76.5, 81.62, "What if we cut the cap to 0.4 units?"], [81.7, 86.12, "Nearly 0.876 units now remain unassigned."], [86.2, 91.12, "The browser checks each cap and accounts for every wei of the supply."], [91.2, 96.62, "Restore the original cap. The previous split returns."], [96.7, 101.92, "The Four.meme asset data is synthetic. There was no purchase or launch."], [102.0, 108.52000000000001, "A live OpenFour integration would bind each bid to a verified launch, token and set of rules."], [108.6, 115.32, "The separate invoice anchor is still pending. No transaction was broadcast."], [115.4, 119.92, "Try the one-wei change and audit the result."]];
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
