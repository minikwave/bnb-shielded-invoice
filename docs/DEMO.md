# Shielded Invoice · Four.meme · two-minute walkthrough

[Watch the recording](https://minikwave.github.io/bnb-shielded-invoice/video/) · [Open the demo](https://minikwave.github.io/bnb-shielded-invoice/) · [English subtitles](../video/captions.en.srt)

A simulated Four.meme launch. The commitment decisions come from an offline run. The browser recomputes the allocation with integer arithmetic. All bidders and asset data are synthetic.

## Recording plan

| Start | Chapter | On screen |
| --- | --- | --- |
| 00:00 | Launch rules | Open the sealed round. Show 2.5 units of supply, the 0.8 cap and bid 2. |
| 00:22 | Reveal bid 2 | Reveal the original bid. Highlight the last three digits and the allocation. |
| 00:37 | Change one wei | Change the reveal by one wei. Show five matches and the zero allocation. |
| 00:53 | Audit the round | Compare all six rows. Follow the change to bid 4 and the unassigned balance. |
| 01:17 | Test a new cap | Lower the cap to 0.4. Check the new balance and restore the original cap. |
| 01:37 | Integration limits | Show what a live integration would require and the separate pending invoice anchor. |

## English transcript

The captions are embedded in the video. Each timestamp below marks the start of a caption, rounded down to the nearest second.

**00:00** What if a bidder changes an offer at reveal?

**00:04** Shielded Invoice simulates a Four.meme launch with six sealed bids.

**00:09** The round offers 2.5 units. Each bidder can receive at most 0.8, in proportion to the bid.

**00:16** Bid 2 is hidden. Its commitment binds the round, bidder, amount and salt.

**00:21** Reveal the bid. The recorded check accepts it. All six bids are valid.

**00:27** The original amount ends in 008.

**00:31** This bidder receives about 0.216 units.

**00:36** Now add a single wei at reveal. The amount ends in 009.

**00:42** The commitment stays the same. Only five bids still match.

**00:46** Bid 2 loses its entire allocation.

**00:51** Where did that share go? Let's audit all six bids.

**00:55** With the original bids, the browser assigns all 2.5 units using the recorded rules.

**01:01** Bid 2 gets zero in the altered case. The browser recalculates each share.

**01:06** Bid 4 reaches the 0.8-unit cap.

**01:10** About 0.132 units stay in the pool. No bidder gets more than requested.

**01:16** What if we cut the cap to 0.4 units?

**01:21** Nearly 0.876 units now remain unassigned.

**01:26** The browser checks each cap and accounts for every wei of the supply.

**01:31** Restore the original cap. The previous split returns.

**01:36** The Four.meme asset data is synthetic. There was no purchase or launch.

**01:42** A live OpenFour integration would bind each bid to a verified launch, token and set of rules.

**01:48** The separate invoice anchor is still pending. No transaction was broadcast.

**01:55** Try the one-wei change and audit the result.
