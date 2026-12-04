# Verified Harness + Build Center — progress

Latest continuation: [2026-12-03 completion register](HARNESS_COMPLETION_REGISTER.md). It supersedes the current-state summary below while preserving these historical Build Center findings.

Latest continuation: [Harness runtime/context preview](HARNESS_RUNTIME_PROGRESS.md), covering native execution control, repository retrieval, project notes, Skill search, inspector and a tested Linux preview bundle. The Build Center findings below describe the preceding increment and remain its evidence record.

## Current delivery, 2026-12-02

The accepted main plan remains in force. This delivery implements the first Build Center slice; it is **not** a completed Ultimate Harness or team IDE release. No paid model/embedding/evaluation API has been called.

Skills applied: `rlzx-hq-coding`, `harness-engineering`, `effect`, `unit-tests`, and `app-e2e-tests`. They guided reuse of the native shell, explicit runtime approval, revision-linked evidence, state-machine testing, and browser verification against a real backend.

## Implementation

- Schema → Protocol → Core → Server → generated Client → built-in GUI plugin. The existing session runner, providers, Skills and MCP remain in place.
- Experimental flag `build_center` guards the backend; it defaults to off in releases. Enable `experimental.build_center: true` in an OpenCode config document, or use `OPENCODE_FLAGS=build_center`.
- Open **Open Build Center** in the command palette or press Ctrl+Alt+B. On mobile use **More… → Build Center**.
- Discovers `build`, `pack`, and colon-qualified scripts from the opened directory's `package.json`; supports Bun/npm/pnpm/Yarn without installing dependencies automatically.
- Shows main/pre/post scripts for review. Manifest, lockfile and package-manager configuration changes invalidate approval. Native Session shell permissions are enforced. Final shell hooks cannot silently change the approved command, directory or timeout.
- Uses native Shell execution, a ten-minute UI timeout, one build per workspace, disk preflight and cancellation that waits for process exit. API timeouts range from one second to one hour.
- Native output is paged and the browser keeps a bounded tail, continuing to drain output after a fast process exits. Reading each log page does not rescan the repository. History is journaled atomically in the private server data directory, scoped by canonical workspace path.
- Exit codes, source hashes and completeness distinguish passed, failed, cancelled, timeout, interrupted, stale and unverified. A previously passed build becomes stale if a subsequent scan is incomplete, even if its partial hash happens to match. A successful build does not imply tests passed.
- Fresh files in `dist`, `build` and `out` are copied into private per-run storage and checked against SHA-256 before download. Old unchanged output is excluded. Authenticated downloads support single byte ranges.
- The GUI request state machine rejects late results and revokes script approval when the profile revision changes. Build/Cancel/Download use real backend operations.

## Audit and baseline observations

- Before this change the canonical check reported 37 successful cached tasks; the Harness passed 42 tests / 164 assertions. These are scoped checks, not a complete runtime baseline or AI benchmark.
- A fresh uncached canonical check after the first Build implementation passed 37 tasks in 70.39 seconds. Official Core TypeScript compilation also exited successfully.
- Source confirms session compaction, recovery, permissions, model compatibility and Skills already exist. Extend these services instead of replacing them.
- Harness loop detection is advisory, memory is session-scoped and unverified, and relationships cover selected TS/JS files. Repository-wide context and runtime loop control remain open work.
- Existing Monaco/CodeMirror links pointed at vanished RAM-backed dependencies. Declared versions were temporarily restored, with install scripts disabled, for validation. A durable installation needs more disk space.
- Browser verification exercised a real build, 70 KB of output followed by a completion marker, exact artifact contents, restoration after reload and mobile menu selection. Final evidence is retained under [ide-evidence/2026-12-02](ide-evidence/2026-12-02/README.md); earlier temporary evidence lost on environment restart is not used as retained proof.

## Verified results

