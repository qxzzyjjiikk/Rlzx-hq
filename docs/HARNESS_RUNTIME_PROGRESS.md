# Harness runtime and context increment — 2026-12-02

Continued in the [2026-12-03 register](HARNESS_COMPLETION_REGISTER.md): task/model profiles, current-turn response budgets, pending experience review, native revision guards and expanded compatibility evidence. The archive/date and source hashes below describe the previous preview.

The approved Verified Harness plan remains the main plan. Build Center evidence is recorded separately. This increment extends the native runner and existing RLZX plugin; it does not introduce a second agent loop or change the selected model/provider. Paid API budget is zero.

## Acceptance criteria fixed before implementation

1. Runtime, not a prompt, stops a repeated, equivalent completed-tool cycle before another provider call. Changed outcomes, changed user input, pending work, and disabled feature flags must not be mistaken for this condition. A native runner test must count actual calls and demonstrate resumption after new input.
2. Repository retrieval returns real, ranked source excerpts with paths, line numbers and content fingerprints under explicit byte/file limits. It must respect Git ignores, path boundaries, denied reads, cancellation and sensitive-file exclusions. Repeated requests must reuse unchanged file analysis; edits, deletions and renames must invalidate relevant entries. Incomplete coverage must be reported, never hidden.
3. Extend existing durable memory with source-linked project notes, preserving current-session APIs and notes. Cross-session retrieval is workspace-scoped, opt-in at tool use, bounded, and explicitly unverified. Changed/missing sources make notes stale. Notes never enter every prompt automatically. Known credential patterns must be rejected.
4. Keep native permissions, cancellation, compaction, retries, providers, Skills and MCP. Run existing Harness tests, focused native integration, official TypeScript checks and the canonical workspace check. No claimed model-quality/token win without a paid-model comparison.
5. On-demand inspector output uses native Session usage/timings and reports counts/error categories without prompt bodies, source bodies, tool arguments, provider headers or raw error messages. Skill search ranks the native discovered catalog under a byte budget, exposes content hashes and body sizes, checks native Skill permission, and never executes a Skill or resource script automatically. It must not replace native discovery or shrink the existing catalog.
6. With runtime control enabled, one native model step executes at most four direct local tools concurrently. Permit acquisition is cancellable and native flag-off fan-out is preserved. The limit is per step, so parent orchestration cannot deadlock child Sessions on a shared pool; it is not an OS CPU/RAM or total background-process quota.

## Baseline

- Existing Harness: 42 tests / 164 assertions pass; retained log in `docs/harness-evidence/2026-12-02/baseline-harness.txt`.
- Native runner/plugin baseline: 267 tests / 1329 assertions passed before production changes; see `baseline-native.txt`.
- Pre-change sources for the touched runner/plugin are retained in that directory.
- Native `agent.steps`, retry policy, automatic context compaction, model output fitting, permission policy, durable messages and restart recovery already exist and will be reused.
- The repeated-tool detector currently only adds advice to the prompt. Repository relationships currently resolve selected TS/JS files; session notes are durable but session-scoped and unverified.

## Implemented and activated

The runtime/context increment is implemented, enabled for this checkout, and packaged as a **Linux x64 development preview**. This is not completion of all P0–P6 requirements or a claim of superiority over another harness. The existing model/provider settings and budgets were preserved by the setup script; an explicit runtime-control opt-out is respected.

