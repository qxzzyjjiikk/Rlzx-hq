# Full-spectrum engineering register — 2026-11-28

Status: Partial. This is an execution and coverage register, not a claim that all requested engines are implemented. Foundation: OpenCode 2.4.1 at `f25b09005e1b1559146e1bd164284c6ec8599959`, Bun 1.4.4, TypeScript, Effect, SolidJS, Electron and SQLite. Preserve the existing dirty worktree and upstream MIT notices.

## Architecture and dependency map

```mermaid
flowchart TD
  Desktop[Electron Desktop] --> App[SolidJS app / session-ui]
  Browser[Web / Mobile browser] --> App
  App --> Client[Client / Protocol]
  Client --> Server[Authenticated owner server]
  Server --> Core[Core session execution / durable inbox]
  Core --> Step[One llm.stream per step]
  Step --> Providers[AI provider adapters]
  Step --> Tools[Permission-filtered tools / MCP]
  Core --> State[SQLite history / plugin KV / checkpoints]
  Harness[RLZX plugin] --> Hooks[Public SDK tool hooks / shell events]
  Hooks --> Tools
  Harness --> State
```

Runtime dependencies stay Schema → Core and Protocol → Server. Client depends on Schema/Protocol; SDK composes services. RLZX remains a public SDK plugin, not a competing execution loop. Owner authentication is not team authorization.

## System coverage and work required

Source paths are relative to the repository. Existing capability means source was located; it does not mean full production acceptance or performance was demonstrated in this increment.

| Requested area | Existing source / capability | Next acceptance gate |
| --- | --- | --- |
| Reasoning, decisions, planning, coding | `packages/core/src/plugin/{plan,goal}.ts`, `session/context.ts`, `session/runner/step.ts` | Task criteria, assumptions and plan revisions measured on held-out coding tasks; simple-task fast path retained |
| Context selection and compaction | `packages/core/src/session/{context,compaction}.ts` | Requirement/provenance retention through compaction; retrieval quality and recovery fixtures |
| Code intelligence | `packages/rlzx-harness/src/{repository,impact,symbols,relations}.ts`, native filesystem search | Selected TS/JS syntax index and bounded, explicit-scope cross-file import definition/reference lookup exist. Package aliases, unselected files, type libraries, persistent graph and other language adapters remain open; output identifies its scope |
| Tools and token efficiency | `packages/core/src/tool/{runtime,model-policy}.ts`, `packages/rlzx-harness/src/{index,repository,loop}.ts` | Bounded same-input/same-output streak warning and path-only pagination are implemented and tested without blocking native tools. Further permission-preserving output pagination, end-to-end duplicate-call reduction and cached/uncached/output/subagent usage accounting remain open |
| Usage and model compatibility | `packages/core/src/session/usage.ts`, `provider.ts`, `session/runner/model.ts`, `packages/ai/src/protocols` | Fixed model/provider fixtures and authorized failover; preserve selected reasoning settings |
| Runtime speed and resources | `packages/core/src/session/{execution,run-coordinator}.ts`, `session/runner/step.ts` | Profile startup/TTFT/tool latency; bounded independent parallelism and shared task budgets; no speculative native rewrite |
| Memory and experience retrieval | `packages/core/src/plugin/home-memory.ts`, plugin KV, session history, `packages/rlzx-harness/src/memory.ts` | Bounded current-session notes with on-demand recall and deletion are implemented. Verified provenance, private cross-session/project/team sharing, retention and two-user/two-project access tests remain |
| Debugging and recovery | `packages/rlzx-harness/src/evidence.ts`, `packages/core/src/session/runner/retry.ts`, `session/execution/restart.ts` | Repeated-error fingerprinting, finite budgets, cancellation, crash/resume and safe user-edit preservation |
| Verification | `packages/rlzx-harness/src/{checks,evidence}.ts` | Execution-boundary freshness fixed in this increment; further event ordering, restart and large-history tests remain |
| Research and knowledge | `packages/core/src/plugin/websearch`, `tool/plugin/webfetch.ts` | Version-aware official sources, citations/freshness and untrusted-content isolation |
| Dynamic skills and extensibility | `packages/core/src/skill/{discovery,instructions}.ts`, `tool/plugin/skill.ts` | Extend existing loading with version/dependency/scope/permission validation; never inject all skill bodies |
| Multi-agent | `packages/core/src/session/{subagent-job,subagent-completion}.ts`, `tool/plugin/subagent.ts` | Benchmark against single-agent before enabling new orchestration; shared budgets, isolated ownership, conflict checks |
| Durable state and processes | `packages/core/src/session/{inbox,sql,execution}.ts`, process/shell services | Full crash/cancellation/process cleanup and Windows tests; no exactly-once or clustering claim |
| Security and isolation | `packages/server/src/auth.ts`, `packages/core/src/{permission,file-mutation,credential}.ts` | Team identity/access control and safe shared-file rollback remain production blockers |
| UI responsiveness | `packages/app`, `packages/session-ui`, `packages/ui`, `packages/desktop` | Large-session rendering, mobile/browser interaction, reconnect and memory profiling on real devices |
| Maintainability and packaging | root workspace/lockfile, `packages/cli/script/build.ts`, Desktop build | Frozen installation/check/build evidence; primary Windows packaging and full regression suite remain |

