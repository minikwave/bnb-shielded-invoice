# Verification environment

The [Four.meme update](../evidence/allocation.tap) passed 77 Node checks under Node 24.22.0. Two new browser-logic checks and two synthetic OpenFour binding checks extend the earlier 73-test suite. Chrome also exercised the round, cap and reset controls at 320, 390, 1366 and 1920 pixels. No remote write was involved.

27 December 2026 UTC on Windows x64. Node 24.22.1 for the original and integrated Node suites. Foundry 1.6.0-rc1 and Solidity 0.8.28 for the original contract. Source archive SHA-256 `34b2dc1debff5a410ed8d620ee925c865acaee8293dc16b5f4fef40b0fdec0be`.

The original test suite passed 52 checks and the mock dry run passed eight steps. The integrated package passed 73 Node checks, seven Solidity tests and eight dry-run steps. [Release log](../evidence/release.tap) · [Original test log](../evidence/original-52.txt) · [Foundry log](../evidence/forge.txt)

New work includes the probe, asset adapter, offline replay, dry-only wallet gate, capped allocation rounding fix and regression checks. The archived private disclosure file was excluded. The current dry run keeps its new disclosure envelope in memory only. Historical mainnet reads from the handoff are outside this evidence set. Use [the reproduction commands](../README.md) for the zero-fund run.
