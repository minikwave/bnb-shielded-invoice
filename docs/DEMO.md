# Shielded Invoice · Four.meme sealed bids

[Watch the two-minute demo](https://minikwave.github.io/bnb-shielded-invoice/video/) · [Try the simulation](https://minikwave.github.io/bnb-shielded-invoice/) · [English subtitles](../video/captions.en.srt)

Can a bidder change an offer after committing to it? This silent recording shows the [local simulation](../demo/index.html) and [evidence review](../review/index.html) with English captions. The browser uses recorded commitment checks and recalculates the six allocations. The amounts and salts are public sample data. The final chapter replays a real testnet receipt from a third-party draw. The interactive demo only reads saved results.

## Follow along

| Start | Chapter | Action |
| --- | --- | --- |
| 00:00 | Sealed bids | Open the 2.5-unit round. Reveal bid 2 and inspect its allocation. |
| 00:23 | Change one wei | Select Tamper +1 wei. Compare rows 2 and 4 in Audit the allocation. |
| 00:40 | Solidity checks | Open Review evidence. Compare Original bid, Add 1 wei and Repeat reveal in the separate Solidity example. |
| 01:00 | OpenFour Cores | Select OpenFour. Check the MORE vault, choose Compare Cores, then open Recent checks. |
| 01:25 | SHLD amount | Select Flap. Compare the SHLD launcher terms with the local sample. Read the Amount mismatch decision. |
| 01:38 | STRAW5 receipt | Choose STRAW5. Match our payment to entry 13 and confirm that the remaining allowance is zero. |

## What the recording establishes

The synthetic round assigns bid 2 exactly 216039123392180420 wei with its original reveal. Changing one wei reduces that allocation to zero. Bid 4 then receives the full 0.8-unit cap. A [separate temporary Solidity contract](../evidence/openfour-evm.json) accepted its original 0.4-unit bid once and rejected altered and duplicate reveals in unsigned BSC testnet calls. That simulation deployed no contract.

In [OpenFour → Compare Cores](https://minikwave.github.io/bnb-shielded-invoice/review/#inventory), the [same lookup at block 151661260](../evidence/launch-comparison.json) returned a MORE record only on the Core that emitted the launch event. The third-party vault was still sold out at [block 151662654](../evidence/openfour-window.json).

In [Flap → Compare amounts](https://minikwave.github.io/bnb-shielded-invoice/review/#flap), the 0.03 tBNB sample fell short of the SHLD requirement of 0.5 tBNB for each of six commitments. We did not deposit into SHLD.

## STRAW5 receipt

[Long Straw](https://www.hackquest.io/projects/Long-Straw) runs this separate draw on Flap. On December 31, 2026 our test wallet entered once. The [entry transaction](https://testnet.bscscan.com/tx/0x3b99553a5e355e256ca678bfce58e4158763b510cf2a8276663073548657aa33) transferred 500 test USD and 0.0004 tBNB, plus network gas. The fee for carrying the claim and the gas allowance for the new wallet were each 0.0002 tBNB. All amounts were test assets.

Two nodes confirmed the [saved receipt](../evidence/straw5-entry.json) at block 151,680,463. The launcher recorded index 12, the thirteenth entry. The remaining token allowance was zero. The [receipt review](https://minikwave.github.io/bnb-shielded-invoice/review/#straw5) shows acceptance into the draw. The result, claim and payout were pending at the snapshot. No Four.meme order or invoice settlement occurred in this recording.

## English transcript

**00:00 · Sealed bids**

Can a bidder change a sealed offer? Try it in this Four.meme simulation. Six synthetic bidders share 2.5 units. Each bidder can receive up to 0.8. Reveal bid 2. The recorded reveal matches the commitment. All six bids pass. The browser assigns bid 2 about 0.216 units.

**00:23 · Change one wei**

Now add one wei. The amount now ends in 009. The commitment stays the same, so the reveal fails. Check row 2. Its entire allocation drops to zero. Bid 4 reaches the 0.8 cap. Unused units stay in the pool.

**00:40 · Solidity checks**

Open Review evidence. A separate Solidity test used a temporary contract on BSC testnet. It accepted a 0.4-unit reveal. Add one wei here too. The contract rejected the change. Repeat a valid reveal. The second attempt failed. A bid can count only once.

**01:00 · OpenFour Cores**

Choose OpenFour. The MORE vault had sold out. Zero units remained. Choose Compare Cores. At block 151,661,260, the official Core had no record of MORE. The Core that emitted the launch event had a matching record at the same block. Open Recent checks. At block 151,662,654, MORE was still sold out.

**01:25 · SHLD amount**

Switch to Flap. SHLD required six commitments of 0.5 tBNB each. Our sample was only 0.03 tBNB. We skipped the SHLD deposit.

**01:38 · STRAW5 receipt**

Now select STRAW5. Long Straw runs this separate draw on Flap’s BSC testnet. We paid 500 test USD and 0.0004 tBNB, plus gas. The token allowance fell to zero. Block 151,680,463 confirms entry 13. The draw had six seats. The result and our claim were still pending at capture.