- **Native runtime control:** opt-in `experimental.harness_control` (or `OPENCODE_FLAGS=harness_control`). Derives repeated completed-tool cycles from native history, including cycles of one, two or three rounds repeated three times. It stops before another provider request, reports `harness.no-progress`, and accepts new user input. Changed source snapshots, results, exit evidence and pending processes do not prove the same cycle. Comparison is bounded; large/unknown results are not treated as proof. Native agent step limits, retry policy and cancellation remain authoritative.
- **Tool fan-out:** the same flag caps direct local tools at four per model step. A per-step semaphore avoids parent/child Session deadlocks caused by a workspace-wide orchestration pool. Queued calls are cancelled before execution. This does not impose OS CPU/RAM quotas or bound all background processes/nested Code Mode work.
- **Repository retrieval:** `rlzx retrieve` uses current Git-aware paths, ranks multilingual text and source paths, returns real excerpts/line ranges/hashes and deduplicates identical files. Queries have 1024–16384 UTF-8 byte response budgets (6000 by default). At most 1024 eligible files and approximately 16 MiB of source are read per request; the source cache retains at most 8 MiB of text. Static symlink escapes, generated paths and common credentials are excluded. Permissions are rechecked even for cached content. Incomplete coverage is explicit. Reads require server-hosted filesystem paths; remote placement is not validated. No embedding API is called.
- **Incremental freshness:** reuse is based on canonical file identity, size, mtime and ctime; edits with restored mtime, renames and deletions are covered. A content hash accompanies each excerpt. Arbitrary concurrent external writers are not transactionally locked. Source scans are not an immutable repository snapshot.
- **Project memory:** extends the existing KV store instead of creating another database. `scope: project` saves a source-linked note/decision/error across Sessions in the same workspace. Source changes/deletion mark it stale/unavailable. Notes remain unverified; a source hash does not verify a claim. Session notes remain the default. Bodies are loaded only on explicit recall, under a response budget. Project notes survive deletion of their origin Session; use explicit project forget/clear to remove them.
- **Skill search:** `rlzx skill-search` ranks the existing native catalog, returns metadata/body sizes/SKILL.md hashes, deduplicates matching bodies and hints at same-name conflicts. Native Skill permission is checked before exposing returned IDs. Loading still uses the native Skill tool. Resource scripts, licenses and semantic contradictions are not automatically audited by this search. No Skills are installed or run by search.
- **Inspector:** `rlzx status` projects native Session totals, active-window tool/Skill counts, recent first-token/completion timings and error-code categories. It returns no prompt bodies, raw errors, arguments or headers. Session totals can include auxiliary requests and catalog-estimated pricing; zero/unknown pricing is not a free-API guarantee. Categories indicate a subsystem, not a proven root cause. The underlying native Session statistics service remains intact.
- **Packaging:** the existing CLI build produced a real binary with embedded web UI. The plugin has a separate lazy ESM bundle, with host-provided SDK/Effect and bundled TypeScript license. A compiled-server smoke verifies authentication, embedded HTML, plugin activation, configuration and Build profile discovery. A native registry check executes the bundle's retrieval, TypeScript symbols and project-memory lazy paths.

## Usage

The source checkout was activated with `bun packages/cli/script/rlzx-harness-setup.ts`. It backs up existing config before its first modification, preserves unknown/existing settings, deduplicates the plugin and keeps an explicit `harness_control: false`.

Example native `rlzx` inputs:

```json
{"action":"retrieve","query":"session retry","path":"packages/core/src/session","budget":6000,"limit":8}
{"action":"skill-search","query":"systematic debugging","budget":3000}
{"action":"remember","scope":"project","kind":"decision","path":"package.json","text":"Use the package manager declared by this manifest."}
{"action":"recall","scope":"project","budget":6000}
{"action":"status"}
```

The tools use the native Agent and permissions. They do not independently run a paid model. User prompts in the app still use the user's chosen provider and its normal billing.

## Validation and measurements

| Check | Result | Evidence |
| --- | --- | --- |
| Harness suite | 52 passed / 223 assertions | [Log](harness-evidence/2026-12-02/harness-tests.txt) |
| New retrieval/memory/skill tests repeated ten times | 120 passed / 820 assertions | [Log](harness-evidence/2026-12-02/repeated-tests.txt) |
| Native runner, direct step, progress and plugin integration | 287 passed / 1425 assertions | [Log](harness-evidence/2026-12-02/native-tests.txt) |
| Queued-tool cancellation and fresh-input recovery | Passed / 3 assertions | [Log](harness-evidence/2026-12-02/cancellation-test.txt) |
| Canonical workspace check | 37 tasks passed | [Log](harness-evidence/2026-12-02/workspace-check.txt) |
| Official TypeScript | Core and Harness passed | [Core](harness-evidence/2026-12-02/core-typecheck.txt), [Harness](harness-evidence/2026-12-02/harness-typecheck.txt) |
| Generated client and Protocol | Regenerated; experimental identifier test passed | [Client](harness-evidence/2026-12-02/client-generate.txt), [Protocol](harness-evidence/2026-12-02/protocol-test.txt) |
| Build Center regression | 2 passed / 25 assertions | [Log](harness-evidence/2026-12-02/build-regression.txt) |
| Production web/PWA and Linux CLI | Built using existing CLI build pipeline, then `--version` passed | [Build](harness-evidence/2026-12-02/cli-build.txt), [Version](harness-evidence/2026-12-02/cli-version.txt) |
| Compiled server, source plugin | Passed | [Result](harness-evidence/2026-12-02/compiled-smoke.json) |
| Compiled server, bundled plugin | Passed | [Result](harness-evidence/2026-12-02/bundled-smoke.json) |
| Bundle lazy paths through native registry | Passed / 4 assertions | [Log](harness-evidence/2026-12-02/bundle-lazy-tests.txt), [verification source](harness-evidence/2026-12-02/bundle-lazy.verify.ts.txt) |
| Setup preservation/idempotence/opt-out | Passed; local runtime control enabled | [Setup](harness-evidence/2026-12-02/setup-smoke.txt), [Activation](harness-evidence/2026-12-02/local-activation.json) |

