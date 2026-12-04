# Verified Harness continuation — 2026-12-03

> **Later continuation:** [Code intelligence progress](CODE_INTELLIGENCE_PROGRESS.md) adds real six-language AST facts, durable native-KV indexing, native file-policy corrections and portable parser packaging. Its [evidence](harness-evidence/2026-12-03-code-intelligence/README.md) and updated distribution supersede the earlier source/artifact snapshots below. Historical counts/hashes are retained as evidence of that earlier increment; they do not describe the latest bundle. Full P0–P6 gates remain open.

The approved Verified Harness + Build Center plan remains authoritative. This is a continuation register, not a replacement plan. Preserve the existing dirty working tree. Paid inference budget is zero. Read `HARNESS_RUNTIME_PROGRESS.md` for the preceding runtime/context preview and its evidence.

## Acceptance fixed before this increment

1. Assess a declared objective, acceptance criteria and bounded dependency graph without executing commands, changing model/provider, creating a competing task runner, or inventing acceptance evidence. Reject cycles, missing task dependencies, credential-like content and excessive inputs. Thai and English risk hints are supported; heuristic classification must be labelled.
2. Project the selected native model's advertised capabilities and limits without returning provider headers/settings or asserting measured coding quality. Unknown capability information stays unknown. Native provider/tool compatibility remains authoritative.
3. Use explicit response byte budgets or task/model-derived defaults for RLZX retrieval, Skill search and project recall. Never remove original user messages, native instructions, tool definitions or required evidence to fit those defaults. Explicit budgets take precedence. No exact token-saving claim from byte counts.
4. Suggest reusable experience only from fresh, complete, actually observed prepared check evidence. Store bounded, source-linked, pending-review proposals in existing private plugin storage. Reinstantiation preserves proposals. Source changes invalidate proposals. No model-call, generated Skill installation, script execution, prompt/runtime editing or self-approval endpoint is allowed.
5. Exercise these paths through the real native tool registry, retain existing harness/runner/build regression tests, official TypeScript and canonical repository checks. Build the actual plugin and smoke-test its lazy paths. Document unfinished external/platform/paid-model gates honestly.
6. In opt-in Harness control, snapshot full-byte revisions before native text-edit preparation and refuse a changed/missing/appeared source or destination after approval, before the first patch hunk writes. Serialize native whole-file writes with existing cooperating mutation transactions. Keep flag-off contracts intact. This protects the preparation/approval boundary; it is not an OS filesystem transaction or a lock on external editors after the final check.

## Work ledger

- Before changes: 52 Harness tests pass; captured in `harness-evidence/2026-12-03/baseline-harness.txt`.
- Existing native Plan, Goal, compaction, model routing/compatibility, permissions, Session storage, worktrees, edits and Build Center are the foundation. No replacement engine is planned.
- Environment restart cleared RAM-backed editor dependencies and build outputs. Restore the already declared editor package versions without lifecycle scripts; do not add production dependencies.
- Implemented the task/profile/response-budget/review-inbox increment and native preparation/approval revision guards. Final automated compatibility verification passed; distribution read-back is recorded in the evidence manifest.
- Additional concrete audit finding: native flag-off edit and patch tests deliberately demonstrate overwriting a file changed after matching or created during approval. Add revision checks behind the existing opt-in Harness flag rather than silently rewriting upstream contracts. Native whole-file writes must join the existing transaction mutex in that mode. The baseline editing suite is 85 passed / 274 assertions.

## Main-plan status

The preceding preview is not a complete P0–P6 release. Remaining gates include full multi-language semantic/LSP indexing, reviewed experience promotion, team identity/ACLs and concurrent write isolation, OS-level CPU/RAM/background quotas, hard-crash tests, production installers/signing, controlled same-model benchmarks and the wider external-harness/license audit. Native implementations must be audited and reused before filling each gap. API-dependent benchmarks remain blocked by the zero-paid-inference boundary; Linux evidence cannot establish Windows compatibility.

