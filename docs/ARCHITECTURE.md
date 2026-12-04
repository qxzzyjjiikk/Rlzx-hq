# RLZX HQ architecture — Phase Zero

Status: **Completed (source analysis)**. This describes the inspected upstream and the proposed RLZX boundaries; it does not claim the enhancements are implemented.

Upstream: [anomalyco/opencode](https://github.com/anomalyco/opencode), `2.4.1`, commit `f25b09005e1b1559146e1bd164284c6ec8599959` (2026-11-24). See [baseline evidence](UPSTREAM_ANALYSIS.md).

Follow-on implementation: [@rlzx/harness](../packages/rlzx-harness/) is now an opt-in server plugin using the existing public SDK for canonical tools, native shell hooks/events and KV. It adds project metadata and verification evidence without changing runtime Core/Protocol/Server boundaries. [Extension architecture and acceptance](ENGINE_UPGRADE_PLAN.md) and [actual status](HARNESS_ENHANCEMENTS.md) distinguish this implemented increment from the proposed larger engines below.

## Existing package boundaries

The root [manifest](../package.json) defines Bun workspaces, a shared dependency catalog, patches, and Bun `1.4.4`. [AGENTS.md](../AGENTS.md) makes these dependency boundaries explicit:

- Schema is the shared domain vocabulary; Core and Protocol consume Schema.
- Server composes Core and Protocol. Client runtime consumes Schema/Protocol, never Core or Server.
- SDK composes Client, Core and Server. Do not import Core into the browser to bypass this separation.
- [Turbo](../turbo.json) schedules checks and package tests. Exports commonly point at workspace source, so tests do not universally require dependency builds first.

| Package | Responsibility and evidence |
| --- | --- |
| `schema` | Domain types and schemas, including session, permissions, credentials, workspace, model and usage; [manifest](../packages/schema/package.json). |
| `core` | Effect services, database, model/tool execution, session history, filesystem and environment services; [application composition](../packages/core/src/app.ts). |
| `protocol` | Typed HTTP contracts; [API composition](../packages/protocol/src/api.ts), [groups](../packages/protocol/src/groups/). |
| `server` | Protocol handlers, authentication, HTTP/SSE and PTY transport; [routes](../packages/server/src/routes.ts), [handlers](../packages/server/src/handlers.ts). |
| `client`, `sdk` | Generated client and higher-level embedding; [generator](../packages/client/script/generate.ts), [SDK entry](../packages/sdk/src/index.ts). |
| `ai` | Model/provider abstractions and adapters; [sources](../packages/ai/src/), [provider loader](../packages/core/src/provider.ts). |
| `app` | SolidJS browser application; [entry](../packages/app/src/entry.tsx), [providers/router](../packages/app/src/app.tsx). |
| `session-ui`, `ui` | Session presentation, Markdown/tool/diff rendering, reusable controls and styles; [session UI](../packages/session-ui/src/), [UI](../packages/ui/src/). |
| `desktop` | Electron main, preload and renderer, storage, CLI lifecycle and packaging; [main entry](../packages/desktop/src/main/index.ts), [build](../packages/desktop/script/build.ts). |
| `cli`, `tui`, `cli-rs` | CLI/service entry and terminal clients, plus a Rust workspace; [CLI entry](../packages/cli/src/index.ts), [Rust workspace](../packages/cli-rs/Cargo.toml). Rust is not an instruction to replace the existing TypeScript stack. |
| `plugin`, `gui-plugins`, `simulation` | Runtime extension contracts, GUI plugin support and simulation/testing infrastructure; [plugin API](../packages/plugin/src/README.md), [simulation](../packages/simulation/src/). |

## Runtime and data flow

```mermaid
flowchart TD
  Desktop[Electron renderer] --> App[SolidJS app and session UI]
  Web[Web and mobile browser] --> App
  App --> Client[Typed client]
  TUI[CLI and TUI] --> Client
  Client --> Server[Authenticated HTTP API]
  Server --> Protocol[Protocol handlers]
  Protocol --> Core[Effect Core services]
  Core --> Session[Durable inbox and SessionExecution]
  Session --> Runner[Location-scoped SessionRunner]
  Runner --> Model[Provider and model adapters]
  Runner --> Tools[Permission-filtered tools]
  Tools --> Env[Environment filesystem and processes]
  Core --> DB[SQLite and Drizzle projections]
  Core --> Events[Bus and event feed]
  Events --> Client
```

The CLI [service handlers](../packages/cli/src/commands/handlers/) launch or connect to a background service. It is a client/server system, not a browser calling an LLM directly.

### Session execution and persistence

[Session inbox](../packages/core/src/session/inbox.ts), [execution](../packages/core/src/session/execution.ts), [coordinator](../packages/core/src/session/run-coordinator.ts), and [runner](../packages/core/src/session/runner/index.ts) separate durable admission from process-local execution. [Projection](../packages/core/src/session/projector.ts) and [storage schema](../packages/core/src/session/sql.ts) persist session state.

The [step implementation](../packages/core/src/session/runner/step.ts) performs one explicit `llm.stream` call and records events/snapshots. Preserve this ownership model; do not introduce a second in-memory execution loop. Restart recovery is not evidence of clustered execution or exactly-once delivery.

### Context, models and extension hooks

[SessionContext](../packages/core/src/session/context.ts) resolves agent, tools, instructions and model. [Compaction](../packages/core/src/session/compaction.ts) supports automatic/manual/overflow triggers, recent-history retention, measured-plus-estimated token sizing, native provider compaction and background summarization. These are existing features, not new RLZX work.

[Session hooks](../packages/plugin/src/effect/session.ts) include `context`, `compaction`, `model.request`, `retry`, and experimental idle/model/transport hooks. [Provider](../packages/core/src/provider.ts), [model](../packages/core/src/model.ts), [integration](../packages/core/src/integration.ts) and [credentials](../packages/core/src/credential.ts) are distinct concerns. Provider IDs/capabilities must come from their registry/configuration, not a static RLZX model list.

### Files, tools, terminal and permissions

[Tool registry](../packages/core/src/tool.ts) builds policy-filtered snapshots. [Permission](../packages/core/src/permission.ts) resolves approvals and saved rules. [FileWrite](../packages/core/src/file-write.ts) composes path resolution, approval, mutation and formatting. [FileMutation](../packages/core/src/file-mutation.ts) has cooperating, process-local transaction locks; its source explicitly warns that external writes can still race.

[Environment](../packages/core/src/environment/driver.ts) and [workspace drivers](../packages/core/src/workspace/driver.ts) provide reusable placement boundaries. [Shell](../packages/core/src/shell.ts), [PTY](../packages/core/src/pty.ts), [persistent PTY](../packages/core/src/persistent-pty.ts) and [server PTY sockets](../packages/server/src/handlers/pty-socket.ts) are real execution surfaces and must all be included in a team security design.

[Git snapshots](../packages/core/src/snapshot.ts) capture content-addressed trees in a separate Git directory. [Session revert](../packages/core/src/session/revert.ts) restores selected paths. They do not by themselves prove cross-user rollback conflict safety.

### Transport and presentation

[Event subscribe](../packages/protocol/src/groups/event.ts) and its [handler](../packages/server/src/handlers/event.ts) use SSE. The protocol explicitly calls the feed volatile: disconnects can lose events and slow consumers can overflow. [Shared client events](../packages/client/src/shared-events.ts) support reconnect/resync notification. PTY WebSocket transport and provider-specific WebSocket hooks are separate from this SSE feed.

The existing [shell](../packages/app/src/shell/), [composer](../packages/app/src/composer/), [session screen](../packages/app/src/session/screen.tsx), [workspace files](../packages/app/src/workspaces/files/) and [settings](../packages/app/src/settings/) are the starting points for redesign. Keep existing state machines and keyboard/mobile behavior unless a tested change supersedes them.

## Proposed RLZX boundaries — not implemented

| Boundary | Minimum responsibility | Upstream seam |
| --- | --- | --- |
| RLZX UI | Brand tokens, navigation, panels, responsive composition, truthful status | Existing app/UI/session UI; GUI plugins where supported |
| RLZX intelligence | Relevant-file context, provenance/freshness, repository index and visible plans | Session hooks, references, tools, project/environment services |
| RLZX reliability | Verifier results, bounded retries, decision/fact memory, checkpoint conflict checks | Existing runner, retry hooks, snapshots, plugin storage and events |
| Team control plane | Identity, membership, project authorization, quotas, audit and user configuration | Separate service/module boundary; authenticated adapter into existing runtimes |
| Workspace coordination | Concurrent writes, revision checks, conflict reporting and author-aware rollback | File operations **and** shell/environment execution, not only browser controls |

Keep RLZX schemas, policies and UI state in independently testable modules. A package is warranted only when a real cross-consumer boundary exists. New HTTP endpoints start experimental per upstream rules; regenerate clients rather than editing generated code.

### Shared workspace constraints

The chosen requirement is concurrent work on shared files, not a per-user checkout product. A shared source tree means authorized project members can see project files; it does **not** make their sessions, private memory or provider credentials shared.

The implementation must establish a single revision authority, carry base revisions for mediated edits, reject stale writes, report conflicts and make rollback conditional on current content. Arbitrary concurrent Terminal commands can bypass application file locks. The Phase 1 security/concurrency design must therefore select and validate an execution boundary that covers shell writes as well. Without that proof the team feature remains Blocked, rather than silently substituting last-writer-wins or claiming safe live collaboration.

### Security and future agents

[ServerAuth](../packages/server/src/auth.ts) uses a server-level `opencode` username and password-derived session tokens; [credential persistence](../packages/core/src/credential.ts) is a global service. Neither is evidence of per-user RBAC. User authorization must cover session queries, event subscriptions, file paths, PTY tickets, plugin RPC, blobs, credentials and remote placement, not just the page route.

V1 adds no team-of-agents orchestrator. Preserve the upstream subagent capability without expanding it into RLZX TITAN. Reuse current Agent, Session/Job, events, workspace-driver and permission contracts as the future extension vocabulary; no empty runtime implementation is needed to claim future readiness.
