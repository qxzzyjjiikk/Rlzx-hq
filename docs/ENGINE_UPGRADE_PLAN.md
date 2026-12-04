# RLZX HQ engineering upgrade — implementation plan

Status: **Partial — first extension implemented and installed for this checkout**. Base: OpenCode `2.4.1`, SHA `f25b09005e1b1559146e1bd164284c6ec8599959`. No claim of improved model task completion or measured token savings has been established.

The user requires stronger coding, terminal use and analysis with less wasted usage, and must be consulted before a proposed change that could reduce capability. This increment adds evidence and project discovery without changing the selected model, reasoning settings, context/output limits, existing tools, native permissions, compaction or retry policy. Any future reduction of those capabilities, automatic model downgrade, or lossy context filtering requires a concrete explanation and the user's decision before implementation.

## 1. Current architecture

The [source analysis](ARCHITECTURE.md) remains the upstream foundation. Schema/Core/Protocol/Server/Client boundaries are preserved. The public Promise SDK in [plugin](../packages/plugin/src/promise/plugin.ts) supplies canonical tool registration, session hooks, shell events and durable plugin storage. [Tool execution](../packages/core/src/tool.ts) invokes before/after hooks for native tools, including Code Mode execution. [Shell](../packages/core/src/tool/plugin/shell.ts) owns execution, approvals, output capture and background completion.

## 2. Existing capabilities to preserve

The upstream already implements [planning](../packages/core/src/plugin/plan.ts), [goals](../packages/core/src/plugin/goal.ts), [home memory](../packages/core/src/plugin/home-memory.ts), [snapshots](../packages/core/src/snapshot.ts), [reverts](../packages/core/src/session/revert.ts), [compaction](../packages/core/src/session/compaction.ts), [providers](../packages/core/src/provider.ts), [permissions](../packages/core/src/permission.ts), MCP, skills, Git and terminal integration. These remain the execution foundation. A second agent loop, shell runner or checkpoint implementation is unnecessary for this increment.

## 3. Identified limitations

- Source-backed inspection and cross-package declared impact can be exposed together as compact metadata without requiring the model to read source bodies for an initial map.
- A model's statement that tests passed is not independent evidence. Exact commands, exit outcomes and the source state must be associated.
- Compaction or a reconstructed plugin instance must not lose verification records or invent earlier success.
- The proposed savings and coding improvement have no controlled model benchmark yet. The configured free router may select different underlying models and cannot establish a same-model comparison.
- Symbol resolution, dynamic imports, non-Node command discovery and user/team isolation need separate work; manifest dependency names cannot prove them.

## 4. Implemented extension architecture

`@rlzx/harness` is an opt-in server plugin exported through `./server`, loaded by the existing host. It adds one tool, `rlzx`, with `inspect`, `prepare` and `report`. Public SDK APIs connect it to native tools and KV; no runtime Core, Server, Protocol or generated client changes are needed. The source package uses the host Effect runtime as a peer.

`inspect` returns paths, package script names, instruction locations, current changes and conservative reverse dependency impact. `prepare` discovers actual scripts and stores a source fingerprint and command/workdir pairs. Existing shell calls publish evidence through existing hooks. `report` combines stored results with current source freshness and reports missing, running, interrupted, inconsistent or stale checks explicitly. A short static engineering instruction is appended once; repository content and durable records are not injected as system instructions.

## 5. Existing files modified

| File | Purpose |
| --- | --- |
| [bun.lock](../bun.lock) | Register the new workspace without updating existing dependency versions; frozen offline install validated. |
| [.gitignore](../.gitignore) | Exclude the local installation backup. |
| [plugin test fixture](../packages/core/test/plugin/fixture.ts) | Allow extra real service nodes for native shell integration tests; default fixture behavior retained. |
| Documentation listed in [progress](PROGRESS.md) | Preserve implementation status, evidence and remaining work. |

The ignored `opencode.json` in this checkout has an additive local plugin entry. Its original content is backed up with owner-only permissions. Provider/model settings and zero price ceilings are preserved. No existing server was restarted by setup.

## 6. New modules

