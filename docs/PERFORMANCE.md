# RLZX HQ performance update — 2026-11-25

Status: **Completed for measured extension components; whole AI-task acceleration and token savings remain unmeasured**.

## Changes

`packages/rlzx-harness/src/repository.ts` now separates map metadata from verification content hashing. Mapping obtains current HEAD/root, Git-visible paths and changed paths with three native Git calls, instead of six for the root map. The independent status/list calls run concurrently. Scoped inspection reuses the root inventory for package discovery and runs the scope inventory concurrently (five calls instead of eight). The root manifest is parsed once per successful inspection. Every invocation still reads current metadata/manifests; no persistent mtime-only cache was introduced.

Verification snapshots use the same content hashing, source-size limits, unavailable-path rules, sensitive-path handling and workspace boundaries. The combined HEAD/root query reduces snapshot Git calls from four to three; independent metadata calls overlap. Equal-length edits with restored mtime, deleted/new source, ignored nested workspaces and symlink escape protection remain covered. A map is not a verification pass.

`src/impact.ts` sorts package owners once and indexes paths/reverse dependencies, replacing repeated filtering/sorting and graph scans. Cycle handling, root-global impact, omitted counts and completeness semantics are retained.

`src/evidence.ts` groups attempts once by check and detects repeated signatures with a set. It keeps real failure, interruption, stale, inconsistent and unknown outcomes visible. Evidence scan/record limits and native command execution are unchanged.

The unchanged `src/index.ts` retains the same tool definition/guidance. No model/provider selection, prompt/context limit, generation budget, retry policy, native tool permission or mandatory verification was weakened. There is no new dependency or model request.

## Offline measurements

These compare **RLZX immediately before this change** with RLZX after it, not OpenCode upstream or full coding tasks. Both variants ran in the same Bun process, with nine timed iterations and alternating order, after output-equivalence checks. The final run was sequential with no other build/test started by this task. Hardware/filesystem caches and scheduling still affect the measurements. Timings are local medians in milliseconds; the ratios are component ratios, not a promised end-to-end speedup.

| Component | Before ms | After ms | Ratio | Native Git calls |
| --- | ---: | ---: | ---: | --- |
| fixture-root-map | 40.41 | 12.66 | 3.19× | 6 → 3 |
| fixture-scoped-map | 40.95 | 10.52 | 3.89× | 8 → 5 |
| fixture-verification-snapshot | 27.74 | 26.22 | 1.06× | 4 → 3 |
| declared-impact-200-packages-2000-changes | 23.36 | 9.89 | 2.36× | Not traced |
| real-workspace-map | 175.53 | 55.61 | 3.16× | 6 → 3 |
| synthetic-evidence-2000-attempts | 25.56 | 6.00 | 4.26× | Not traced |

The controlled Git fixture contains 80 package manifests, 3,200 source files and 200 changed files. The impact case uses 200 packages and 2,000 changed paths. The synthetic ledger contains 2,000 seeded failure attempts: it measures aggregation, and does not claim any real shell check or AI task was executed. Native integration tests separately execute a real shell command and reject subsequent stale evidence. The real-workspace case uses this RLZX checkout's current dirty tree.

Every returned result, including verification fingerprints, was deeply equal before/after in each case; output SHA-256 and payload byte counts are recorded. **Actual tokenizer counts, API cost and whole-task time were not measured.** The inspected JSON/guidance/tool definition is unchanged, so this optimization adds no model-visible context or extra model calls. Any full-task token reduction still requires controlled same-model trials.

Git counts were collected in separate native trace runs, excluded from timed samples. Bun's default spawn environment captures initial environment variables, so tracing uses fresh child processes with explicit initial `GIT_TRACE`. Missing traces fail instrumentation rather than reporting zero. Null means not traced. No production test/instrumentation seam was added.

## Checks and reproduction

- Baseline: 23 existing extension unit tests passed before edits.
- After: 24 unit contracts passed ten repeats (240 cases), including nested Git scope and fresh manifest observation after equal-length edits/mtime restoration.
- Native SDK integration: three passed, and ten repeats passed 30 cases. This covers real shell completion, edit invalidation and unchanged model/context/tool options.
- Official extension TypeScript and root lint passed; the five-module extension bundle built.
- Canonical root `bun run check` remains **Blocked / non-green** by missing dependencies in filtered, excluded monorepo services (`@cloudflare/workers-types`, `@tsconfig/node22`). No failing check was disabled or converted to success.
- No UI/timeline source was changed, so no UI frame-rate improvement is claimed. Packaged Windows and real-model coding performance remain unverified.

Raw commands, timestamps, exit codes and logs are in [performance-evidence](performance-evidence/). The exact prior module sources are preserved in `baseline-source.zip` with a SHA-256 record, allowing the non-committed pre-change state to be reproduced.

With the pinned toolchain/dependencies installed, extract that ZIP into a temporary directory, link its `node_modules` to the absolute `packages/rlzx-harness/node_modules` directory, then run from `packages/rlzx-harness`:

```sh
bun run script/benchmark.ts /absolute/path/to/extracted-baseline /absolute/path/to/rlzx-hq
bun test src --only-failures --rerun-each 10
bun run typecheck:tsc
```

The benchmark creates and removes only its own temporary repositories/history fixtures; it does not modify the selected real workspace. It reports no fabricated upstream comparison or model/task scores.

## Delivery and runtime

The updated implementation is in the shared source and local file-URL extension installation. Native isolated-host tests and the standalone extension bundle were validated. No running user application/backend was restarted. This environment restarted between conversations: older `/dev/shm` live processes/build artifacts/download links are historical, and are not claimed as an updated live application. Rebuild/install this source or load the updated local plugin in the normal application lifecycle. A new source archive is prepared separately for delivery; no runtime credentials, sessions or dependencies are included.
