# Upstream analysis and build baseline

Status: **Partial baseline**; source analysis is complete. The command/result register below is refreshed from actual evidence before handoff. A passing installed application is not substituted for a source build.

## Source identity

- Repository: https://github.com/anomalyco/opencode
- Package version: `2.4.1`; source branch at checkout: `dev`.
- Baseline SHA: `f25b09005e1b1559146e1bd164284c6ec8599959`.
- Commit subject: `feat(app): move the file tree to the right from its context menu (#66012)`.
- RLZX worktree: `/workspace/rlzx-hq`, branch `rlzx-hq`; original checkout retained at `/workspace/opencode-projects/opencode`.
- License: [MIT](../LICENSE); all original copyright notices and source files are preserved.
- Toolchain: Bun `1.4.4` from the [root manifest](../package.json), Node `24.22.3`, Debian 13 x86_64. [Environment manifest](evidence/environment.json) records the lockfile hash and package scripts.

## Repository intelligence

Read the [architecture map](ARCHITECTURE.md) for package ownership and runtime flow, and the [feature inventory](FEATURE_INVENTORY.md) for per-subsystem strengths, limits, classification, effects, risks and acceptance checks.

Entry points are [CLI](../packages/cli/src/index.ts), [browser](../packages/app/src/entry.tsx), [desktop main](../packages/desktop/src/main/index.ts) and [SDK](../packages/sdk/src/index.ts). The server's [handlers](../packages/server/src/handlers/) expose domain operations through the typed [protocol](../packages/protocol/src/).

The current UI is SolidJS; desktop is Electron. The repo also contains Rust code under `cli-rs`, but that does not change the active Web/Desktop architecture or justify a stack migration. Existing native modules, worker assets and generated contracts must remain part of the build.

Persistence uses the [Core database layer](../packages/core/src/database/) and migrations, with durable session events/projected state. The [session coordinator](../packages/core/src/session/run-coordinator.ts) is process-local. [Credential rows](../packages/core/src/credential/sql.ts) and [server authentication](../packages/server/src/auth.ts) do not establish per-user team isolation.

The requested Context, Planning, Recovery, Memory and Checkpoint work overlaps upstream code. Existing compaction, plan/goals, retries, home memory and Git snapshots must be evaluated and reused; they are not counted as new RLZX features. Search/reference/checkout infrastructure is not automatically a semantic project index.

## Baseline procedure

All commands run against the pinned source without runtime changes. The [evidence runner](evidence/run.py) records start/end time, command, cwd, exit code and timeout; credentials matching common provider-secret variable names are removed from its child environment and `RECORD=false` prevents intentional recording runs. It does not claim to be a general-purpose secret sandbox.

1. Capture source identity, initial Git state, environment and lockfile hash.
2. Attempt `bun install --frozen-lockfile` for the whole monorepo.
3. On ENOSPC, retain the failure; remove only disposable dependency artifacts/new cache entries from that attempt. Do not remove installed applications or user files.
4. Install a filtered product graph, then include root build tools, stories test tools and the files service's shared tsconfig dependencies as required by observed failures. Exact filters are in each install metadata file.
5. Run root `bun run check`; its result remains distinct from focused checks. Run official `typecheck:tsc` package scripts, which upstream identifies as the source of truth if Bun's checker disagrees.
6. Run package tests through Turbo at concurrency 2. Do not call the deliberately guarded root `bun test` script. No paid-model benchmark is run.
7. Build Web and native Linux CLI, then Desktop with the CLI built from this SHA. Never download a published CLI as the desktop baseline substitute.

Builds use a preview version (`0.0.0-rlzx-baseline-f25b090`) and beta channel where specified in metadata; those are local baseline labels, not a released RLZX version. CLI output and the separately checksum-verified Electron development runtime can live under `/dev/shm` to fit available disk. Those artifacts are volatile; committed logs and hashes remain the handoff evidence.

