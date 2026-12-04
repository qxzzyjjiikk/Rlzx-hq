# Benchmark results — 2026-11-28

## Bounded loop-diagnostic cost

After the structured-output budget fix, 1,000 measured 1 KiB observations after 100 warm-ups took **0.0038 ms median / 0.0277 ms P95**, total **6.70 ms**; [raw samples](docs/full-spectrum-evidence/loop-benchmark-bounded.json) and [script](packages/rlzx-harness/script/loop-benchmark.ts). The earlier recorded run used the previous implementation and had 0.0042 ms median / 0.0471 ms P95, but separate runs are subject to noise and do not establish a small-result speedup. A 200,000-element structured output now stops traversal before the unused tail, verified by a getter-based regression. One pre-change cold run of 20 such observations took 397 ms, while a later five-run post-change median was 21 ms; warm-up conditions differ, so this is diagnostic evidence rather than a controlled ratio. Neither result measures whole-agent CPU or task success.

## Current-repository path pagination

At offset 60/limit 60 on this checkout with 14,555 visible paths, 20 alternating measured calls after two warm-ups returned identical pages and totals. Full `rlzx inspect` measured **64.66 ms median / 105.31 ms P95** and **15,887 JSON bytes**; `rlzx paths` measured **31.54 ms median / 47.50 ms P95** and **2,320 JSON bytes**. The smaller output is an 85.4% reduction for this page, not a measured token reduction. Both variants still request a fresh Git-visible path list. [Raw samples](docs/full-spectrum-evidence/path-benchmark.json) · [script](packages/rlzx-harness/script/path-benchmark.ts). Repository state, OS cache and hardware may change timing; no whole-task or competitor inference follows.

## Repeated-tool diagnostic overhead

For 1,000 measured observations of a completed tool call containing 1 KiB output after 100 warm-ups, the detector took **0.0042 ms median / 0.0471 ms P95** per observation; sum of measured calls **10.48 ms**. [Raw samples](docs/full-spectrum-evidence/loop-benchmark.json) and [script](packages/rlzx-harness/script/loop-benchmark.ts). This measures local hashing/recording only and does not imply that agent loops or total task time improved.

## Current relationship-cache comparison

On the same 60-import/120-export TypeScript fixture, 100 measured calls per variant after five warm-ups, the uncached lookup measured **4.0801 ms median / 18.7173 ms P95**; unchanged, hash-validated cache hits measured **0.1250 ms median / 0.2043 ms P95**. Median ratio: **32.6× for this selected-file lookup**. The paired [raw samples](docs/full-spectrum-evidence/relations-benchmark-cache.json) and [script](packages/rlzx-harness/script/relations-benchmark.ts) include file reading/hashing in both variants. This is a microbenchmark, not a token, CPU, end-to-end task or competitor result. Changed files still force parsing, verified by tests.

## Scoped relationship lookup microbenchmark

Before the cache was added, an offline TypeScript fixture with 60 named imports and 120 exports across two files was resolved 20 times after two warm-ups. On this Linux executor, median was **6.4832 ms**, P95 **16.0414 ms** (min 3.9383, max 35.1533). The [archived raw samples](docs/full-spectrum-evidence/relations-benchmark.json) recorded that earlier uncached implementation. The current script performs the paired cold/cache comparison above. Neither result measures model tokens, task quality or large repositories.

Phase 2 selected-file syntax index, 1,000 declarations in a 27,780-byte TypeScript fixture, 20 iterations: cold parse median 3.8404 ms/P95 11.7595 ms; unchanged content-hash cache median 0.2266 ms/P95 0.4171 ms; changed content median 3.7885 ms/P95 12.4984 ms. The measured cache cost includes reading and hashing the selected file. The benchmark asserts freshness and output, and sends zero provider requests. It does not measure a full repository index, cross-file lookup or AI task success. Raw samples: [symbol benchmark](docs/full-spectrum-evidence/symbol-benchmark.json); rerun with `bun script/symbol-benchmark.ts` from `packages/rlzx-harness`.

Status: Completed for an offline correctness-cost measurement; comparative agent evaluation remains Blocked.

Real pre-change and post-change evidence implementations were run in alternating order, one warm-up then ten measured iterations, on the same 51-file non-Git fixture (110 KB source plus manifest), Bun 1.4.4. Timing covers the before/after hooks; preparation and reporting are outside the timed span. Successful stable-source reports are asserted. The script supplies synthetic zero-exit hook metadata to isolate instrumentation overhead; it does not claim to execute a coding task or test command.

| Pair of execution hooks | Before | After |
| --- | ---: | ---: |
| Median | 0.1355 ms | 8.7941 ms |
| P95 (10 samples) | 0.3269 ms | 11.7219 ms |

This is a correctness fix with measured overhead, not a speedup. Small-sample P95 is effectively the maximum; it is not a production latency estimate. See raw samples in `docs/full-spectrum-evidence/boundary-benchmark.json` and reproducible script `packages/rlzx-harness/script/boundary-benchmark.ts`. The pre-change sources are archived with evidence.

Model requests: zero. Input/output/cached/subagent tokens, cost per successful task, task success/regression rate, TTFT and end-to-end improvement: unmeasured. No superiority claim over OpenCode, Claude Code or Codex. Targets remain targets. Comparative protocol and phase gates: [engineering register](docs/FULL_SPECTRUM_PLAN.md), [existing protocol](RLZX-HQ-BENCHMARK.md).
