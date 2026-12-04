# Reproducible upstream vs RLZX benchmark

Status: **Completed (protocol design)**. Runner implementation **Not Started**. Paid trials **Blocked** until provider/model configuration, credentials and a total spend cap are supplied. No comparative results exist.

## Current extension validation — not model-performance results

The [RLZX extension](HARNESS_ENHANCEMENTS.md) now has executable unit/native-host contracts, a real native shell verification test, production module-loading smoke and [offline inspection instrumentation](../packages/rlzx-harness/script/measure.ts). Raw records are in [harness-evidence](harness-evidence/). These validate extension behavior, not stronger AI coding, lower tokens or superiority over upstream. All validation sent zero provider prompts. The current free-router profile can choose different underlying models; pin one available model in both arms before a controlled trial. No paid budget has been authorized.

The first ablation should compare the identical upstream base with the extension absent vs present, preserving the RLZX UI and all other settings in both arms. Account for the added static guidance, native tool schema, inspection output and evidence calls, along with all existing title/compaction/retry traffic. Test bug fixes, multi-package impact and failed-build recovery with independent acceptance. Do not infer savings by comparing the compact map to a full source dump: upstream already supports focused search and Code Mode batching. Record a zero-LLM local payload measurement only as instrumentation, with token/cost/task-completion values null until actually measured.

## Trial controls

Freeze both harness commits, model/provider revision where exposed, model parameters/reasoning settings, tools, permissions, machine/container resources, fixture repository commit, task wording, start state, context limits, token/time/cost budgets, dependency lockfiles and verifier commands in a versioned trial manifest.

Run each arm in a fresh isolated workspace and runtime state directory. Do not reuse one arm's generated code, memory or retrieved context in the other. Use paired tasks and a recorded randomized arm order. Reset to the identical starting commit before every repetition; the benchmark must never reset a user's working repository.

Count all calls, including planning, title generation, compaction, retries, fallback, indexing embeddings and recovery. If pricing or usage is unavailable, cost is **unknown**, never zero. Record cache-read/write token accounting separately; compare cold and warm-cache conditions separately. Disable optional enhancements consistently when measuring a specific ablation.

## Task suite and acceptance

| Category | Required executable acceptance |
| --- | --- |
| Bug fixing | Reproducer fails initially and passes after; regression suite stays green. |
| Feature implementation | Requirement checks and integration scenarios pass without changing hidden acceptance tests. |
| Multi-file refactoring | Public behavior/contracts preserved; changed dependencies and regression tests checked. |
| Large-repository understanding | Pre-authored, human-verified questions scored against source-backed answers; retrieval provenance inspected. |
| Dependency migration | Lock/install, changed API usage, tests and target build checked in a pinned environment. |
| Test generation | Tests pass on intended code and detect predetermined real mutations/bugs; quantity alone earns no success. |
| Build-error recovery | Starting build reliably fails; target build succeeds with no ignored errors or weakened compiler settings. |

Use public/openly licensed or team-authorized repositories, dependency mirrors where possible, and task-owned temporary directories. Keep the acceptance verifier outside the agent-writable workspace. Task labels, criteria and metric definitions are frozen before looking at outputs.

## Metrics

| Metric | Definition |
| --- | --- |
| Task completion | All required independent acceptance checks pass; report numerator/denominator and timeout/blocked counts. |
| Test pass rate | Passing applicable acceptance/regression checks divided by those executed; missing checks reported separately. |
| Regression rate | Trials with a previously passing protected check now failing divided by applicable trials. |
| Tokens/API cost | Provider-reported totals by call class plus disclosed estimates; unknown fields remain null/unknown. |
| Execution time | Monotonic wall time from task admission to terminal state; setup/indexing time disclosed separately and included in cold-start totals. |
| Tool efficiency | Calls/reads/repeated reads; label unnecessary calls by a documented rubric, not simply all extra calls. |
| File-change efficiency | Changed paths/lines and rubric-labelled unrelated edits; distinguish generated files from source changes. |
| Context efficiency | Input tokens and retrieval size **conditioned on acceptance outcome**, plus stale/duplicate-context measurements; fewer tokens on a failed task is not an improvement. |
| Human intervention | Non-predeclared human assistance after trial start; record count, kind and assisted outcome separately. |

Keep provider/system failures, environment failures, permission stops, budget stops and task failures distinct. Report every initiated trial; do not discard failures or count missing results as passes.

## Execution and evidence format

The eventual runner accepts a trial manifest, an arm (`upstream`/`rlzx`) and an isolated fixture root; emits run metadata, JSONL lifecycle/tool/usage events, final diff, verifier commands/exit codes, resource/time limits and a terminal result. Configuration uses model/provider references from the actual registry rather than hardcoded model IDs.

An independent verifier scores the artifact. Store prompts, parameters, harness/fixture SHAs, dependency hashes, sanitized provider metadata, raw usage, logs and cost-table version so trials can be reproduced. Never store provider secrets, authentication headers or private unrelated workspace data.

Budget reservations are checked before scheduling work and reconciled after each response. Include in-flight maximum spend, cancellation latency and auxiliary requests in the cap design; a provider may bill an already accepted call after cancellation. Unknown prices block paid trials under a hard cost cap.

First run an affordable paired pilot to validate instrumentation after budget approval. Determine repetition count from pilot variance and a predeclared analysis, not a guessed universal sample size. Report paired success differences and uncertainty, medians/distributions for cost/time, individual task results and limitations. A tiny pilot does not justify a claim of superiority. [Simulation infrastructure](../packages/simulation/src/) can support runner development, but simulated results are never reported as model-performance evidence.