## Commands and results

<!-- BASELINE_RESULTS_START -->
| Attempt | Result | Duration | Evidence | Interpretation |
| --- | --- | --- | --- | --- |
| `install` | Failed; exit `1` | 17.39s | [metadata](evidence/install.json), [log](evidence/install.log) | Full monorepo install: ENOSPC; 222 packages failed. Not a clean install. |
| `install-filtered` | Passed; exit `0` | 16.36s | [metadata](evidence/install-filtered.json), [log](evidence/install-filtered.log) | Initial product graph installed; root tools not yet linked. |
| `check` | Failed; exit `127` | 0.01s | [metadata](evidence/check.json), [log](evidence/check.log) | First filtered setup lacked oxlint; setup failure. |
| `web-build` | Passed; exit `0` | 17.91s | [metadata](evidence/web-build.json), [log](evidence/web-build.log) | Upstream Web production build succeeded. |
| `install-build-tools` | Passed; exit `0` | 0.94s | [metadata](evidence/install-build-tools.json), [log](evidence/install-build-tools.log) | Root tools added; frozen lock retained. |
| `check-with-tools` | Failed; exit `1` | 20.69s | [metadata](evidence/check-with-tools.json), [log](evidence/check-with-tools.log) | Lint stage completed; excluded files-service types missing. |
| `package-tests` | Timed out; exit `-9` | 910.00s | [metadata](evidence/package-tests.json), [log](evidence/package-tests.log) | 900-second cap reached; Core finished with 3 failures; CLI did not complete. |
| `cli-build` | Failed; exit `1` | 65.57s | [metadata](evidence/cli-build.json), [log](evidence/cli-build.log) | Initial embedded Web stage failed on absent shared tsconfig dependency. |
| `product-typecheck` | Failed; exit `2` | 200.01s | [metadata](evidence/product-typecheck.json), [log](evidence/product-typecheck.log) | 7/9 selected packages passed; app/desktop lacked stories test dependencies. |
| `electron-runtime` | Failed; exit `1` | 6.03s | [metadata](evidence/electron-runtime.json), [log](evidence/electron-runtime.log) | Node fetch failed; subsequent verified download recorded separately. |
| `install-test-tools` | Passed; exit `0` | 2.86s | [metadata](evidence/install-test-tools.json), [log](evidence/install-test-tools.log) | Stories and files-service dependencies added for observed missing types. |
| `cli-build-restored` | Failed; exit `1` | 497.67s | [metadata](evidence/cli-build-restored.json), [log](evidence/cli-build-restored.log) | Broad Linux target selection reached an unavailable musl PTY asset. |
| `ui-typecheck-restored` | Interrupted; exit `137` | 407.51s | [metadata](evidence/ui-typecheck-restored.json), [log](evidence/ui-typecheck-restored.log) | Interrupted for memory pressure; not an upstream source verdict. |
| `desktop-tests-restored` | Passed; exit `0` | 11.39s | [metadata](evidence/desktop-tests-restored.json), [log](evidence/desktop-tests-restored.log) | 590 pass, 5 skip, 0 fail with Electron development runtime restored. |
| `app-typecheck-sequential` | Passed; exit `0` | 22.51s | [metadata](evidence/app-typecheck-sequential.json), [log](evidence/app-typecheck-sequential.log) | Official TypeScript check passed after dependency restoration. |
| `install-native-libc` | Failed; exit `1` | 4.63s | [metadata](evidence/install-native-libc.json), [log](evidence/install-native-libc.log) | Optional native augmentation hit ENOSPC; not a successful install. |
| `desktop-typecheck-sequential` | Passed; exit `0` | 11.62s | [metadata](evidence/desktop-typecheck-sequential.json), [log](evidence/desktop-typecheck-sequential.log) | Official TypeScript check passed sequentially. |
| `core-failure-recheck` | Failed; exit `1` | 7.09s | [metadata](evidence/core-failure-recheck.json), [log](evidence/core-failure-recheck.log) | Two AppProcess failures pass in isolation; MCP descendant case still fails. |
| `cli-build-native` | Passed; exit `0` | 52.98s | [metadata](evidence/cli-build-native.json), [log](evidence/cli-build-native.log) | Complete linux-x64-baseline build with embedded Web assets; no cross-platform claim. |
| `cli-tests-sequential` | Timed out; exit `-15` | 240.03s | [metadata](evidence/cli-tests-sequential.json), [log](evidence/cli-tests-sequential.log) | 240-second cap; two named lifecycle/concurrency failures observed; no suite pass total. |
| `desktop-build` | Failed; exit `1` | 0.52s | [metadata](evidence/desktop-build.json), [log](evidence/desktop-build.log) | Manual toolchain was missing bunx; environment setup failure. |
| `native-cli-version` | Passed; exit `0` | 0.18s | [metadata](evidence/native-cli-version.json), [log](evidence/native-cli-version.log) | Source-built binary reports the recorded preview version. |
| `desktop-build-with-bunx` | Passed; exit `0` | 25.74s | [metadata](evidence/desktop-build-with-bunx.json), [log](evidence/desktop-build-with-bunx.log) | Electron source bundle and bundle verifier passed using the source-built CLI. |
| `source-server-smoke` | Passed; exit `0` | 1.02s | [metadata](evidence/source-server-smoke.json), [log](evidence/source-server-smoke.log) | Real source-built server: authenticated API 200, anonymous API 401, embedded HTML 200, SSE connected event; no model prompt. |
| `check-final` | Failed; exit `1` | 15.01s | [metadata](evidence/check-final.json), [log](evidence/check-final.log) | Lint stage completed; excluded legacy-service types missing. Full check not green. |
<!-- BASELINE_RESULTS_END -->

