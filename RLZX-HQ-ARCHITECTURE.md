# RLZX HQ architecture and repair boundaries

2026-11-28 implementation note: `packages/rlzx-harness/src/relations.ts` adds bounded, explicit-file TS/JS import-definition/reference lookup through the existing plugin tool; it does not add a repository-wide index or replace OpenCode's execution loop. The current cross-domain roadmap and multi-agent benchmark gate are tracked in [full-spectrum plan](docs/FULL_SPECTRUM_PLAN.md); older V1-only language below is historical.

Status: **Current map completed; proposed team/intelligence architecture not implemented**. Upstream: `f25b09005e1b1559146e1bd164284c6ec8599959`. The [source architecture](docs/ARCHITECTURE.md), [feature inventory](docs/FEATURE_INVENTORY.md), and [extension plan](docs/ENGINE_UPGRADE_PLAN.md) have the detailed module paths.

## Current execution

Web and Electron share `packages/app` and `packages/session-ui`; both call the generated `packages/client` against `packages/server`. The server composes `packages/core` and `packages/protocol`. Core admits session work through its inbox/execution/coordinator, runs provider and permission-filtered tools, persists SQLite projections and emits events. The RLZX plugin adds bounded repository inspection, context hints and shell-based verification evidence; its source is under `packages/rlzx-harness/src`. `packages/plugin/src/gui/icon-name.ts` is generated from `packages/ui/src/icons/catalog.ts` and checked by `packages/gui-plugins/src/icon-name.typecheck.ts`.

## Proposed evolution, in dependency order

1. **Team boundary (P0).** Keep the present local Owner mode. Add an explicit Team Server mode using Keycloak OIDC validation and server-enforced Admin/Member/project membership. Resolve the actor and project at the HTTP boundary, then authorize every session, credential, index, memory and evidence query. Run tools in project-scoped isolated workers without a host Docker socket. Shared project files may be read concurrently; agent writes are serialized per project and require a fresh base version. Existing owner-password and pairing behavior must continue to work in Owner mode. Never expose the current owner-mode server as a team service.
2. **Task lifecycle (P1).** Add a typed, durable task contract around `packages/core/src/session/execution.ts` and `session/run-coordinator.ts`, reusing `session/runner/`. Record events and checkpoints transactionally. Terminal status `VERIFIED` requires fresh source plus evidence for all required checks; cancellation and retries are bounded and do not grant permissions.
3. **Code and context intelligence (P1).** Use TypeScript language services for TS/JS symbol relationships after compatibility profiling; retain existing LSP and repository facilities where available. Index by project and content hash; revalidate on edits. Keep user requirements and provenance through existing compaction rather than replacing it. Unsupported languages must report limited coverage.
4. **Reliability (P2).** Reuse native retry, snapshot, permissions, provider, telemetry and SQLite facilities. Add resource budgets, queue backpressure, explicit provider fallback consent and safe recovery that never rolls back unrelated user edits.
5. **Future agents (P4).** Define interfaces only after the single-agent lifecycle is stable; no orchestration or autonomous permissions are part of V1.

## Files and acceptance

Expected integration areas are `packages/server/src/auth.ts`, `middleware/authorization.ts`, `routes.ts`; `packages/core/src/workspace/`, `session/`, `snapshot.ts`, `provider.ts`; `packages/rlzx-harness/src/`; schema/protocol contracts and generated client only if public API changes. Exact new module names are deferred until the P0 identity and storage contract is implemented. Acceptance is a two-user/two-project isolation matrix, source conflict tests, all affected package checks, and same-model benchmark evidence. No database migration or team capability was added in this repair increment.
