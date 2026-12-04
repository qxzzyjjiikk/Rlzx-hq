# Harness continuation evidence — 2026-12-03

Read `../../HARNESS_COMPLETION_REGISTER.md` for acceptance, actual scope and open gates. This is a dirty-tree development preview, not a clean upstream release or a completed P0–P6 certification. No paid inference ran.

## Reproduction

From the repository root, run `bun run verify:harness docs/harness-evidence/current`. The compatibility runner executes tests from their owning packages, sequentially checks official Core/Harness TypeScript, runs the canonical workspace check, builds the real plugin and records exit codes, durations and source/test hashes in `compatibility.json`. It checks ancestry from the recorded upstream baseline; it does not merge upstream automatically or predict compatibility with a future revision. Each stage has a 15-minute timeout and an 8 MiB log boundary; hitting either fails verification.

The current successful run is in `compatibility/`; `compatibility-initial/` is the earlier run before the typed conflict-message correction. Its hashes deliberately differ. Baselines are in `baseline-harness.txt` and `baseline-editing.txt`.

For the Linux CLI, from `packages/cli`:

```sh
OPENCODE_CHANNEL=beta OPENCODE_VERSION=0.0.0-rlzx-harness-20261203 bun run script/build.ts --single --skip-install --outdir=/dev/shm/rlzx-harness-cli-20261203
```

The successful final build includes the Web UI. `--skip-web-ui` creates an **empty** app archive, rather than reusing existing assets. The intermediate build with that flag failed both HTTP-root smoke checks. `no-web-*-error.txt` retains those failures; they do not count as passes. No source behavior or test expectation was weakened to work around them.

From the repository root, test the real compiled server using `python3 script/verify-harness-binary.py --binary PATH_TO_COMPILED_OPENCODE`. Add `--plugin-path packages/rlzx-harness/dist` for the real bundle. This binds a private ephemeral loopback port, uses an isolated config/storage/project and a generated test password, checks real authentication/HTML/plugin/config/Build APIs, and closes only its own process. It never submits a model prompt. JSON results and stderr logs are retained separately.

`bundle-lazy.verify.ts.txt` is a retained manual post-build verification source, not a dependency of ordinary unit tests on a dist directory. Copy it to `/dev/shm/rlzx-bundle-20261203.test.ts`; then from `packages/core`, run `bun run script/test.ts /dev/shm/rlzx-bundle-20261203.test.ts`. Its absolute paths describe this workspace and must be adjusted on another checkout. It exercises actual bundled task/profile/experience/retrieval/symbol/project-memory paths through the native registry. `bundle-payload.json` measures the resulting native tool definition's UTF-8 bytes, not tokens.

`revision-messages-before-fix.txt` intentionally reproduces a real failure: revision guards stopped writes, but the model-visible errors lost the cause. `revision-messages-after-fix.txt` demonstrates the correction. Final native contract tests also assert the typed `tool.revision-conflict` code. Both flag-on protection and flag-off upstream behavior remain covered.

The cache ablation is offline fixture instrumentation. From `packages/rlzx-harness`, run `bun run script/retrieval-benchmark.ts`. It checks identical real excerpts/hashes between cold and incremental retrieval, including an edit. Timing samples are local observations, not whole-task/model benchmark results. Token savings, task-success gains and superiority to OpenCode remain unmeasured.

`manifest.json` records source/evidence hashes and artifact metadata after final validation. Its own hash is excluded. Archives are read back and their payload checksums verified before delivery; installed Skills, user credentials/config and Session storage are excluded.
