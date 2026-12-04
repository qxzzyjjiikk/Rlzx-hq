# RLZX HQ source audit — 2026-11-27

2026-11-28 update: the original map below is a historical snapshot. Current `@rlzx/harness` also has `symbols` and bounded `relations` actions. Full Linux Core, CLI and Server suites now pass after FS-002/FS-003 process-lifecycle repair; details and remaining gates are in [the repair report](RLZX-HQ-REPAIR-REPORT.md) and [full-spectrum plan](docs/FULL_SPECTRUM_PLAN.md). This does not make the audit exhaustive or certify team isolation.

Status: **Partial**. This is a source and Linux baseline audit, not a claim that the team product is production ready. The checkout is the `rlzx-hq` branch at upstream OpenCode `f25b09005e1b1559146e1bd164284c6ec8599959` (2.4.1). Existing local changes were retained. See [the detailed upstream map](docs/ARCHITECTURE.md) and [feature inventory](docs/FEATURE_INVENTORY.md).

## Architecture and dependency map

`package.json` and `bun.lock` define Bun 1.4.4 workspaces and a shared dependency catalog. `packages/schema` supplies domain types; `packages/core` owns sessions, tools, providers, SQLite and project services; `packages/protocol` supplies typed HTTP contracts; `packages/server/src/routes.ts` composes Core and Protocol; `packages/client` consumes Protocol; `packages/app` and `packages/desktop` use the client and shared UI. `packages/rlzx-harness/src/index.ts` is an opt-in plugin with inspect/prepare/report and verification evidence; it does not replace the native runner. Runtime files: `packages/core/src/session/execution.ts`, `session/run-coordinator.ts`, `session/runner/`, `session/compaction.ts`, `snapshot.ts`, `provider.ts`. This dependency order is enforced by root `AGENTS.md`.

## Confirmed issues and environment findings

| ID | Severity | Evidence and root cause | Impact and disposition |
| --- | --- | --- | --- |
| P0-001 | High for validation | The current checkout has only a filtered `node_modules`: `packages/nav-menus/node_modules/@happy-dom/global-registrator`, `packages/data/core/node_modules/@types/node`, and service type dependencies are missing. Their versions are already declared in package manifests and `bun.lock`. The earlier root check therefore failed on absent packages. A separate full `bun install --frozen-lockfile` completed (1,586 packages) in `/dev/shm/rlzx-p0-install`; no lockfile delta was found. | Environment installation defect, not a demonstrated dependency-version conflict. Reinstall the full workspace on a durable runner with sufficient disk before release; do not change declared versions to mask this. |
| P0-002 | High for CI | With a full install, `bun run check` failed at `packages/gui-plugins/src/icon-name.typecheck.ts:9` (TS2322). `packages/ui/src/icons/catalog.ts` contains `book-open` but generated `packages/plugin/src/gui/icon-name.ts` omitted it. | GUI SDK icon types drifted from the UI catalog. Fixed by the repository's `packages/plugin` generator; the generated union now includes `book-open`. The existing type assertion is the regression gate. |
| P0-003 | Critical before team deployment | `packages/server/src/auth.ts:19` uses one server username/password; `packages/server/src/middleware/authorization.ts:78` applies one gate for the whole API; `packages/core/src/workspace/sql.ts` has no user/project membership model. `packages/cli/src/server-process.ts:72,96` does generate a nonempty password for normal CLI startup, so this is not evidence that the supported CLI exposes an unauthenticated network server. | Confirmed **team isolation feature gap**, not a proven bypass of the current owner-mode server. Team deployment remains blocked pending OIDC identity, per-project authorization, scoped credentials/sessions, workspace runner isolation and two-user cross-access tests. |
| P0-004 | Medium for release | Linux root filesystem has ~5.7 MB available; the full install used a temporary `/dev/shm` copy. No Windows runner was exercised in this audit. | The scratch install proves dependency resolution and a Linux check; it is not a durable build/release installation or Windows acceptance. |
| P0-005 | Medium for clean CLI builds | `packages/cli/script/build.ts:75` wrote `bun-app-archive.bin` under an ignored `.cache` directory without creating it. The current checkout also had a broken `.cache` symlink to lost temporary storage. The isolated build failed ENOENT. | Added `mkdir` before writing the archive, then removed only the stale symlink in the isolated copy. Linux x64 and exact baseline CLI targets built with embedded Web UI. |

## Risks not yet proven as defects

- Prompt injection, path traversal, SQL injection, unsafe plugin execution, secret leakage, and cross-project access require targeted code review and tests. No exploit result or absence-of-vulnerability claim is made here.
- `packages/server/src/routes.ts:130` supports embedded routes without a server password. Its hosting context and transport boundary must be reviewed before changing native authentication behavior. Normal CLI startup creates a password.
- Bun reports blocked third-party postinstall scripts in the isolated install. The install exit code was zero, but native packaging must be checked on each target platform.
- The default three-way official TypeScript check and one-shot Desktop build were killed by this runner's 8 GiB cgroup. Sequential official checks and a staged Desktop renderer/bundle check passed. These resource limits do not establish a source defect or a packaged Desktop release.
- Existing `docs/PROGRESS.md` contains historical snapshots. Its latest entry and this audit govern current status; old phase tables are archived.

## Acceptance still required

Clean durable Linux/Windows install, official TypeScript compiler, relevant package tests, Web/Desktop build, authentication and isolation tests, and a controlled benchmark remain separate gates. A result is marked completed only when its exact command and exit status are recorded in [repair report](RLZX-HQ-REPAIR-REPORT.md).