## Implemented behavior

- `rlzx assess` validates a supplied objective, up to 16 criteria, 128 declared paths and 32 dependency nodes. It rejects duplicate IDs, missing dependencies, cycles, excess byte sizes and common credential patterns. Thai/English lexical hints and declared scope recommend flash/standard/deep/mission; these are transparent heuristics, not measured difficulty. Criteria stay `not_verified`. The stage graph does not execute tasks, authorize parallel agents, or replace native Plan/Goal.
- `rlzx model-profile` projects the actual selected model's native advertised tool/media/context/output capabilities. Unknown catalog data remains unknown. Provider settings/headers and credentials are not exposed. Native model/tool policy and provider compatibility still choose the editing/request format. No automatic model downgrade or empirical model-quality claim was added.
- Defaults for `retrieve`, `skill-search`, project recall and experience recall are bounded UTF-8 response budgets derived from the assessed mode and advertised model limits. Explicit budgets win. Assessment is bound to the current native user-message ID and private workspace/Session KV; a new user turn resets the effective default. Responses continue to expose pagination/incomplete coverage. Original instructions/messages/tool schemas, native compaction and model token limits are untouched. This is **not** total-Session token enforcement or a tokenizer.
- `propose-experience` requires fresh, complete, settled prepared-check evidence observed by the existing native shell tracker, then links an agent-proposed note to a source hash, repository fingerprint, check generation and actual outcomes. Up to 64 proposals per Session, at most 2048 UTF-8 bytes each, survive plugin reconstruction. Source changes make them stale. `experiences` returns a bounded review inbox; `forget-experience` removes a proposal. Session deletion clears this inbox even if its module has not yet loaded. There is no approval/activation/install/execute endpoint and no automatic prompt or Skill promotion. Check outcomes do not prove a proposed causal explanation.
- `experimental.harness_control` now also checks full-byte source revisions before native `write`, `edit` and `patch` mutations. Whole-file writes join the existing transaction mutex. Patch sources and add/move destinations are checked after approval and before the first hunk writes. Changed, deleted or appeared files raise model-visible `tool.revision-conflict`; later user contents remain intact. Existing flag-off behavior remains covered. External writers can still race after the final check; this is not a cross-process atomic transaction or complete multi-agent isolation.
- `bun run verify:harness PATH` provides repeatable offline compatibility checks, official TypeScript, canonical lint/typecheck, real bundle building and revision-linked JSON logs. It checks the pinned upstream baseline ancestry and refuses to silently rebase that baseline. Source and Core test hashes are checked before/after the run. It does not merge upstream or certify unknown future changes.

Examples of native tool inputs:

```json
{"action":"assess","task":{"objective":"Refactor Session recovery","criteria":["Resume without replaying side effects"],"tasks":[{"id":"inspect","dependsOn":[]},{"id":"edit","dependsOn":["inspect"]},{"id":"verify","dependsOn":["edit"]}]}}
{"action":"model-profile"}
{"action":"retrieve","query":"recovery","path":"packages/core/src/session"}
{"action":"propose-experience","path":"packages/core/src/session/runner/llm.ts","text":"Check the native recovery marker before considering a retry."}
{"action":"experiences","budget":6000}
```

The proposal example intentionally fails until `prepare` and actual verification establish fresh evidence. Existing `remember` and `recall` defaults remain Session-scoped. Project notes and proposals are unverified data, never system instructions.

## Final verification

