# RLZX HQ repair and validation report — 2026-11-27

## Latest verified increment — 2026-11-28

**FS-002 — MCP descendants after wrapper exit.** File: `packages/core/src/mcp/stdio.ts` and regression in `packages/core/test/mcp.test.ts`. Root cause: the first process-group termination returned when its wrapper exited while a descendant still held stdout/stderr. Impact: an orphaned MCP process could retain resources. Fix: if the process handle still reports running after SIGTERM, send SIGKILL to the group. The Linux test recognizes a zombie as terminated because this container's PID 1 does not reap orphans. Evidence: focused MCP file 114 passed; full Core 8,047 passed, 28 skipped, 0 failed. Regression risk: process-group behavior on macOS/Windows is not verified here; the Windows-specific MCP descendant test is already skipped upstream.

**FS-003 — Linux service stop/restart sees zombie as live.** File: `packages/client/src/effect/service.ts`; Linux lifecycle tests under `packages/cli/test/{standalone,service-lifecycle}.test.ts`. Root cause: `kill(pid, 0)` succeeds for a terminated but unreaped zombie. Impact: service replacement can time out or report that a dead server is still running in containers. Fix: inspect `/proc/PID/stat` on Linux and accept state `Z` as stopped; any missing/unreadable procfs data keeps the existing live-PID check. Evidence: five CLI lifecycle failures before the fix, then eight focused tests and the full CLI suite (432 passed, 9 skipped, 0 failed). Regression risk: procfs format/availability and non-Linux behavior need target-platform validation.

The Linux kernel documents `Z` as zombie in the process status fields: https://www.kernel.org/doc/html/latest/filesystems/proc.html .

**FS-004 — bounded code relationship lookup.** File: `packages/rlzx-harness/src/{relations,index}.ts` (`index.ts` is the plugin entry), with unit and native plugin tests. Existing syntax-only lookup could not connect an import to a definition. Added explicit-file TypeChecker lookup with in-memory host and source fingerprint. Evidence: harness 32 passed, native integration 3 passed, root check 37/37; performance samples in `BENCHMARK_RESULTS.md`. This is partial code intelligence, not a project-wide graph. Regression risk: TypeScript module semantics outside explicit relative imports remain unsupported and reported as such.

The Program/TypeChecker API contract was checked against TypeScript's official compiler API guide: https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API#type-checker-apis .

Overall release status remains **Partial**. Full Linux Core/CLI/Server suites passed; Windows, installer, team isolation, browser acceptance and comparable model benchmarks remain open. Earlier report sections are historical snapshots.

Status: **Partial**. Upstream commit `f25b09005e1b1559146e1bd164284c6ec8599959`; Bun 1.4.4. Work ran in an isolated source copy under `/dev/shm/rlzx-p0-install` because the durable filesystem had ~5.7 MB free. The copy included the current dirty source and excluded existing `node_modules`, `.git`, `dist` and `out`. It does not replace a durable release runner.

## P0-001 — filtered dependencies in the working checkout

- **Files:** `package.json`, `bun.lock`, `packages/nav-menus/package.json`, `packages/data/core/package.json`, `services/legacy/package.json`.
- **Root cause/evidence:** Required packages were absent from this checkout's filtered install, although declared in manifests and the lock. Isolated `bun install --frozen-lockfile` exited 0, installed 1,586 packages, ran the root `postinstall` and produced no `bun.lock` diff. The required package links then existed in their workspace locations.
- **Why it matters / impact if ignored:** Root checks can fail for environmental reasons and conceal real source errors.
- **Implemented fix:** No manifest/version change. Established a full frozen install in a separate copy; preserve the existing checkout and user changes. A durable full reinstall is still required for release.
- **Test evidence:** Initial isolated root check reached 33 tasks with 27 successful, then failed solely at P0-002; [raw log](/workspace/rlzx-evidence/p0-isolated-root-check.log). After P0-002, [root check](/workspace/rlzx-evidence/p0-isolated-root-check-after-icon-sync.log) exited 0, 37/37 tasks, no cache hits. [Final root check after the CLI build fix](/workspace/rlzx-evidence/p0-final-root-check.json) also exited 0, 37/37 tasks (36 cache hits).
- **Regression risk:** Low for source (none changed for this item); high for release if the production runner repeats the filtered install. **Final status: environment workaround verified; durable installation pending.**

## P0-002 — generated GUI icon type drift

- **Files:** `packages/ui/src/icons/catalog.ts` (source), `packages/plugin/src/gui/icon-name.ts` (generated), `packages/gui-plugins/src/icon-name.typecheck.ts:9` (contract).
- **Root cause/evidence:** The catalog contained `book-open` but the generated SDK union did not. Full-install `bun run check` failed TS2322 on the existing type equality contract.
- **Why it matters / impact if ignored:** CI and a GUI plugin's typed icon contract fail after RLZX icon additions.
- **Implemented fix:** Ran `bun run generate` from `packages/plugin`, adding exactly `| "book-open"` to the generated union. No type checks were disabled.
- **Test evidence:** [Before log](/workspace/rlzx-evidence/p0-isolated-root-check.log) shows the exact compiler error. [After log](/workspace/rlzx-evidence/p0-isolated-root-check-after-icon-sync.log) shows canonical lint and all 37 workspace typecheck tasks passing in 79.24 seconds. The existing type equality assertion is the direct regression test.
- **Regression risk:** Low; the generator is deterministic and the change expands the union to match actual UI artwork. **Final status: fixed and Linux root check verified.**

