# Shielded Invoice · Four.meme sealed bids

[Watch the two-minute demo](https://minikwave.github.io/bnb-shielded-invoice/video/) · [Try the simulation](https://minikwave.github.io/bnb-shielded-invoice/) · [English subtitles](../video/captions.en.srt)

Can a bidder change an offer after committing to it? Test one bid, check a sold-out vault, then compare a draw entry with a settled guest order. This silent recording uses English captions. The [browser demo](../demo/index.html) recalculates six sample allocations. The [evidence review](../review/index.html) displays archived BSC testnet records. Playback and review require no wallet.

## Follow along

| Start | Chapter | Action |
| --- | --- | --- |
| 00:00 | Sealed bids | Open the 2.5-unit round. Reveal bid 2 and inspect its allocation. |
| 00:20 | Change one wei | Select Tamper +1 wei. Compare rows 2 and 4 in Audit the allocation. |
| 00:34 | Solidity checks | Open Review evidence. Compare Original bid, Add 1 wei and Repeat reveal in the separate Solidity example. |
| 00:52 | OpenFour Cores | Select OpenFour. Check the MORE vault, choose Compare Cores, then open Recent checks. |
| 01:12 | Flap and STRAW5 | Select Flap. Compare SHLD amounts, then choose STRAW5 to verify entry 13. |
| 01:36 | OpenBell guest | Open the guest auction. Follow the six links from launch and order 0 through batch 1 and the claim. |
| 01:50 | Receipt anchor | [Open our contract](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#testnet) and compare the event time with the stored timestamp. |

## What the recording establishes

The synthetic round assigns bid 2 exactly 216039123392180420 wei with its original reveal. Changing one wei reduces that allocation to zero. Bid 4 then receives the full 0.8-unit cap. A [separate temporary Solidity contract](../evidence/openfour-evm.json) accepted its original 0.4-unit bid once and rejected altered and duplicate reveals in unsigned BSC testnet calls. That simulation deployed no contract.

In [OpenFour → Compare Cores](https://minikwave.github.io/bnb-shielded-invoice/review/#inventory), the [same lookup at block 151661260](../evidence/launch-comparison.json) returned a MORE record only on the Core that emitted the launch event. The third-party vault was still sold out at [block 151662654](../evidence/openfour-window.json).

In [Flap → Compare amounts](https://minikwave.github.io/bnb-shielded-invoice/review/#flap), the 0.03 tBNB sample fell short of the SHLD requirement of 0.5 tBNB for each of six commitments. We did not deposit into SHLD.

## STRAW5 receipt

[Long Straw](https://www.hackquest.io/projects/Long-Straw) runs this separate draw on Flap. On December 31, 2026 our test wallet entered once. The [entry transaction](https://testnet.bscscan.com/tx/0x3b99553a5e355e256ca678bfce58e4158763b510cf2a8276663073548657aa33) transferred 500 test USD and 0.0004 tBNB, plus network gas. The fee for carrying the claim and the gas allowance for the new wallet were each 0.0002 tBNB. All amounts were test assets.

Two nodes confirmed the [saved receipt](../evidence/straw5-entry.json) at block 151,680,463. The launcher recorded index 12, the thirteenth entry. The remaining token allowance was zero. The [receipt review](https://minikwave.github.io/bnb-shielded-invoice/review/#straw5) shows acceptance into the draw. The result, claim and payout were pending at the snapshot.

## OpenBell guest order

[Watch from 01:36](https://minikwave.github.io/bnb-shielded-invoice/video/#openbell) or [open the six transaction links](https://minikwave.github.io/bnb-shielded-invoice/review/index.html#openbell). Our guest placed [order 0](https://testnet.bscscan.com/tx/0xb018daf89e9160861a40cc26b8cff393ce8ae78d009174aeb5a3f89413d4608b) alongside two automated demo orders. OpenBell settled batch 1, executed the purchase and processed the [claim](https://testnet.bscscan.com/tx/0x33bc2e1c26ed5d4de64695c74cab19e492e1aa29f111308fe99d054344ef9e9b). Only the original local receipt showed that the guest received a positive fill. The public events establish the batch purchase and the claim status. [Verification method](OPENBELL.md).

OpenBell and Long Straw operate separate third-party testnet applications. Our software reviews their public records. The six-bid simulation and invoice example do not place these orders.

## English transcript

**00:00 · Sealed bids**

Can a bidder change a sealed offer? Try this Four.meme simulation. Six bidders share 2.5 units. Each can receive up to 0.8. Reveal bid 2. All six sample bids pass. Bid 2 matches its commitment. The browser assigns bid 2 about 0.216 units.

**00:20 · Change one wei**

Now add one wei. The commitment stays the same. The new amount fails the check. Check row 2. Its allocation drops to zero. Bid 4 reaches the cap of 0.8 units.

**00:34 · Solidity checks**

Open Review evidence. A temporary Solidity contract on BSC testnet accepted a 0.4-unit reveal. Add one wei here too. The contract rejected the change. Repeat a valid reveal. The second attempt failed. A bid can count only once.

**00:52 · OpenFour Cores**

Choose OpenFour. The MORE vault had sold out. Compare the two Cores. The official Core had no record of MORE at block 151,661,260. The Core that launched MORE had a match at that same block. Open Recent checks. MORE still had zero units available.

**01:12 · Flap and STRAW5**

Switch to Flap. SHLD required six commitments of 0.5 tBNB each. Our 0.03 tBNB sample fell short. We skipped SHLD. Now select STRAW5. We entered a separate draw run by Long Straw on Flap. Our ticket cost 500 test USD and 0.0004 tBNB, plus gas. Block 151,680,463 confirms entry 13. The draw was pending.

**01:36 · OpenBell guest**

Choose OpenBell. Our guest placed order 0 in a separate testnet auction. OpenBell settled batch 1. OpenFour logged the buy. The public records confirm the claim. Only our receipt shows a fill.

**01:50 · Receipt anchor**

Select our own Public anchor. We deployed ShieldedInvoiceAnchor on BSC testnet and recorded two sample invoice hashes. The timestamp alone cannot prove payment.

On screen from 01:52 · [BscScan · Exact Match](https://testnet.bscscan.com/address/0x201b71b83e49efd540f20ad5eb8ba277b1766afa#code) for the deployed contract source.
