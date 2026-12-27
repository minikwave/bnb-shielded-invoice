# ZEC and Hinkal manual review

[Policy](../review-policy.json) · [Gate code](../src/hinkal-gate.mjs) · [Dry-run record](../report/hinkal-preapproval-plan.json)

| Rail | Review range | Manual approval | Execution |
| --- | --- | --- | --- |
| ZEC | USD 1–5 | false | Only a provider created by the in-memory mock factory can enter the payment wrapper |
| Hinkal | USD 1–5 | false | No funded implementation. The plan reports `canExecute: false` |

The dollar range is a future review limit. It grants no budget. Neither rail needs funds for this recording. The synthetic ZEC amount in the demo has no dollar value. The dry-run policy rejects a changed approval flag.

For a later human decision, record the exact use case, network, token, cap including fees, reviewer, time limit and evidence that may be shared. Review supported networks and privacy disclosures with the provider. Any real-fund work needs separate authorization outside this project. Never store a private key, seed, wallet export or authorization token with a release.
