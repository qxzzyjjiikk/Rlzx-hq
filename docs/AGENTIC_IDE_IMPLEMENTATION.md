# RLZX HQ Agentic IDE — implementation register

Status: **Partial implementation, 2026-12-01. Not a completed team IDE release.**

## Accepted requirements

Extend the current SolidJS/Electron/Bun/Effect repository. Preserve providers, MCP, tools, skills, sessions, permissions and CLI/TUI. Support 2–10 members, separate task workspaces merged through review, multiple agents, Windows/Linux desktop and a complete touch-friendly browser IDE. Quality precedes token savings; do not silently downgrade the selected model or reasoning settings. This supersedes the historical single-agent-only delivery scope.

## Implemented working slice

- Existing file tabs offer **Edit file** and a context-aware `Ctrl+Alt+E` command. Existing artifact previews and comments remain accessible.
- Monaco loads for desktop; CodeMirror 6 for touch/narrow displays. Both edit real files with highlighting, undo/redo, find/replace, Save and optional one-second Auto Save. Monaco adds folding, minimap and a bundled TS/JS worker. That worker covers the open document; project-wide LSP is still pending.
- Session-scoped drafts are debounced and flushed when leaving the editor. Restoration retains the original revision. Conflicts block saving and offer draft download or confirmed discard/reload. The editor is excluded from composer autofocus.
- A pure state machine protects typing during saves, late responses and failed requests. Green saved state follows actual server acknowledgement.
- Authenticated experimental document APIs read confined UTF-8 files up to 2 MiB. They reject binary/NUL, missing and escaped paths. SHA-256 revisions cover BOM and line endings. Cooperating writes share runtime transaction locks; stale saves return HTTP 409. Same-filesystem staging and rename preserve the original if staging fails and retain file permissions.
- Unsupported remote placements are rejected instead of accessing same-named files on the API host. Existing SSH server connections can use the filesystem on their own server. This does not provide multi-user isolation.
- Editor engines and language workers load on demand instead of service-worker precaching. The TS worker is approximately 6.9 MB. This improves initial download behavior; it is not an AI token reduction.
- A pre-existing root lint failure in the shell activity sheet is repaired through a shared `Dialog.sheetSize="compact"` preset, preserving its phone dimensions.

| HTTP endpoint                        | Generated Promise client                                           |
| ------------------------------------ | ------------------------------------------------------------------ |
| `GET /api/experimental/fs/document`  | `experimental.file.document({location,path})`                      |
| `POST /api/experimental/fs/document` | `experimental.file.saveDocument({location,path,content,revision})` |

Both return location plus `{path,content,revision}`. Regenerate clients with `bun run generate` in `packages/client`. Arbitrary external processes do not share runtime locks: revision rechecks reduce conflicts but do not provide OS-level compare-and-rename against unrestricted shells. Team release still requires isolated execution and controlled merging.

## Verification

| Check | Result |
| --- | --- |
| Canonical root `bun run check` | 37 successful tasks |
| Official TypeScript | Core source/tests, Server, App, GUI plugins and E2E passed |
| Web production build | Passed, including service worker; existing warnings retained in raw log |
| Editor state machine | 5 passed |
| Document HTTP and existing filesystem routes | 6 passed |
| Existing filesystem/mutation contracts | 19 passed |
| Editor and provider/context browser cases | 6 passed |
| Fixture-related scrollbar/activity/compaction regressions | 6 passed |
| Optional editor JS precache exclusion | 11,417,806 raw bytes excluded; not a compressed-transfer or token-saving measurement |

Evidence is under `ide-evidence/2026-12-01/`. Browser tests belong to the existing review keeper and use the real document API/filesystem; session/provider/project inventory uses normal UI fixtures. They cover desktop and touch editing, Save, Auto Save, undo/redo, external edits, draft recovery after a tab change and browser reload, and confirmed discard. No inference calls are required.

HTTP tests cover exact bytes, competing saves, escaped/symlink paths, binary/oversized input and authentication. State tests cover stale responses, typing during saves, retained draft revisions and recoverable failures. Existing filesystem/mutation tests check compatibility. The mobile title helper follows the current accessible header; E2E types now include Vite's CSS/worker declarations. Stale compaction/provider fixtures were aligned with current contracts; their focused browser regressions passed. Screenshots show desktop dark and mobile light modes.

The Cloud disk has approximately 15 MiB free. Build/dependency/browser artifacts use `/dev/shm`; manifests and the lockfile contain normal registry dependencies. After a Cloud runtime restart, restore temporary installed dependencies through Bun. A provisioned machine uses the normal frozen install.

## Remaining gates

| Milestone             | Outstanding work                                                                                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0 platforms          | Windows runner/native PTY/installer validation and persistent build storage.                                                                                            |
| P1 team               | Accounts/RBAC, private credentials/state, object authorization across APIs/streams/PTYS/plugins and isolated containers/checkouts. Existing server auth remains global. |
| P2 IDE                | File mutation/import UI, split editor/layout modes and workspace LSP/diagnostics.                                                                                       |
| P3 AI review          | Draft/selection context, evidence UI, per-hunk decisions, revision-safe merge/rollback and exact-patch verification.                                                    |
| P4 agents             | Durable queue/dependencies, per-agent environments, budget reservations and merge coordination through the existing Session/Job runtime.                                |
| P5 preview/debug      | DAP, preview/console, stable authenticated HTTPS, reconnect and complete mobile workflows.                                                                              |
| P6 efficiency/release | Persistent retrieval index, scoped caches/memory, controlled model benchmarks, load/recovery tests and platform installers.                                             |

No measured token saving, model superiority, full isolation, deployment or full-platform acceptance is claimed.

## Skills applied

`rlzx-hq-coding`: real UI/client/runtime integration. `token-budget`: targeted reads and stored logs. `rlzx-interaction-state-model`: editor transitions. `rlzx-keyboard-interaction-audit`: keyboard and composer focus. `rlzx-command-palette`: command scope. `rlzx-token-architecture`: semantic theme variables. `rlzx-split-view-workspaces`: existing desktop/mobile panes. `rlzx-design-code-parity`: inspection of actual rendered states. Existing unit and E2E skills govern tests.