| Gate | Result | Evidence |
| --- | --- | --- |
| Harness | 58 passed / 276 assertions | [Log](harness-evidence/2026-12-03/compatibility/harness.txt) |
| Native runner, editing, permissions, model policy, compaction, Skills, Goals, Jobs and filesystem | 687 passed / 3146 assertions, 20 files | [Log](harness-evidence/2026-12-03/compatibility/native-contracts.txt) |
| Build Center regression | 2 passed / 25 assertions | [Log](harness-evidence/2026-12-03/compatibility/build-regression.txt) |
| Official TypeScript | Core and Harness passed | [Core](harness-evidence/2026-12-03/compatibility/core-types.txt), [Harness](harness-evidence/2026-12-03/compatibility/harness-types.txt) |
| Canonical workspace check | 37/37 tasks passed | [Log](harness-evidence/2026-12-03/compatibility/workspace-check.txt) |
| Native bundle lazy paths | 1 passed / 7 assertions | [Log](harness-evidence/2026-12-03/bundle-lazy-tests.txt) |
| Production Web/PWA and Linux CLI | Built with embedded HTML | [Build](harness-evidence/2026-12-03/cli-build-with-web.txt) |
| Real compiled server, source and bundled plugins | HTTP authentication, HTML, active plugin/config and Build discovery passed | [Source](harness-evidence/2026-12-03/compiled-smoke.json), [Bundle](harness-evidence/2026-12-03/bundled-smoke.json) |
| Generated client and Protocol | Regenerated with native scripts | [Client](harness-evidence/2026-12-03/client-generate.txt), [Protocol](harness-evidence/2026-12-03/protocol-generate.txt) |
| Dependency lock | Frozen lockfile validation passed, lifecycle scripts disabled | [Log](harness-evidence/2026-12-03/frozen-lock.txt) |

The baseline was 52 Harness tests / 223 assertions and 85 editing tests / 274 assertions. The new editing suite retains the original flag-off contracts and adds enabled-guard tests. An additional assertion first reproduced that generic wrappers hid the revision-conflict cause; the typed conflict and native Session error mapping fixed it. See [failing reproduction](harness-evidence/2026-12-03/revision-messages-before-fix.txt) and [focused correction](harness-evidence/2026-12-03/revision-messages-after-fix.txt). An intermediate `--skip-web-ui` build omitted embedded assets and failed the HTTP-root check. A complete Web/PWA rebuild then passed. These failed attempts remain evidence, not successes.

The compatibility report's 467 source/test hashes bind the successful check to the actual dirty-tree revisions; all were read back and matched after packaging. The repository HEAD is still the upstream base; it alone does not identify this implementation. [The evidence manifest](harness-evidence/2026-12-03/manifest.json) inventories current source/evidence files and distribution metadata.

## Measurements and quality targets

- The real built native tool definition is 2809 UTF-8 bytes; static engineering guidance is 1388 bytes, versus 1342 before this increment (+46). More capability adds schema/guidance overhead; token savings are not inferred from those numbers.
- Offline retrieval again returns identical excerpts/hashes for cold and incremental searches. Warmup reads 256 files; ten unchanged incremental queries read zero additional contents, versus 2560 cold reads; one edit rereads one file with 255 cache hits. [Raw samples](harness-evidence/2026-12-03/retrieval-benchmark.json) are not live-model benchmarks.
- Six isolated startup/HTTP smokes alternated the 2026-12-02 and 2026-12-03 Linux preview binaries and their own bundles. Three-sample medians were 1485 → 1395 ms elapsed, 2630 → 2470 ms process CPU (multi-thread CPU can exceed elapsed), and 430403584 → 422289408 bytes process peak RSS. [Raw samples and limits](harness-evidence/2026-12-03/startup-comparison.json) show a small local startup sample, not statistically established task speed/resource improvements. Child processes, inference and large-project editing were not measured by that probe.
- Revision protection adds full-byte reads/hashes to enabled editing operations. No claim of editing throughput improvement is made. Operating-system CPU/RAM/process limits remain an open gate.
- Paid model calls/cost: zero. Actual coding-task success rate, tokens/cost per successful task, the 10-point/30%/20% targets and superiority over another harness are **not established**.

## Files and engineering decisions

New `packages/rlzx-harness/src/task.ts` and `experience.ts` extend the existing plugin/KV. Existing `index.ts` wires native tool actions, lazy experience initialization and current-turn budgets; `evidence.ts` exposes its existing source/generation fingerprints. Tests exercise real storage/files and native registration. No production dependency was added.

