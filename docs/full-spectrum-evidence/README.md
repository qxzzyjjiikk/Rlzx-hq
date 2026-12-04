# Phase 1 evidence — 2026-11-28

Pinned upstream SHA: `f25b09005e1b1559146e1bd164284c6ec8599959`. Linux, Bun 1.4.4. The worktree already contained RLZX changes before this increment.

| Artifact | Command / result |
| --- | --- |
| `rlzx-check-baseline.log` | root `bun run check`, exit 1: missing declared dependency |
| `rlzx-bun-install.log` | root frozen installation with RAM cache, exit 0 |
| `rlzx-check-after-install.log` | root `bun run check`, exit 0, 37/37 with no hits |
| `rlzx-freshness-before.log` | harness `bun run test`, exit 1: 24 pass / 3 new failures before repair |
| `rlzx-unit-final.log` | harness `bun run test`, exit 0: 28 pass |
| `rlzx-types-final.log` | harness `bun run typecheck:tsc`, exit 0 |
| `rlzx-freshness-integration.log` | Core `bun run script/test.ts test/plugin/rlzx-harness.test.ts`, exit 0: 3 pass |
| `rlzx-check-final.log` | root `bun run check`, exit 0: 37/37 (36 hits) |
| `rlzx-repeat.log` | harness `bun test src --only-failures --rerun-each 10`, exit 0: 280 pass |
| `web-build-logs.tar.gz` | app `bun run build --outDir /dev/shm/rlzx-phase1-web` exit 1, default `bun run build` exit 0; both preserved |
| `boundary-benchmark.json` | harness `bun script/boundary-benchmark.ts /dev/shm/rlzx-freshness-baseline`, exit 0 |
| `prechange-sources.tar.gz` | Exact pre-change evidence/repository/checks/impact modules for comparison and selective rollback |

Phase 2 additional evidence: `symbol-benchmark.json` is a 20-iteration offline parse/cache/invalidation measurement; `rlzx-symbol-unit-final.log`, `rlzx-symbol-types-final.log`, `rlzx-symbol-integration.log` and `rlzx-symbol-check.log` record focused and canonical validation. Source and benchmark script: `packages/rlzx-harness/src/symbols.ts` and `script/symbol-benchmark.ts`.

To reproduce the local benchmark, extract the pre-change sources into a temporary directory and pass that directory to the benchmark script. Raw samples are timings, not measured model tokens. No live provider request was sent. `SHA256SUMS` protects these evidence artifacts from accidental changes; it is not a source authenticity signature.
