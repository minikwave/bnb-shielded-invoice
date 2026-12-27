# Flap +α — Pool Launch (testnet preview stub) & Private Participation Guard

> Track: **Flap — Privacy-Powered Token Launches ($5,000)**
> Requirement: "Integrate Flap Pool Launch with privacy technology and demonstrate a working prototype."
>
> **Status: STUB ONLY — testnet preview. No transaction, no deployment. Mainnet beta requires Flap to audit & enable the factory.**

## Verified facts (docs.flap.sh, fetched 2026-12-26)

| Item | Value |
|---|---|
| Pool Launch Portal | `0x000042108465206185A077Edc3F3fd2b49060000` — **same on BNB Chain (56) and BNB Chain Testnet (97)** |
| Portal bytecode on BSC testnet | [Three RPCs agreed on 2,787 bytes](../adapters/flap.testnet.json) on 27 December |
| `AllocationStrategy` | `0x000051353ef814E4779B692cb2Bb3A6Cb3710000` |
| `TokenDockRouter` | `0x000048E888aBf09f690a952E1b386b2D031a0000` |
| Token Docks | `OpenTokenDock` `0x0000E34C74b9eC7b52F35528249Aa9C4AdE00000`, `VerifiedTokenDock` `0x00004B06D90Df7a39491264744BF187D90Df0000` |
| TaxTokenHelper | mainnet `0x53841c73217735F37BC1775538b03b23feFD8346` / testnet `0xD64441e5FcD02D342B8cf6eBA10Ef6E40d0dA90f` |
| Launcher creation | ONLY via `Portal.newLauncher(address launcherFactory, bytes data) external payable returns (address launcher)` |
| Event | `FlapNewLauncherCreated(address launcher, address launcherFactory, address creator, string description)` |
| Testnet preview UI | `/create/launcher?chain=bnb-testnet&factory=<YOUR_FACTORY>` (works before Flap enables the factory) |
| Mainnet beta | Flap must audit and enable `LauncherFactory` / `VaultFactory` on the Portal → currently **not available** to us |
| Launcher rules | locks salt from the Launcher (recommended); sends exact launch value; launches once (`LauncherAlreadyLaunched`); sets `(extensionID, extensionData) = LaunchExtensionHelper.encodeCreator(creator)`; `onlyGuardian` recovery paths; `description()` must disclose fees and every revenue party |

## Stub surface (`src/flap-stub.mjs`)

- `buildFlapTestnetPreviewUrl(factory)` → preview URL (address-validated).
- `buildNewLauncherCalldata({factory, data})` → ABI calldata for `Portal.newLauncher` (to = Portal, chainId 97, value 0). Decodable back with `FLAP_PORTAL_ABI` (unit-tested).
- `createPrivateParticipationPlan({roundId, participant, contributionWei, salt, factory})` → commitment + nullifier + reveal data + guards (SIMULATED).
- `checkFlapPortalReadOnly({rpcUrl})` → `eth_chainId` + `eth_getCode(Portal)`.

## Private participation guard (what the design hides — and doesn't)

**Idea**: a privacy-minded launch round on Flap Pool Launch where participants
commit to a contribution before the round closes and reveal later, so the link
between a wallet and the participant's intent/identity is not public during the
commit window.

- **Commitment** = `keccak256(abi.encode(string roundId, address participant, uint256 contributionWei, bytes32 salt))`.
- **Nullifier** = `keccak256("flap-private-participation|" + roundId + "|" + salt)` → one participation per round.
- **What stays private**: who is participating and how much they intend, until reveal; salt stays secret.
- **What stays public**: launcher creation tx, any native BNB value moved on-chain, pool trades after launch, the allocation rule, revealed pledges.
- **What this is NOT**: an on-chain mixer, a shield for value, or a KYC bypass.

### Guard rails (encoded in `plan.guards`)

1. Commit phase publishes ONLY the commitment; keep salt/participant private until reveal.
2. Use a fresh, previously unused wallet per round (no link to main/KYC address).
3. Record the nullifier and reject duplicates per round.
4. Be explicit: native BNB contributions are public on-chain — this hides the identity/intent link, not value.
5. **Never call `Portal.newLauncher` on mainnet** until Flap has audited and enabled the factory. Testnet preview only.
6. Create launchers only through the Portal; `description()` JSON must disclose fees/parties; a launcher launches once; use `LaunchExtensionHelper.encodeCreator`.
7. No transaction is signed or sent by this scaffold.

## Next steps if pursued (after ZEC core)

1. Take `src/flap/` interfaces/bases from `flap-sh/FlapPoolLaunchVaultExample`; write a minimal LauncherFactory + Launcher whose `_newLauncher` decodes a commit-reveal round config (implements `factorySpecVersion() = "lf-v1"`, `launcherDataSchema()`).
2. Deploy on BNB Chain Testnet (faucet, free) and call `Portal.newLauncher` on testnet — record the `FlapNewLauncherCreated` event + testnet tx hash.
3. Open the testnet preview URL with the factory address; capture screenshots.
4. Ask Flap team about mainnet audit/enablement (mainnet beta) — timeline unknown.