Core edits are `file-mutation.ts` (byte revisions/typed conflict), `file-write.ts` (flagged locked/checked writes), native `tool/plugin/{edit,patch}.ts` (post-approval validation), and `session/to-session-error.ts` (canonical visible conflict). `config/flag.ts` documents the added opt-in behavior; the generated Protocol/client configuration descriptions were regenerated. Focused native editing/plugin tests retain the baseline behavior. The root package adds the compatibility script entry.

The architecture remains Schema → Core/Protocol → Server, with the RLZX plugin using the public SDK. Core does not import the RLZX package. Native Session/Goal/Job storage, retries, tools, permissions, providers, worktrees and Skill discovery remain in place. Existing local MIT code was extended; no external harness implementation was copied. Current installed coding/harness/Effect/unit-test Skills guided the implementation. Referenced external harness and Skills repositories still require the broader audit stated in the main plan.

## Distribution

The persistent Linux x64 preview is `/workspace/RLZX-Harness-linux-x64-preview-2026-12-03.tar.gz`, 139195727 bytes, SHA-256 `edddf6c2dafc2f63681d93e75de784dea95195d26329d51e2fbc54f0aec24752`. It contains the tested executable with Web UI, the exact nine-JavaScript-output plugin bundle, instructions, licenses and a per-file manifest. All 16 payloads were read back and SHA-256 verified. The uncompressed payload scan found no common credential-pattern matches. Installed Skills, user credentials/config and Session data are excluded. [Delivery metadata](harness-evidence/2026-12-03/delivery.json) records the result. It supersedes the previous generated preview; the historical hashes remain in the earlier evidence. It does not overwrite an installed desktop app.

The source-only ZIP is generated separately from tracked and eligible untracked source, preserving prior user edits and excluding installed Skills, dependencies, builds, user config and private runtime data. Its archive checksum is external to avoid a self-referential checksum. This is the current source snapshot, not a claim that every open main-plan gate is implemented.

Internal source asset/type symlinks are materialized as their actual content so ZIP extraction retains the required files; test fixture credentials are retained as test data, not mistaken for user account storage. Git history is excluded, so the source ZIP's ordinary package checks can run after dependency installation, while the ancestry-based compatibility runner needs the original Git checkout. The frozen lock check passed with pre-existing obsolete-patch warnings; it is not a fresh installation/platform certification.

## Open gates and continuation

1. **P1 context:** repository-wide multi-language AST/LSP/semantic retrieval and controlled retrieval-quality evaluation remain incomplete. Current TS/JS relationships and lexical retrieval are real but bounded.
2. **P2–P3 knowledge/recovery:** verified memory promotion/history and independently reviewed Skill generation are incomplete. The new experience inbox is deliberately non-executable. Native durable Jobs/Goals/recovery contracts passed; abrupt power-loss and exactly-once external side effects are not certified.
3. **P4 resources/models:** current-turn response budgets and advertised profiles work, but total task-cost reservation, adaptive empirical routing and hard OS CPU/RAM/disk/background quotas remain incomplete. No user-selected model was changed.
4. **P5 team:** native subagents/worktrees are preserved; a complete team control plane, per-agent/team ACLs, management UI, shared-memory authorization and cross-process concurrent-write isolation are not complete. Revision checks alone do not satisfy that gate.
5. **P6 release:** the offline compatibility gate and Linux preview pass. Windows/macOS execution, installers/signing, production sandboxing/retention and the wider upstream harness/license audit remain unverified. A Linux build cannot replace those platform checks.
6. **Benchmark blocker:** no paid-model runs are permitted under the current zero-inference boundary. The quality/token/time targets need controlled same-model trials with finite approved request/time/spend limits and an independently checked rubric; unit-test counts and local startup measurements cannot substitute for them.

The next source changes require the relevant verification again. Continue from these gates; do not start another replacement architecture or report all P0–P6 work as complete.
