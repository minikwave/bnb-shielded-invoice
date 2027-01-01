# Quiet Seats

**Flap · Privacy-Powered Token Launches**

A creator sees how many people entered a token launch but may never learn why participants struggled to claim. Asking them to reply from an entry wallet turns feedback into a public list of dissatisfied holders.

Quiet Seats turns a Flap Pool Launch snapshot into a poll about the next claim window. The launcher, roster digest and finalized block define the poll. A signed enrollment checks one commitment per account. Semaphore proves that a response came from the enrolled group without including a wallet address. A repeated response carries the same poll-specific tag even if the voter changes their choice.

## One-minute review

- Open **Check launcher**. Inspect the existing STRAW5 launcher, testnet block and cohort of 13.
- Choose **Seal the group**. The rehearsal uses 13 synthetic signers. Actual entrants have not enrolled.
- Choose **Count a ballot**, then **Try voting twice**. The repeated ballot has a valid proof. Its tag prevents a second vote.
- Choose **Change a choice**. Editing an existing response invalidates its proof.
- Open **Creator report** and export the totals. Two of three sample voters want more time. No draw rules change.

The hosted replay checks integrity and tally rules. Run `node verify.mjs` after installation to check the four real Groth16 proofs offline. Our prior Flap integration provided the public testnet reads. This companion adds signed enrollment, an anonymous ballot and duplicate prevention. There is no new launch deployment, actual user vote or token movement.