| Check | Actual result | Retained evidence |
| --- | --- | --- |
| Canonical `bun run check` | 37/37 tasks passed; latest run 30 cached | [Workspace check](ide-evidence/2026-12-02/workspace-check.txt) |
| Build project tests | 2 passed, 8 assertions | [Core tests](ide-evidence/2026-12-02/build-project.txt) |
| Native HTTP/build integration | 2 passed, 25 assertions | [API tests](ide-evidence/2026-12-02/build-api.txt) |
| GUI request ordering and trust | 2 passed, 4 assertions | [GUI tests](ide-evidence/2026-12-02/build-machine.txt) |
| Existing Harness regression | 42 passed, 164 assertions | [Harness tests](ide-evidence/2026-12-02/harness-regression.txt) |
| Experimental API identifiers | 1 passed, 2 assertions | [Protocol test](ide-evidence/2026-12-02/protocol-test.txt) |
| Official TypeScript compiler | Core, Server and GUI passed | [Core](ide-evidence/2026-12-02/core-typecheck.txt), [Server](ide-evidence/2026-12-02/server-typecheck.txt), [GUI](ide-evidence/2026-12-02/gui-typecheck.txt) |
| Production web and PWA build | Passed | [Build log](ide-evidence/2026-12-02/web-build.txt) |
| Real browser, real backend | Build, approval guard, long logs, artifact bytes, reload history, touch layout passed | [Browser log](ide-evidence/2026-12-02/browser-build.txt), [desktop](ide-evidence/2026-12-02/build-desktop.png), [mobile](ide-evidence/2026-12-02/build-mobile.png) |
| Changed Build GUI lint | No diagnostics | [Lint output](ide-evidence/2026-12-02/build-lint.txt) |

Native integration covers rejected approval/stale configuration, success, nonzero exit, concurrency exclusion, cancellation after actual exit, timeout, changed/incomplete source evidence, authenticated binary/range downloads, workspace isolation and denied Session permissions. A second real server instance verifies retained successful history and artifact bytes, interrupted state and no automatic command replay after graceful server shutdown. This is not a hard-crash or host-reboot test.

The whole dirty working tree's separate `lint:changed` run had 142 pre-existing diagnostics across 27 files. It is not claimed green; the canonical check and focused Build GUI lint above are the checks that passed. The final browser helper's wall time and process RSS are test-harness observations, not controlled CPU/RAM or task-performance benchmarks. No live-model success, token savings or comparison against competing harnesses has been measured.

## Files in this increment

- Contracts and flag: `packages/schema/src/build.ts`, `packages/schema/src/config/flag.ts`.
- Runtime: `packages/core/src/build.ts`, `packages/core/src/build/project.ts`.
- HTTP API: `packages/protocol/src/groups/build.ts`, `packages/protocol/src/api.ts`, `packages/protocol/src/client.ts`, `packages/server/src/handlers/build.ts`, `packages/server/src/handlers.ts`.
- Client generation: `packages/client/script/generate.ts`; regenerated Protocol OpenAPI and Client effect/promise surfaces. These shared generated files also include the preceding document API changes.
- Built-in GUI: `packages/gui-plugins/src/build/{index.ts,renderer.tsx,panel.tsx,machine.ts,styles.css,machine.test.ts}`, plugin registration in `packages/gui-plugins/src/renderer.ts`, and its README built-in list.
- Verification: `packages/core/test/build-project.test.ts`, `packages/server/test/build.test.ts`, `script/verify-build-center.ts`.
- Handoff: this document, `docs/PROGRESS.md`, and retained evidence. [Manifest](ide-evidence/2026-12-02/manifest.json) records source/evidence hashes for this working tree; it does not imply a clean release commit.

## Limits and next work

- Requires a workspace hosted on the API server; other Environment placements fail explicitly. This is not multi-user RBAC or a package-script sandbox.
- Opened-package discovery only. Monorepo selection, custom profiles, Build & Check and AI repair remain open.
- End-to-end execution was verified with Bun on Linux. npm/pnpm/Yarn command discovery is implemented, but their full lifecycle behavior and other operating systems are not validated by this evidence.
- Source scans exclude generated directories and are bounded at 10,000 files / 32 MiB. Incomplete scans cannot verify a pass. Arbitrary external writers are not transactionally locked against hashing/execution.
- Artifact capture: 100 files, 10 MiB per file, 32 MiB per run. Large installers, signing, Windows validation and publishing remain open.
- Persistent journals/artifacts rely on server data storage. Graceful server restart has been tested; missing native shell state becomes interrupted and is never replayed automatically. Log retention follows the Shell service. Hard-crash recovery remains untested.
- Retention cleanup, known-secret output redaction, CPU/RAM hard limits, independent review, later Harness phases and controlled model benchmarks remain open. No speed/token/quality superiority is claimed.
- Disk space is critically limited. Builds reject below 32 MiB free in workspace or artifact storage. RAM-backed packages/builds are verification aids, not release storage.

## Resume

1. Preserve existing edits; the workspace was already dirty before this delivery.
2. Read this register, Build sources/tests and retained evidence.
3. Run focused Core/Server/GUI tests, official TypeScript checks and the canonical check after source changes.
4. Finish Build pipelines, recovery coverage and retention, then continue approved Context/Runtime/Memory phases. Paid model trial budget remains zero.