| Source | Responsibility |
| --- | --- |
| [index.ts](../packages/rlzx-harness/src/index.ts) | Public plugin, canonical read permission, one tool, stable guidance and native hook/event subscriptions. |
| [repository.ts](../packages/rlzx-harness/src/repository.ts) | Workspace boundaries, read-only Git metadata, bounded source state and manifest inspection. |
| [impact.ts](../packages/rlzx-harness/src/impact.ts) | Declared reverse dependency traversal, cycle handling and conservative root build-input changes. |
| [checks.ts](../packages/rlzx-harness/src/checks.ts) | Discover existing package scripts; no command execution. |
| [evidence.ts](../packages/rlzx-harness/src/evidence.ts) | Workspace/session-scoped durable evidence, freshness and failure history. |
| [setup](../packages/cli/script/rlzx-harness-setup.ts) | Idempotent per-workspace installation, backups and settings preservation. |
| [instrumentation](../packages/rlzx-harness/script/measure.ts) | Reproducible local payload measurements, explicitly not a model benchmark. |

## 7. Milestones and current status

| Milestone | Status | Exit criterion |
| --- | --- | --- |
| Preserve and inspect upstream | Completed for this increment | Actual source paths and extension contracts inspected; previous baseline limits retained. |
| Project discovery and declared dependency impact | Completed, bounded scope | Real maps, paging, cycles, malformed manifests and path boundaries verified. |
| Durable verification and recovery signals | Completed, bounded scope | Native shell result observed; source edits invalidate success; failures are not hidden by green reruns. |
| Full context/intelligence upgrade | Partial | Symbol/relationship indexing, incremental invalidation and retrieval acceptance remain. |
| Stronger planning and recovery execution | Partial | Guidance and repeated-error signals implemented; no new automatic repair controller or hard task-budget ledger. |
| Controlled same-model coding benchmark | Blocked | Exact model IDs and provider connections are unselected. Unlimited dollar spend is authorized, but each task still needs finite time/request/tool/retry limits and independent acceptance. |
| Desktop distribution and automatic enablement for all projects | Not Started | Bundle/install the extension with the product, validate Windows paths and new project activation. Current installation is per workspace. |
| Team isolation | Not Started | Authentication/authorization and workspace/process isolation acceptance from the master directive remain mandatory before team deployment. |

## 8. Acceptance criteria

- Canonical registry executes the extension and native shell unchanged; no parallel runner or fake API.
- Repeated setup preserves model/provider limits, existing plugins and original backup.
- Only exact prepared command/workdir pairs can supply evidence. `command || true`, pending jobs, missing exits, tool errors and interrupted processes cannot manufacture a pass.
- A source change invalidates prior results. Same unchanged source with failure and success remains inconsistent, rather than presenting a rerun as a stable pass.
- Records survive service reconstruction and are separated by canonical workspace and session. Incomplete source/history or tracking failure reports unknown.
- No inference or paid request is performed by discovery, evidence, setup or instrumentation.

## 9. Testing strategy

Real temporary Git/non-Git fixtures cover content changes, equal-length edits with restored mtime, untracked and sensitive files, ignored selected folders, manifest parsing, check discovery and evidence states. Native host integration uses the real plugin registry, KV, tool hooks and a real shell process; only unused provider/permission test infrastructure comes from upstream fixtures. An isolated authenticated source-built server checks production module loading. Repeat suites ten times to catch fixture leaks; run targeted official TypeScript, frozen installation, extension bundling, root lint and canonical root check. Archive raw logs, exact commands and failures in [harness evidence](harness-evidence/).

## 10. Risk assessment and next gates

Manifest impact is conservative metadata, not a complete semantic graph; do not skip unrelated required tests based solely on it. Source freshness covers Git-visible source or a bounded non-Git/ignored-scope walk, not dependency binaries, ignored environment files or external services. Incomplete snapshots cannot validate a pass. Check discovery currently covers package.json scripts only; native tools remain available for all languages. Stable guidance and a tool definition add input overhead, which must be included in real cost comparisons. Tracking hooks fail open for native execution but mark evidence unhealthy. Missed background events after restart remain unverified. No rollback or cleanup touches the user's source files.

Next work: exercise real coding tasks under a fixed model, tune retrieval from observed failures, then add symbol indexing and revision-aware project facts with quality-preserving ablations. Retain the independent verifier and account for every auxiliary model call before claiming superiority.
