# Shielded Invoice · Four.meme sealed bids

[Watch the two-minute demo](https://minikwave.github.io/bnb-shielded-invoice/video/) · [Try the simulation](https://minikwave.github.io/bnb-shielded-invoice/) · [English subtitles](../video/captions.en.srt)

Can a bidder change an offer after committing to it? This silent recording shows the [local simulation](../demo/index.html) and [evidence review](../review/index.html) with English captions. The browser uses recorded commitment checks and recalculates the six allocations. The amounts and salts are public sample data.

## Follow along

| Start | Chapter | Action |
| --- | --- | --- |
| 00:00 | Sealed bids | Open the 2.5-unit round. Reveal bid 2 and inspect its allocation. |
| 00:23 | Change one wei | Select Tamper +1 wei. Compare rows 2 and 4 in Audit the allocation. |
| 00:40 | Solidity checks | Open Review evidence. Compare Original bid, Add 1 wei and Repeat reveal in the separate Solidity example. |
| 01:00 | OpenFour Cores | Select OpenFour. Check the MORE vault, choose Compare Cores, then open Recent checks. |
| 01:25 | SHLD amount | Select Flap. Compare the SHLD launcher terms with the local sample. Read the Amount mismatch decision. |
| 01:42 | STRAW5 terms | Choose STRAW5. Inspect the recorded closing time, ticket price and limits on what the evidence can establish. |

## What the recording establishes

The synthetic round assigns bid 2 exactly 216039123392180420 wei with its original reveal. Changing one wei reduces that allocation to zero. Bid 4 then receives the full 0.8-unit cap. A [separate temporary Solidity contract](../evidence/openfour-evm.json) accepted its original 0.4-unit bid once and rejected altered and duplicate reveals in unsigned BSC testnet calls. No contract was deployed.

In [OpenFour → Compare Cores](https://minikwave.github.io/bnb-shielded-invoice/review/#inventory), the [same lookup at block 151661260](../evidence/launch-comparison.json) returned a MORE record only on the Core that emitted the launch event. The third-party vault was still sold out at [block 151662654](../evidence/openfour-window.json).

In [Flap → Compare amounts](https://minikwave.github.io/bnb-shielded-invoice/review/#flap), the 0.03 tBNB sample fails the SHLD requirement of 0.5 tBNB per commitment. The minimum and maximum were both six. These are settings. Actual participation remains unknown.

The [December 31 testnet check](../evidence/flap-window.json) found a scheduled closing time of January 3, 2027 at 09:31:33 UTC for STRAW5. Each ticket required 500 ERC-20 test tokens labelled USD. The token symbol does not establish monetary value. The launch specified six winners. Eligibility and remaining capacity were unverified. We placed no order and sent no funds.

## Additional evidence after filming

The [STRAW5 transfer review](../evidence/flap-entries.json) covers BSC testnet blocks 151661360 through 151662592. Twelve successful third-party calls to the launcher each included a transfer of 500 test tokens labelled USD. These records cannot establish how many people entered, whether the launcher accepted their tickets, who won or how much capacity remained.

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

Switch to Flap. SHLD required 0.5 tBNB per commitment. The minimum and maximum counts were both six. The 0.03 tBNB sample passed our local check but fell short of the required amount. Amount mismatch. We never attempted a deposit.

**01:42 · STRAW5 terms**

Select STRAW5. The recorded closing time was January 3, 2027 at 09:31:33 UTC. Each ticket required 500 ERC-20 test tokens labelled USD. Six winners were configured. Access and remaining capacity were unknown. We bought no tickets.
