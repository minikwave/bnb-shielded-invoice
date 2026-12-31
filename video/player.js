const captions = [[0, 5.92, "Can a bidder change a sealed offer? Try it in this Four.meme simulation."], [6, 10.92, "Six synthetic bidders share 2.5 units. Each bidder can receive up to 0.8."], [11, 12.92, "Reveal bid 2."], [13, 17.92, "The recorded reveal matches the commitment. All six bids pass."], [18, 22.92, "The browser assigns bid 2 about 0.216 units."], [23, 24.92, "Now add one wei."], [25, 29.92, "The amount now ends in 009. The commitment stays the same, so the reveal fails."], [30, 34.92, "Check row 2. Its entire allocation drops to zero."], [35, 39.92, "Bid 4 reaches the 0.8 cap. Unused units stay in the pool."], [40, 41.92, "Open Review evidence."], [42, 47.92, "A separate Solidity test used a temporary contract on BSC testnet. It accepted a 0.4-unit reveal."], [48, 49.92, "Add one wei here too."], [50, 53.92, "The contract rejected the change."], [54, 55.92, "Repeat a valid reveal."], [56, 59.92, "The second attempt failed. A bid can count only once."], [60, 61.92, "Choose OpenFour."], [62, 65.92, "The MORE vault had sold out. Zero units remained."], [66, 67.92, "Choose Compare Cores."], [68, 72.92, "At block 151,661,260, the official Core had no record of MORE."], [73, 77.92, "The Core that emitted the launch event had a matching record at the same block."], [78, 79.92, "Open Recent checks."], [80, 84.92, "At block 151,662,654, MORE was still sold out."], [85, 86.92, "Switch to Flap."], [87, 92.92, "SHLD required 0.5 tBNB per commitment. The minimum and maximum counts were both six."], [93, 97.92, "The 0.03 tBNB sample passed our local check but fell short of the required amount."], [98, 101.92, "Amount mismatch. We never attempted a deposit."], [102, 103.92, "Select STRAW5."], [104, 108.92, "The recorded closing time was January 3, 2027 at 09:31:33 UTC."], [109, 113.92, "Each ticket required 500 ERC-20 test tokens labelled USD."], [114, 119.92, "Six winners were configured. Access and remaining capacity were unknown. We bought no tickets."]];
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
update();
nav.hidden = false;
launch.hidden = !!video.error || !video.paused;
