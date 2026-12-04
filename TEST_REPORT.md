# Test report — 2026-11-28

Session memory increment: harness **42/42** (164 assertions), native OpenCode plugin integration **3/3** (27 assertions), harness TypeScript compiler exit 0, final root canonical check **37/37** (36 cached), and `git diff --check` exit 0. Tests cover memory scope, a new memory instance on shared storage, bounded concurrent writes, filtered pagination, credential-pattern rejection, individual/full deletion, real `rlzx` tool calls and the absence of note bodies from the normal model context. They do not prove lower compaction frequency or live-model recall accuracy.

Latest reliability increment: harness unit suite **40/40** (141 assertions), including regressions that failed before the bounded structured-output traversal and syntax-cache isolation fixes. Native Core plugin integration passed **3/3** (23 assertions), `bun run typecheck:tsc` passed, and canonical root check passed **37/37** tasks (36 cached). The earlier full package results below predate this increment.

Path pagination increment: harness unit suite **39/39** (136 assertions), including matching page data and an outside-workspace symlink rejection; native Core plugin suite **3/3** (23 assertions), including the `paths` action. Harness TypeScript compiler passed. Canonical root check passed **37/37** tasks (29 cached). These focused checks do not replace the earlier whole-package suite results below.

Repeated-tool increment: harness unit suite **38/38** (130 assertions); native Core plugin suite **3/3** (21 assertions), including model-context warning after three identical tool outcomes and reset after a new user message. Harness TypeScript compiler and final canonical root check **37/37** passed (29 cached). Full package suite counts below are from the preceding increment; they were not rerun for this diagnostic change.

Latest cache increment: `packages/rlzx-harness` unit suite passed **35/35** (115 assertions) covering reuse, source invalidation, mutation isolation, eight-scope eviction, parallel reads and independent cancellation. Native Core plugin integration passed **3/3** (19 assertions) and TypeScript compiler passed. Canonical root check passed **37/37** tasks after the final source and tool-description edits (36 cached). Earlier whole-package suite results below predate this cache change; they are not claimed as fresh whole-suite reruns.

## Latest Linux validation

| Check | Result |
| --- | --- |
| `packages/rlzx-harness`: `TMPDIR=/dev/shm bun test src/harness.test.ts --only-failures` | 32 passed, 0 failed, 93 assertions; includes cross-file resolution, source edits and workspace symlink escape |
| `packages/rlzx-harness`: `bun run typecheck:tsc` | Exit 0 |
| `packages/core`: `TMPDIR=/dev/shm bun run script/test.ts test/plugin/rlzx-harness.test.ts --only-failures` | 3 passed, 0 failed, 17 assertions; real native plugin registry |
| Real-source smoke: `relations` on `packages/core/src/mcp/stdio.ts` plus two explicitly selected local dependencies | 17 import bindings observed; `Environment` and `FileAccess` resolved to their selected source files with 30 and 1 references respectively; the other 15 remained unresolved because those files were outside the selection |
| `packages/core`: `TMPDIR=/dev/shm bun run test --only-failures` | 8,047 passed, 28 skipped, 0 failed across 365 files; first run exposed the MCP descendant defect, second passed after repair |
| `packages/cli`: `TMPDIR=/dev/shm bun run test` | 432 passed, 9 skipped, 0 failed across 62 files; first run had five process-state failures, second passed after repair |
| `packages/server`: `TMPDIR=/dev/shm bun run test` | 165 passed, 1 skipped, 0 failed across 52 files |
| `packages/app`: `TMPDIR=/dev/shm bun run test` | Unit: 2,885 passed, 0 failed across 290 files. Browser-condition: 383 passed, 0 failed across 58 files. This is a Bun browser-condition suite, not real Chrome device acceptance |
| `packages/session-ui`: `TMPDIR=/dev/shm bun run test` | 687 passed, 2 skipped, 0 failed across 71 files |
| `packages/ui`: `TMPDIR=/dev/shm bun run test` | 643 passed, 0 failed across 45 files |
| `packages/app`: `TMPDIR=/dev/shm XDG_CACHE_HOME=/dev/shm/rlzx-build-cache bun run build` | Exit 0; 5,457 modules transformed and PWA `dist/sw.js` generated into the existing RAM-backed dist path |
| `packages/desktop`: `TMPDIR=/dev/shm XDG_CACHE_HOME=/dev/shm/rlzx-build-cache bun node_modules/.bin/electron-vite build` | Exit 0 after recreating the pre-existing `out` symlink target in RAM; `verifyBundles("./out")` passed syntax validation. This is a source bundle, not a packaged installer |
| Root: `bun run check` | 37/37 tasks passed with 0 cached on the penultimate source state; final run after the module-resolution change passed 37/37 (36 cached) |

These are Linux source checks. Desktop tests/installer, Windows, interactive browser/mobile, long-session stress and fixed-model comparison have not passed a current acceptance gate. Electron's development binary is absent from this checkout and the overlay has only about 15 MiB free after these suites; downloading it here would not be a reliable validation run.

Phase 2 increment: `rlzx symbols` unit tests passed 30/30 (82 assertions) for declarations/imports/exports, pagination, cache freshness and path/language boundaries. Native plugin registry integration passed 3/3 (15 assertions), including the new action. TypeScript is declared as a runtime dependency; the generated lockfile diff is limited to the existing RLZX workspace entry. Canonical root check passed 37/37 tasks (29 cached). These focused checks do not validate cross-language semantic resolution.

Status: Partial project validation. Raw evidence: [phase 1 evidence](docs/full-spectrum-evidence/).

| Check | Actual result |
| --- | --- |
| Initial canonical `bun run check` | Failed: missing declared `@happy-dom/global-registrator` in existing installation |
| `bun install --frozen-lockfile --cache-dir /dev/shm/rlzx-bun-cache` | Passed, 261 packages installed; platform-specific skips and three blocked postinstalls retained in log |
| Canonical check after installation | Passed: 37/37 typecheck tasks plus root lint; no cache hits |
| Initial harness unit baseline | 24 passed |
| New execution-boundary regression before fix | 24 passed, 3 failed; all three incorrectly returned passed |
| Harness after repair | 28 passed, 69 assertions; includes legacy migration and replay assertions |
| Real native plugin/shell integration | 3 passed, 13 assertions |
| Official harness compiler | `bun run typecheck:tsc`, exit 0 before final report; final log retained |
| Final root check | Passed: 37/37 tasks, 36 cached; changed harness rechecked |
| Web build with alternate `--outDir` | Failed: existing PWA configuration still reads default dist; renderer emitted successfully but service worker generation failed |
| Web build with repository default output | Passed, exit 0, 5,457 modules transformed; PWA generated `dist/sw.js`; warnings retained |
| Harness repetition | 280 passed, 0 failed, 690 assertions across ten repetitions |

Full monorepo test suites, primary Windows package, stress, UI interaction/performance, cross-user isolation and live-model trials have not been completed in this increment. Existing process lifecycle issues in `docs/TECHNICAL_DEBT.md` require independent reproduction. No test assertions were weakened or disabled.
