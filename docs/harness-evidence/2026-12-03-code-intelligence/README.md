# Code intelligence verification — 2026-12-03

Read [the implementation register](../../CODE_INTELLIGENCE_PROGRESS.md) for scope, decisions and remaining main-plan gates. These are offline Linux checks of the actual dirty-tree revisions; no model prompt or paid inference was submitted.

## Final gates

| Gate | Result | Evidence |
| --- | --- | --- |
| Harness | 63 passed / 338 assertions | `compatibility/harness.txt` |
| Native runner, editing, permission, model policy, compaction, Skill, Goal, Job and filesystem contracts | 691 passed / 3169 assertions, 20 files | `compatibility/native-contracts.txt` |
| Build API regression | 2 passed / 25 assertions | `compatibility/build-regression.txt` |
| Official TypeScript | Core and Harness passed | `compatibility/{core,harness}-types.txt` |
| Canonical workspace check | 37/37 tasks passed, 29 cached | `compatibility/workspace-check.txt` |
| Plugin build | 19 JS/WASM outputs, 6252485 bytes, plus manifest/notices | `compatibility/plugin-bundle.txt` |
| Actual bundled lazy paths | 1 passed / 14 assertions | `bundle-lazy-tests.txt` |
| Relocated bundle, original grammar directory unavailable | 1 passed / 14 assertions | `relocated-bundle-tests.txt` |
| Actual compiled CLI + latest bundle | Auth 401/200, embedded Web UI 200, active plugin/runtime flag, real Build discovery | `compiled-bundle-smoke.json` |

Baseline Harness was 58 tests / 276 assertions (`baseline.txt`). The tests added cover real ASTs in six languages, malformed syntax, comments/strings, Unicode exports, bounded/cancelled parsing/indexing, metadata truncation, file changes with restored mtime, rename/delete/prune/clear, SQLite persistence across plugin scope reconstruction, native permission changes after cache warmup and non-hosted workspace placement refusal. No failing test expectation was weakened.

`relative-permission-before.txt` intentionally reproduces a real bug: native relative `dep.ts` deny rules did not match plugin assertions containing only an absolute path. The real native permission service now blocks both relative and absolute deny rules on all four warmed source actions. `relative-permission-after.txt` passes 12 assertions, and the final native contract suite includes this test. `compatibility-before-permission-fix/` retains the earlier intermediate pass and its different source hashes; it cannot certify the corrected source.

`typecheck-initial.txt` retains the initial WASM Node nullability type errors. They were corrected with real null type guards. `relocated-peer-resolution.txt` retains a test-host peer-resolution setup failure; the final relocated test supplies the declared SDK/Effect peers and succeeds without the original grammar directory. Neither failure counts as a pass.

## Reproduction

From the repository root:

```sh
bun run verify:harness docs/harness-evidence/current
```

The existing compatibility runner checks recorded upstream ancestry, hashes actual source/test files before/after and sequentially executes each gate from its owning package. Each stage has a 15-minute / 8 MiB log boundary. It does not predict compatibility with future upstream versions. Git history is required for this ancestry gate; the source ZIP deliberately excludes `.git`.

From `packages/rlzx-harness`, run `bun run script/code-index-benchmark.ts` for the offline six-language cache ablation. `script/memory-storage.ts` is its JSON-cloning Map adapter, not a production database. Production uses the native private KV; native integration tests separately establish actual SQLite persistence.

`bundle-lazy.verify.ts.txt` is retained manual post-build verification code, not an ordinary test dependency on `dist`. Copy it to `/dev/shm/rlzx-code-index-bundle.test.ts`, adjust its absolute imports for another checkout, and run `bun run script/test.ts /dev/shm/rlzx-code-index-bundle.test.ts` from `packages/core`. It executes real task/profile/experience/retrieval/project-memory/symbol/map paths and all four WASM grammars through the native registry. `relocate-verify.py.txt` copies only `bundle-files.json` outputs, supplies host peers and runs the same proof while hiding the original dependency grammar directory in a `try/finally` block. Original assets are restored afterwards.

The compiled CLI is the previously verified 2026-12-03 Linux build with embedded Web UI; this increment changes no Core production code or Protocol. From root, run `python3 script/verify-harness-binary.py --binary PATH_TO_OPENCODE --plugin-path packages/rlzx-harness/dist`. The script uses isolated storage/config/project, a generated test password and an ephemeral loopback port, checks real APIs, and closes only its own server. No provider credentials are inherited and no prompt is sent. The previous CLI build logs are under `../2026-12-03/`; `--skip-web-ui` does not reuse UI and must not be used for a complete distribution.

## Measurements and limits

- `cache-benchmark.json`: 256 actual fixture files in six languages; six alternating cold/restored queries return identical facts. Cold queries read/parse 1536 files total; restored queries read/parse zero. One edit reads/parses one file with 255 unchanged cache hits.
- `actual-repository.json`: the real `packages/core/src/session` scope has 64 eligible files. Cold reads/parses 64 / 638573 bytes; reconstructed lookup has 64 hits and zero content reads/parses, returning the same result page. Observed elapsed time is 1617.6 → 59.6 ms in this scope. `actual-repository-current.json` and its retained `actual-repository.verify.ts.txt` repeat the observation with explicit equality assertions for full results/fingerprints; 64 → 0 reads/parses again, with 610.1 → 32.2 ms observed. Both timing samples remain evidence, not a selected speedup. This is not a complete-project or coding-task benchmark.
- `bundle-payload.json`: the real native tool definition is 3192 UTF-8 bytes. Static guidance is 1534 UTF-8 bytes. More actions increase schema/guidance overhead; neither number is a tokenizer/cost measurement.
- `compiled-bundle-smoke.json`: one isolated startup smoke records elapsed/process CPU/peak RSS. It excludes child processes/inference and provides no controlled performance or quality comparison.
- Common credential files/content, generated files, oversized files and unsupported languages are excluded. Metadata/stat/permission checks still run on hits. Derived fingerprints are not atomic filesystem snapshots; hostile concurrent filesystem writers require stronger sandboxing.
- Selected MIT license notices, exact WASM hashes and pinned package integrity are in `packages/rlzx-harness/resources/tree-sitter/`. The publisher pins core but not every grammar build commit; this is not a reproducible-build attestation. No lifecycle scripts were run. `frozen-lock.txt` validates the new pinned lock without lifecycle execution; pre-existing obsolete patch warnings remain visible.

Exact coding success, tokens/cost per successful task, the main-plan numerical targets and superiority to OpenCode or another harness remain **unmeasured**. Paid model calls/cost: zero.

## Delivery

`delivery.json` records the tested Linux preview and all 32 payloads read back against their checksums. `relocated-compiled-smoke.json` additionally validates the staged compiled server/plugin without adjacent `node_modules`. The initial broad credential-pattern scan matched `sk-` inside CSS `mask-` tables in the Bun binary; `credential-scan-review.json` records the false positives and correction to a token-boundary pattern. The initial failure log is retained; no candidate token values are exposed. This is a heuristic scan, not proof that every possible secret is absent. Source and distribution archives exclude installed project Skills, user config, credentials and Session data. Built-in Core Skill implementation/test fixtures remain source; they are not installed user Skills. The source ZIP materializes internal source asset/type symlinks so extraction retains required files. Archive SHA-256 is external to avoid self-reference. This evidence directory's `manifest.json` excludes its own hash and binds source/evidence revisions to the final tested increment.
