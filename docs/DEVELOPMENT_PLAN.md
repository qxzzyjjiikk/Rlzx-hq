# RLZX HQ development plan

Status: **Historical Phase Zero plan**. The expanded team/multi-agent/all-platform requirements and current implementation are recorded in [AGENTIC_IDE_IMPLEMENTATION.md](AGENTIC_IDE_IMPLEMENTATION.md). Phase Zero did not authorize publishing, production deployment or paid API calls.

## Locked requirements

- Foundation: pinned OpenCode `2.4.1`, SHA `f25b09005e1b1559146e1bd164284c6ec8599959`; retain MIT and copyright notices.
- Windows-first Desktop, Web and a mobile-specific browser layout. Preserve SolidJS, Effect, Bun, typed client contracts and Electron.
- Team Admin/Member roles, project access, private sessions/credentials/preferences and shared project files with simultaneous work.
- Single-agent quality first. Preserve upstream capabilities; defer new RLZX Agent Team orchestration.
- The user authorized unlimited dollar spend for comparative benchmarks, while finite time/request/tool/retry limits remain required. Exact model IDs, provider connections and credentials are still unspecified; do not send project source to a guessed provider.

## Delivery gates

| Milestone | Implementation boundary | Acceptance and evidence |
| --- | --- | --- |
| P0 Source intelligence | These documents and baseline evidence only | Real paths, feature inventory, logged commands, reproducible limitations, unchanged upstream runtime source. |
| P1 Foundation and safety design | Source-controlled build/release configuration and RLZX boundaries | Product build/tests green on provisioned Linux and Windows runners; resolve baseline failures; record team threat model and executable concurrency experiments before team work. |
| P2 Branding | Existing UI tokens/assets, app metadata and desktop identity | RLZX HQ / RLZX TEAM identity; preserved notices; supplied dark palette and independently checked light palette; new app/data IDs avoid clobbering installed OpenCode; no breaking engine behavior. |
| P3 Experience | Existing shell, composer, session UI, settings and workspace panels | Keyboard, resize/persistence, attachments, streaming/stop, permissions, tool expansion, diffs, terminal, settings; tested at 360px/768px/desktop in both themes. |
| P4 Intelligence | RLZX session hooks, references and incremental project-index module | Relevant source evidence with provenance; indexing invalidation; durable visible plan criteria/dependencies; context-budget and compaction-retention tests. No new tool loop. |
| P5 Reliability | Verifier, recovery policy, scoped memory and checkpoint coordination | Actual command output/exit status; bounded retries/cost/time; persisted task state; stale-memory invalidation; selective rollback preserving later user edits. |
| P6 Team | Team control plane and workspace execution boundary | Authentication before backend/tools; object-level authorization including streams and PTYs; private secrets; simultaneous writes either merge safely or surface explicit conflicts; quota/audit integration. |
| P7 Benchmark | Isolated upstream/RLZX trials and offline analysis | Conditions and scoring locked before runs; raw results; no superiority claim without evidence. Execution waits for selected model/provider configuration. |
| P8 Production | VPS packaging, secrets, backup and operational docs | Authenticated TLS access, private engine ports, tested restore, upgrade/rollback, Windows artifact validation, monitoring and known issues. Deployment remains a separate authorized action. |

Team safety is a design dependency of P4/P5 storage and mutations even though the complete team UI arrives in P6. Do not build a global memory database and promise to add user isolation later.

## Existing files to extend

- UI: [app shell](../packages/app/src/shell/), [composer](../packages/app/src/composer/), [session screen](../packages/app/src/session/screen.tsx), [settings](../packages/app/src/settings/), [shared tokens](../packages/ui/src/styles/), [desktop](../packages/desktop/src/).
- Intelligence/reliability: [session context](../packages/core/src/session/context.ts), [compaction](../packages/core/src/session/compaction.ts), [plugin hooks](../packages/plugin/src/effect/session.ts), [plan](../packages/core/src/plugin/plan.ts), [goal](../packages/core/src/plugin/goal.ts), [snapshot](../packages/core/src/snapshot.ts), [file mutation](../packages/core/src/file-mutation.ts).
- Boundaries: [environment driver](../packages/core/src/environment/driver.ts), [workspace driver](../packages/core/src/workspace/driver.ts), [protocol](../packages/protocol/src/), [server handlers](../packages/server/src/handlers/).

These are impact areas, not permission to rewrite them. New RLZX modules cover context selection/indexing, task/verification state, memory freshness/budget policy, team identity/audit and shared-workspace coordination. Package layout is finalized against concrete consumers in P1, rather than creating eight empty engine packages now.

## Interfaces and compatibility policy

- Reuse existing Agent, Session, Job, model/provider, tool and workspace contracts. Extend rather than replace them.
- New endpoints start experimental and carry typed Schema/Protocol definitions. Run the existing client generator when contracts change; never hand-edit generated clients.
- Keep Client free of Core/Server runtime imports. Frontend authorization displays are not authorization enforcement.
- A task exposes current stage, actual acceptance checks, evidence and a terminal reason such as delivered/failed/blocked/cancelled; green UI requires recorded verification, not an optimistic callback.
- Future Agent Registry, Task, Agent Event, Workspace, Permission and Runtime interfaces build on existing contracts; no orchestrator, worker team or fake specialist implementation in V1.
- Define separate RLZX storage/credential namespaces and an opt-in import/migration path before changing application IDs. No automatic destructive migration of installed OpenCode data.

## Testing and regression strategy

Use upstream package tests and required test-writing skills. Add focused tests at real behavior boundaries. Fixtures/simulated transports are valid test infrastructure; they are not evidence of a working production provider or completed harness feature.

- Runtime: admission/idempotency, restart/cancel, tool authorization and compaction with instructions retained.
- Concurrent work: same-file stale edit, disjoint edits, shell/editor races, delete/rename, external modification and rollback after another author's edit.
- Team: denied user/project/session/credential/memory/PTY/stream access, role change, revocation, audit redaction and quotas.
- UI: upstream functional parity, reconnect/resync, long Thai text, mobile overlays, touch, keyboard/focus, errors and permissions in both themes.
- Windows: install/start, native PTY, drive paths/case, rename/delete, CLI bundling and updater behavior. Signing and SmartScreen trust remain separately reported.
- Provider: capability-derived attachments/context windows; configured fallback is explicit, preserves restrictions and records additional cost; never silently switches paid models.

Each milestone updates [PROGRESS](PROGRESS.md), changelog and upstream compatibility notes with actual tests. Blocked checks remain visible. Complete P0 review before P1 source changes; this implementation delivers P0, not all eight future phases.
