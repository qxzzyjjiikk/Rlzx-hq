# Harness runtime verification — 2026-12-02

Read [the implementation register](../../HARNESS_RUNTIME_PROGRESS.md) for scope, exact results, existing Core mechanisms reused, measured limits and remaining work. This directory stores actual stdout/results, pre-change sources (`*.before`) and source/evidence hashes. The workspace already contained unrelated edits; no clean release commit is implied.

## Reproduce

From `packages/rlzx-harness`:

```sh
bun test src
bun test src/retrieval.test.ts src/memory.test.ts src/intelligence.test.ts --rerun-each 10
bun run typecheck:tsc
bun run build
bun script/retrieval-benchmark.ts
```

From `packages/core`:

```sh
bun run script/test.ts test/plugin/rlzx-harness.test.ts test/session-progress.test.ts test/session-runner.test.ts test/session-step.test.ts
bun run typecheck:tsc
```

From `packages/protocol` run `bun run generate` and `bun test test/experimental-identifiers.test.ts`. After public API/schema changes regenerate the client using `bun run generate` from `packages/client`. From the repository root run `bun run check`.

The production web/PWA and CLI were built through the existing CLI pipeline, from `packages/cli`:

```sh
OPENCODE_CHANNEL=beta OPENCODE_VERSION=0.0.0-rlzx-harness-20261202 \
  bun run script/build.ts --single --skip-install --outdir=/dev/shm/rlzx-harness-cli
```

This requires the repository's declared dependencies. The selected machine uses RAM-backed web/CLI outputs and some declared editor dependencies. The output path above is disposable; the final compressed preview is stored persistently under `/workspace`. Native compilation is memory-heavy; avoid running several official TypeScript compilers alongside it on this machine.

From the root, verify the real compiled server with either source or bundled plugin:

```sh
python3 script/verify-harness-binary.py --binary /dev/shm/rlzx-harness-cli/cli-linux-x64/bin/opencode
python3 script/verify-harness-binary.py --binary /dev/shm/rlzx-harness-cli/cli-linux-x64/bin/opencode --plugin-path packages/rlzx-harness/dist
```

The helper isolates project/config/data/cache, strips inherited provider credentials, disables model catalog fetches and performs no inference call. It verifies real authentication, embedded HTML, plugin activation, runtime flag and Build profile discovery. It closes its own server and removes only its temporary directory. Unit usage projections use explicit native event fixtures, not paid API measurements.

The explicit post-build lazy-chunk check is retained as `bundle-lazy.verify.ts.txt`. Copy it to `/dev/shm/rlzx-bundle.verify.test.ts` and run it from Core with `bun run script/test.ts /dev/shm/rlzx-bundle.verify.test.ts`. Its imports reflect this checkout's absolute location; adjust them if the checkout moves. It deliberately stays outside normal unit discovery because unit tests must not depend on a prebuilt dist.

## Evidence interpretation

- `baseline-*` precede the runtime changes. `*.before` are source snapshots, not runnable current modules.
- `aborted-parallel-tsc.txt` records a resource-aborted run and is not a pass.
- `excerpt-before-fix.txt` is the intentionally retained failing reproduction; the current suite includes and passes that regression.
- Empty error/diff/lint files mean those successful commands emitted no diagnostics. Exit statuses were collected by the command runner.
- The offline cache ablation compares cold/new versus reused indexes on a local fixture. It is not a live coding/model benchmark or measured token saving.
- `delivery.json` describes the persistent preview archive. Every payload hash was verified by reading it back from the archive. Its common-pattern credential scan is not a general DLP guarantee.
- `manifest.json` hashes listed current sources and retained evidence, excluding itself. It is not a release signature and does not imply production readiness.