## Interpretation and limitations

- The initial full install exceeded this executor's available disk. A filtered install is a useful product baseline but cannot establish a full-monorepo clean install/check.
- Initial root-check failure due to absent `oxlint` was a filtered-install setup problem. After installing root tools, lint proceeded, then excluded service type dependencies prevented the full check. The final full-check attempt reached `services/legacy` and failed on missing `@cloudflare/workers-types` / `@tsconfig/node22`. Do not label missing dependencies in excluded packages as source defects.
- Initial UI/desktop TypeScript failures referenced missing stories/Playwright types; those dependencies were restored before the focused recheck. Both runs are retained.
- The Electron package's Node installer failed to fetch. A subsequent direct download was verified against the package's supplied SHA-256 checksums; its provenance is retained. This does not bypass checksum or TLS validation.
- The first broad Linux CLI selection also selected a musl variant and failed on an absent optional PTY binary after emitting native artifacts. A `--libc=*` augmentation hit ENOSPC. The final successful CLI build pins `OPENCODE_TARGET=linux-x64-baseline`; this is a complete build for that target, not proof that the cross-platform build matrix passed. Missing `bunx` in the manually installed toolchain was repaired with the standard `bunx -> bun` launcher before the successful desktop build.
- The successful desktop result is an Electron main/preload/renderer source bundle, including the locally built CLI (matching SHA-256), not a packaged/signed Windows installer or a desktop interaction test.
- Upstream's browser E2E infrastructure uses mocked per-page API handlers; such tests can prove UI behavior, not a working model provider. Any browser smoke against the real server is separately identified.
- No Windows runner is connected. Windows installer, ConPTY, update/signing behavior and Windows source build remain **Blocked**. Linux checks do not stand in for them.
- No provider/model or spend cap is specified. Paid comparative benchmark results remain **Blocked**, not zero and not simulated success.

See [technical debt and risks](TECHNICAL_DEBT.md), [benchmark protocol](BENCHMARK_PLAN.md) and [progress/resume instructions](PROGRESS.md).