## P0-003 — team access boundary

- **Files:** `packages/server/src/auth.ts:19`, `middleware/authorization.ts:78`, `packages/core/src/workspace/sql.ts`, `packages/cli/src/server-process.ts:72`.
- **Root cause/evidence:** Current authentication identifies one server owner, with no member/project claims; team isolation was never implemented. Normal CLI startup does create a nonempty password. This is an unmet team-mode requirement, not proof of a current authentication bypass.
- **Why it matters / impact if ignored:** Shared API credentials cannot enforce private sessions or project membership for multiple users.
- **Implemented fix/test evidence:** No team mode has been deployed or claimed. Keycloak OIDC, actor-scoped storage and isolated execution remain a blocking P0 implementation. Two-user/two-project denial and write-conflict tests must pass before team deployment.
- **Regression risk:** High for a premature auth rewrite: native pairing, PTY, MCP, machine links and Owner mode must retain their contracts. **Final status: open, blocks team production.**

## P0-005 — missing CLI build cache directory

- **File:** `packages/cli/script/build.ts:75`.
- **Root cause/evidence:** The build wrote `.cache/bun-app-archive.bin` before ensuring `.cache` existed. The isolated copy also inherited a broken symlink from the working tree; after removing that symlink only in the copy, an ordinary missing directory remained. The initial clean-cache build failed ENOENT; the production fix now creates the parent directory.
- **Why it matters / impact if ignored:** CLI/desktop source builds can fail on a fresh checkout with no ignored cache directory.
- **Implemented fix:** `await mkdir(path.dirname(appArchive), { recursive: true })` before the write. No dependency, runtime permission or Web UI behavior changed.
- **Test evidence:** [Initial failure](/workspace/rlzx-evidence/p0-isolated-cli-build-with-identity.log); [clean-cache build with fix](/workspace/rlzx-evidence/p0-isolated-cli-build-clean-cache.json) exited 0 without embedded Web UI. [Exact `linux-x64-baseline` build with embedded Web UI](/workspace/rlzx-evidence/p0-isolated-cli-baseline-exact.json) exited 0. The broad `--single --baseline` selection also attempted musl and failed on an intentionally skipped optional native package; it was not used as acceptance for the exact Desktop target.
- **Regression risk:** Low; one directory creation in a build script. **Final status: source fix and embedded-Web Linux CLI verified; Windows packaging pending.**

## Validation and delivery status

| Gate | Status | Evidence / limitation |
| --- | --- | --- |
| Frozen clean dependency resolution on isolated Linux copy | Completed | `bun install --frozen-lockfile` exited 0; 1,586 packages. Bun reported blocked third-party lifecycle scripts, so native packaging needs separate checks. |
| Canonical root lint + Bun typecheck | Completed | [Final 37/37 tasks, exit 0](/workspace/rlzx-evidence/p0-final-root-check.json); the earlier all-cache-miss run passed too. |
| Official TypeScript compiler | Completed sequentially | Default 3-way run exited 137 after cgroup OOM; [sequential run](/workspace/rlzx-evidence/p0-isolated-official-tsc-sequential.json) exited 0, 35/35 tasks. `packages/app` also passed alone. This does not claim the default 3-way command is resource-safe on this runner. |
| Web build | Completed on isolated Linux copy | [Vite build](/workspace/rlzx-evidence/p0-isolated-web-build.json) exited 0. |
| CLI with embedded Web UI | Completed for Linux x64 baseline | [Exact target build](/workspace/rlzx-evidence/p0-isolated-cli-baseline-exact.json) exited 0; the copy placed in Desktop resources [ran `--version` successfully](/workspace/rlzx-evidence/p0-isolated-embedded-cli-version.json). A synthetic development version was supplied because the isolated source copy has no `.git`. This is not a signed release. |
| Desktop source renderer and bundle syntax | Completed in stages | One-shot build [was OOM-killed](/workspace/rlzx-evidence/p0-isolated-desktop-build-with-local-cli.json) after copying the locally built baseline CLI. After releasing only reproducible scratch build outputs, [electron-vite build](/workspace/rlzx-evidence/p0-isolated-desktop-renderer-retry.json) and [bundle syntax verifier](/workspace/rlzx-evidence/p0-isolated-desktop-bundle-verification.json) exited 0. One-shot script remains unverified on this runner. |
| Full package tests and Windows installer | Not verified in this increment | Historical checks in `docs/PROGRESS.md` do not replace a fresh clean release run. |
| Team authentication and isolation | Not started | P0-003. |
| Agent intelligence/recovery and controlled model benchmark | Not started in this increment | Do not infer whole-agent improvement from component timing. |

**Migration/changelog:** These source changes add one generated icon-name union member and create a CLI build directory before writing its archive. They need no database migration, no public HTTP change and no generated HTTP client update. Existing UI/runtime behavior is retained. A durable full install, target-platform build and broader tests remain required before a release.

The 36 raw P0 command logs and exit-code JSON records are also bundled in [portable evidence](docs/evidence/rlzx-p0-2026-11-27.tar.gz), SHA-256 `9e4718dc550e76e44b45b78d7664a02810c9f624d9d812fd4fb7188d42cc2ff0`. The archive contains no model prompts or provider credentials.
