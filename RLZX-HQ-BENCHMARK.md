# RLZX HQ benchmark register

Status: **No comparative model benchmark has run. No RLZX-over-OpenCode performance claim is made.** Existing offline component measurements in [docs/PERFORMANCE.md](docs/PERFORMANCE.md) compare one RLZX extension before/after, not full coding tasks or upstream OpenCode.

## Reproducible protocol

Pin the upstream and RLZX commits, container image, task repository commit, tool permissions, selected model ID and provider, model parameters, context cap, time/request/tool budgets and acceptance tests. For each model, run the same task on both arms with fresh identical starting trees and three independent repetitions. Start with 21 tasks covering bug fixing, feature work, multi-file refactoring, large-repository analysis, dependency migration, tests and build recovery; hold out at least seven tasks from tuning. Record raw prompts/response metadata with secrets redacted, tool events, test results, changed files, tokens, cost, elapsed time and human interventions. Report variance and failures, not just means.

The user authorized unlimited **dollar spend** for this benchmark, while the controller still needs finite default bounds (30 minutes, 100 model requests, 1,000 tool calls and three retries per task) and cancellation. The exact provider/model IDs and credentials are not selected here. Do not send this private project source to a new provider by guessing; define the run configuration and use only providers the owner connects. Paid benchmark executions remain **Not Started**, and unlimited spend is not permission for unbounded loops.

## Current evidence

The repaired P0 check is a build-quality result, not a model benchmark. Raw logs: [failed before generated icon sync](/workspace/rlzx-evidence/p0-isolated-root-check.log) and [passed afterward](/workspace/rlzx-evidence/p0-isolated-root-check-after-icon-sync.log). No model calls, token measurements, cost measurements or comparative task results were produced in this increment.
