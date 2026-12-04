# Build Center verification — 2026-12-02

This evidence describes the first real Build Center increment, not completion of the full RLZX HQ upgrade. The working tree includes earlier RLZX/editor changes; it was not reset or committed for this verification.

## Reproduction

Run package tests from their own directories:

```sh
# packages/core
bun test test/build-project.test.ts
bun run typecheck:tsc

# packages/gui-plugins
bun test src/build/machine.test.ts
bun run typecheck:tsc

# packages/server
bun test test/build.test.ts
bun run typecheck:tsc

# packages/protocol
bun run generate
bun test test/experimental-identifiers.test.ts

# packages/rlzx-harness
bun test
```

Regenerate the client from `packages/client` after a public API change:

```sh
bun run generate
```

From the repository root:

```sh
bun run check
node_modules/.bin/oxlint packages/gui-plugins/src/build packages/gui-plugins/src/renderer.ts
```

Build the production web app from `packages/app` using its configured output path; the PWA build expects `dist`:

```sh
VITE_OPENCODE_TEST_FIXTURES=1 bun run build
```

Run the isolated real-browser helper from the repository root:

```sh
bun script/verify-build-center.ts
```

The helper requires Chromium at `/usr/bin/chromium`, or `RLZX_CHROMIUM` pointing at an installed executable. It creates an isolated project, database and authenticated backend; runs the real package script and checks the resulting download bytes. It verifies dark desktop (1440 × 1000) and light touch mobile (390 × 844). Its long-output assertion waits for the marker after 70,000 characters rather than mistaking the first output page for completion. Test setup is local and does not invoke a model provider.

The selected machine has critically limited disk space. For the retained API/browser runs, `TMPDIR`, `XDG_DATA_HOME`, `XDG_STATE_HOME` and `XDG_CACHE_HOME` pointed at dedicated `/dev/shm/rlzx-*` test directories so the production 32 MiB disk preflight could run without weakening it. Declared Monaco/CodeMirror dependencies and the production web output are also RAM-backed here and must be restored after an environment restart. The source and this evidence directory are persistent.

## Results and boundaries

See [the progress register](../../VERIFIED_HARNESS_PROGRESS.md) for test counts, exact file changes, decisions, remaining work and evidence links. Empty `build-lint.txt` means the focused linter emitted no diagnostics. Compiler logs contain only the successful command line; exit status was collected by the command runner.

`browser-build.txt` records helper-process RSS and elapsed time for diagnosis only; it excludes aggregate browser/child-process resources and is not a production performance comparison. The fixture is a small real Bun package, not the full RLZX installer pipeline. No model benchmark, paid API trial, hard-crash recovery, Windows installation, multi-user isolation or large-artifact guarantee is asserted.

`manifest.json` records the baseline Git HEAD and SHA-256 hashes of the listed source and retained evidence files. It excludes itself and does not represent a release signature.