## Phase gates

1. **Full audit/baseline — Partial:** dependency repair and canonical check passed; full Linux Core, CLI, Server, App, Session UI and shared UI suites, focused harness evidence, Web/PWA and Desktop source bundles are recorded. Desktop runtime/installer, remaining packages, runtime stress, real browser/mobile and Windows baseline are outstanding. Source findings are incremental, not a certified exhaustive audit.
2. **Core intelligence — Partial:** selected-file TS/JS syntax facts and explicit-file TypeChecker import/reference lookup are integrated with the existing extension. Project-wide retrieval/indexing/planning improvements must reuse native services; each needs correctness fixtures before integration.
3. **Performance — Partial:** explicit-file relationship cache has hash invalidation, eviction, parallel/cancellation tests and 100-call cold/hit timing. The no-progress diagnostic has 1,000-call overhead samples and bounded structured-output traversal. Syntax-cache page mutation is isolated. Path-only pagination has a 20-call paired current-repository comparison with equal page results. Whole-task token, CPU/RAM, tool latency and UI metrics remain unmeasured; profile before broader scheduling changes.
4. **Reliability/security — Partial:** execution-boundary verification repaired; team authorization, budget control and ownership-aware rollback still block production team use.
5. **Advanced capability — Not started for new engines:** version-aware research, scoped experience retrieval, skill manifests/model routing, then evidence-justified multi-agent work. This directive supersedes the earlier V1 prohibition on multi-agent; its benchmark gate still applies.
6. **Full integration — Not started:** provider, permission, memory, tools, UI and recovery gates must pass together.
7. **Evaluation — Blocked for comparative model trials:** pin authorized provider/model, configuration, task snapshot, permissions, finite budgets and acceptance; multiple repetitions/holdouts/ablations; include auxiliary and subagent usage. No provider credentials or fixed comparative model were selected in this increment.

## Current confirmed issue

`FS-001`, high correctness impact: `packages/rlzx-harness/src/evidence.ts` previously observed source at prepare/report only. A zero exit from different source could be accepted after restoring the original files. Three regression cases failed before the repair. Capture source at command admission and completion, including background exit, require complete matching fingerprints, and refuse legacy v1 evidence as fresh. Terminal event replay cannot promote an unknown outcome. Regression and integration evidence are linked from the root reports.

Execution-boundary snapshots do not detect a file changed and restored entirely between observations. They also do not verify dependency binaries, ignored environment inputs or external services. Stronger hermetic execution requires a separate design; do not claim it here.

## Next concrete work

Finish remaining Phase 1 runtime suites and Windows/browser acceptance on a provisioned runner; use process-state evidence for any lifecycle failure. Evaluate semantic retrieval against current native search on representative fixtures before selecting a repository-wide index implementation. Preserve the full coverage table as the acceptance checklist so later phases cannot silently omit a system.

## Files changed in this increment

- `packages/rlzx-harness/src/evidence.ts`: execution-boundary source validity, terminal replay, v2 evidence migration.
- `packages/rlzx-harness/src/harness.test.ts`: three reproduced false-pass cases plus legacy migration/replay coverage.
- `packages/rlzx-harness/src/symbols.ts`, `src/index.ts`, package manifest and lockfile: lazy, bounded TS/JS syntax inspection through the existing `rlzx` tool.
- `packages/core/test/plugin/rlzx-harness.test.ts`: real plugin registry contract for `rlzx symbols`.
- `packages/rlzx-harness/script/boundary-benchmark.ts`: repeatable offline overhead measurement against archived pre-change implementation.
- `CHANGELOG.md`, `docs/PROGRESS.md`, this register and `docs/FULL_SPECTRUM_MIGRATION.md`: implementation/handoff/migration.
- `BENCHMARK_RESULTS.md`, `PERFORMANCE_REPORT.md`, `TEST_REPORT.md`, `SECURITY_REVIEW.md`, `TECHNICAL_DEBT.md`: measured status and remaining limits.
- `docs/full-spectrum-evidence/`: raw logs/samples and pre-change sources. Existing unrelated source modifications are preserved.