The [offline retrieval ablation](harness-evidence/2026-12-02/retrieval-benchmark.json) uses 256 real fixture files. Initial cache population reads 256 files. Ten subsequent unchanged queries read **0 additional contents**, versus 2560 reads when constructing a new index for every query; result excerpts/hashes match. Editing one file causes one content reread and 255 cache hits. Timings are local observations, not controlled whole-task speedups. Guidance grew from 1051 to 1342 UTF-8 bytes; new capabilities have measurable prompt overhead. No live-model quality, 30% token savings, 20% speedup or competing-harness advantage is claimed.

One broad official-TypeScript run was deliberately stopped after its parallel compilers used most available RAM. Its [aborted log](harness-evidence/2026-12-02/aborted-parallel-tsc.txt) is retained and is not counted as passing. Focused official compilation and the canonical check were then completed. Integration also caught an unnecessary Flag dependency in the direct-step helper; policy selection moved back to the runner, preserving direct step/performance callers. A new [regression first reproduced](harness-evidence/2026-12-02/excerpt-before-fix.txt) oversized neighboring/prefix lines hiding the actual search match; excerpts now center on the matching line/position when context exceeds budget, and the regression passes. No test expectation or permission rule was weakened.

## Source and architecture changes

- `packages/core/src/session/runner/progress.ts`: bounded history-derived cycle evidence.
- `packages/core/src/session/runner/llm.ts`, `step.ts`: runner-owned policy and cancellable per-step permits; no second agent loop/service.
- `packages/schema/src/config/flag.ts`: opt-in control; generated Protocol/Client configuration surfaces updated normally.
- `packages/rlzx-harness/src/{source,retrieval,intelligence}.ts`: bounded reads, ranked retrieval, native-view inspection and catalog ranking.
- Existing `memory.ts`, `repository.ts`, `index.ts`: project notes, unborn-Git ignore handling, and native tool wiring/lazy loading.
- `packages/rlzx-harness/script/{build,retrieval-benchmark}.ts` and package build entry: real distributable bundle and offline ablation.
- `packages/cli/script/rlzx-harness-setup.ts`: non-destructive config merging, opt-in and backup.
- Focused tests and `script/verify-harness-binary.py`: actual native and compiled integration. The bundle verification is an explicit post-build check, not a unit-suite dependency on another package's dist.

The Core → Protocol → Server dependency direction is preserved. The RLZX package uses the public plugin SDK; Core does not import it. The before/after structure remains the existing durable runner plus an SDK plugin, with a small runner policy addition. Review [the evidence manifest](harness-evidence/2026-12-02/manifest.json) for source/evidence hashes in this dirty working tree; it is not a clean release commit.

## References and licenses

The implementation extends the local MIT-licensed OpenCode/RLZX sources. No external harness implementation was copied. The [Codex agent-loop article](https://openai.com/index/unrolling-the-codex-agent-loop/) and [App Server article](https://openai.com/index/unlocking-the-codex-harness/) informed the comparison between native execution and surrounding controls. Aider's [repository-map documentation](https://github.com/Aider-AI/aider/blob/main/aider/website/docs/repomap.md) describes task-relevant context budgets; this increment implements lexical excerpts, not Aider's graph algorithm. This is a scoped comparison, not a completed audit of every harness named in the main plan. Bundled TypeScript retains its Apache-2.0 license; the existing SDK and Effect stay host-provided.

## Remaining gates

- Semantic embeddings, repository-wide multi-language AST/LSP/dependency resolution and a larger/incremental persisted search index.
- Independently verified memory promotion, versioned memory history, automatic reviewed experience proposals, agent/team identity and ACLs. Current source-linked notes are not learned verified Skills.
- Automatic workflow/model recommendations beyond the existing native agent/model configuration; the selected model is never silently changed.
- Full CPU/RAM/disk/background-process quotas, hard-crash/power-loss testing, plugin sandboxing and untrusted-script isolation. Native plugins are trusted process code; this plugin's cooperating permission checks are not an OS sandbox.
- Team management UI, fully validated concurrent-agent file isolation, Windows installers/signing and production packaging/retention. Native subagents, jobs and worktrees remain available but were not replaced by a new team engine.
- Funded controlled AI benchmarks and the main plan's success/token/time targets. The current authorized paid API budget remains zero.

## Delivery and continuation

The persistent archive `/workspace/RLZX-Harness-linux-x64-preview-2026-12-02.tar.gz` contains the tested CLI, bundled plugin, instructions, licenses and per-file checksums. All 14 payload files were read back from the archive and verified. [Delivery metadata](harness-evidence/2026-12-02/delivery.json) records its SHA-256 and size. It contains no installed Skills or user credential/config/session data; the common credential-pattern scan also found no matches in uncompressed payloads. Runtime peers are supplied by the included CLI. This is a development preview, not a production/Windows installer.

Preserve existing user edits. Continue from the remaining gates rather than rebuilding the native loop, memory database, provider adapters or Skill loader. Read this register and retained evidence first. Future source changes invalidate the relevant build/verification evidence and require focused checks again.
