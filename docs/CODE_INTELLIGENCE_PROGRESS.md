# Repository code intelligence continuation — 2026-12-03

Continue the approved Verified Harness plan; do not replace the native loop, Skills, permission model or memory store. The preceding implementation is recorded in `HARNESS_COMPLETION_REGISTER.md`. Paid inference remains zero.

## Acceptance fixed before implementation

1. Preserve selected TS/JS symbol/relationship behavior and size limits, but check canonical per-file native read permission on every request, including cache hits. Exclude common credentials and invalid/changing source using the existing bounded source reader.
2. Reuse the TypeScript compiler for TS/JS facts. Add real Python, Go, Rust and Java declaration/import AST facts through the reviewed pinned Microsoft Tree-sitter WASM package, without executing project code or lifecycle scripts. Load parsers/grammars on demand, release trees/parsers and bound parse/metadata work. Do not label syntax facts as full type resolution, LSP or embeddings.
3. Expose a bounded, Git-aware repository map with source hashes, locations, import edges and explicit unresolved/incomplete coverage. Reuse the native private KV for versioned derived facts; unchanged analysis survives service reconstruction, changes/deletions/renames invalidate entries, and changed permissions cannot expose persisted facts.
4. Bound source/record/output budgets, serialize index mutations, handle cancellation and provide a way to clear derived index data without changing source. Preserve the user's original context, chosen model and native tool/permission behavior.
5. Verify fixtures, malformed syntax, Unicode, native registration/permission denial, restart reuse and real repository indexing. Retain the prior Harness/native/Build regressions, official TypeScript, canonical checks and real post-build lazy parser execution. Record actual source reads/parser runs rather than assuming token or quality wins.

## Audit and dependency decision

The native tree has no LSP client/runtime to extend. Existing `symbols.ts` uses the TypeScript parser; `relations.ts` uses a disk-free selected-file Program/TypeChecker. Their reads currently bypass the newer per-source authorization/credential checks used by retrieval. Extend these paths rather than introduce another agent engine.

`@vscode/tree-sitter-wasm@0.3.1` is the Microsoft-maintained prebuilt package, MIT licensed, approximately 22 MiB unpacked, with no runtime dependencies or install lifecycle. Its manual build/emsdk scripts are not run. Runtime/core and the four selected grammars will be bundled with their license/provenance; no native addon or language-server process is needed. The supplied `cgmanifest.json` pins Tree-sitter core; grammar licensing/provenance is retained separately. Only selected grammar assets are shipped, not the package's other languages.

## Status

- Baseline Harness: 58 tests / 276 assertions, before source changes.
- Implemented real six-language AST facts, a bounded durable repository map, portable lazy parser assets and native canonical/relative per-file authorization. This continuation is not completion of Semantic Search, LSP, Team ACLs, OS quotas or the full main-plan benchmark/release gates.

## Implementation and integration

The architecture stays Native Core/Session/Permission/Tool/KV → public plugin SDK → `@rlzx/harness`. Core production code is unchanged in this increment. Existing Skills, providers, user-selected model, native compaction, runtime controls and Build Center are preserved.

- `rlzx symbols` retains selected-file TS/JS behavior and adds Python, Go, Rust and Java declaration/import nodes. TypeScript's existing compiler remains the TS/JS parser. Tree-sitter is lazy and releases every parser/tree; project code and language interpreters are never executed.
- `rlzx map` uses Git-aware inventory, canonical paths, source fingerprints and versioned private KV facts. Recreating the plugin reuses unchanged facts without reopening source content or parsing again. Permissions are still checked on every request. Edits, renames and deletions invalidate/prune facts. `rlzx clear-index` removes only this workspace's derived index.
- Map search ranks paths, symbol names and import text. Returned dependency edges are explicitly conservative **path candidates**, with unresolved/ambiguous states, coverage and pagination. This is not semantic embeddings, full LSP or type/runtime dependency resolution. Go module resolution, Rust crate roots, aliases and build-specific search paths remain unresolved where applicable.
- TS/JS relationships keep the selected-file, disk-free compiler host. Both symbols and relationships now reuse the bounded credential-aware source reader and perform per-file authorization before data/cache access. Symbol pages cannot mutate cached facts.
- Native internal file policies use location-relative resources. A new real-native-policy test reproduced a bug where absolute-only plugin assertions missed a relative deny. The shared assertion now includes canonical absolute, location absolute and native relative forms; relative and absolute denies both block warmed map/symbols/relationships/retrieval. The failing reproduction is retained. This extends existing native permission enforcement rather than adding another policy engine.
- Host-source plugin setup refuses sandbox/remote `workspaceID` placements before resolving a host path. Native workspace tools remain available there. This prevents a host-path plugin from treating an identically named remote/sandbox path as server data; full remote code-index support is still open.

### Bounds

The selected symbol path retains its 1 MiB file cap; selected TS/JS relationships retain 256 KiB per file / 1 MiB total. Repository indexing uses at most 1024 files per scan page, 8 MiB source reads, a cooperative 10-second deadline, 256 KiB per file and 1024–16384 response bytes. Derived KV facts are bounded to 8 MiB / 4096 records / 64 KiB per record, with explicit truncation. Grammar traversal is bounded to 100,000 nodes / 4096 facts and a 100 ms parser timeout. Queued operations observe cancellation and serialize writes/clear operations. These are application bounds, not hard OS CPU/RAM quotas or an adversarial filesystem sandbox.

## Verification and measurement

The final reproducible gate passes **63 Harness tests / 338 assertions**, **691 native contract tests / 3169 assertions**, **2 Build regressions / 25 assertions**, official Core/Harness TypeScript and **37/37 canonical workspace tasks**. Exact dirty-tree hashes are recorded in [evidence](harness-evidence/2026-12-03-code-intelligence/README.md). It covers Harness tests, 20 native contract test files, Build API regressions, official Core/Harness TypeScript, all canonical workspace checks and the real plugin bundle. Post-build checks execute every lazy parser through the native registry and smoke the actual CLI with embedded Web UI. The distribution is also tested after relocation with the dependency grammar directory temporarily unavailable; it therefore uses shipped WASM assets, rather than accidentally finding source-install assets.

Offline fixture ablation uses 256 actual temporary files in six languages. Across six alternating cold/reconstructed queries, returned facts match; cold indexing makes 1536 source reads and parses, while restored queries make zero of either. Changing one file causes one read/parse and 255 cache hits. Native SQLite reconstruction is separately tested; the benchmark's JSON-cloning Map adapter is not a replacement production database.

A real repository observation scoped to `packages/core/src/session` indexes 64 eligible files (638573 source bytes). The reconstructed query returns the same results with 64 cache hits and zero content reads/parses. Observed local elapsed time is 1617.6 ms cold versus 59.6 ms restored. A later independent reconstruction explicitly asserts identical full results/fingerprints and again observes 64 → 0 reads/parses (610.1 → 32.2 ms). The differing timing samples are retained rather than selecting a preferred speedup. This single scope is not an entire-repository or end-to-end task benchmark. Index metadata/stat checks and permission checks still incur work.

Paid model requests/cost: **zero**. Coding success, exact tokens/cost per successful task, competitor superiority and the main plan's 10-point/30%/20% targets remain unmeasured. Byte/schema overhead is recorded separately; lower repeated I/O does not prove lower model token use.

## Files and decisions

- `packages/rlzx-harness/src/{syntax,typescript,treesitter,wasm.d,code-index}.ts`: shared AST facts, selected lazy grammars, durable index and limits.
- Existing `src/{source,symbols,relations,index}.ts`: bounded reads, native per-file policy checks, action wiring and host-placement guard.
- `src/{syntax,code-index}.test.ts`, native `packages/core/test/plugin/rlzx-harness.test.ts` and its fixture: real file/AST/cache, permission, persisted SQLite and registry coverage.
- Harness `package.json`, root `bun.lock`, `resources/tree-sitter/*`, `script/build.ts`: pinned dependency, selected assets, MIT notices/provenance and exact bundle file list.
- Harness `script/{code-index-benchmark,memory-storage}.ts` and root `script/verify-harness-compatibility.ts`: offline measurements and repeatable regression gate. The storage helper is measurement-only.

The Microsoft package is MIT; original TS parser/code remains in use. Retained upstream grammar licenses are MIT. Package integrity and exact WASM hashes are recorded in `resources/tree-sitter/provenance.json`; the publisher's manifest pins Tree-sitter core but not every grammar build commit. This is not a reproducible-build/supply-chain attestation. No external harness engine was copied and no new agent loop/database was created.

## Open gates and continuation

The repository map narrows P1's gap but does not finish full semantic/LSP retrieval. Remaining main-plan work includes evaluated semantic retrieval, reviewed experience/Skill promotion, team identity/ACL/control plane and cross-process write isolation, hard resource/task-cost enforcement, hard-crash side-effect recovery, production installers/signing and controlled same-model quality/token benchmarks. The current zero-inference boundary blocks paid comparisons; do not replace evidence with claims.

Continue from this implementation and [the preceding register](HARNESS_COMPLETION_REGISTER.md). Do not overwrite old evidence: earlier hashes describe earlier source snapshots. Source ZIP and Linux preview are updated after final verification, exclude installed Skills/private runtime data, and carry per-file checksums. The ZIP excludes Git history; the ancestry-based gate requires the original checkout.


## Current distribution

The updated Linux x64 development preview is [RLZX-Harness-linux-x64-preview-2026-12-03.tar.gz](/workspace/RLZX-Harness-linux-x64-preview-2026-12-03.tar.gz), 139581893 bytes, SHA-256 `507bcd6b893a7fd61e8a8ead9dfbcce72d76829adabe0906fef60d6660aa79c1`. It contains the real compiled CLI/Web UI, exact current plugin chunks, all five selected WASM assets, MIT notices/provenance and Thai setup instructions. All 32 payloads and the internal manifest were read back and verified. An isolated smoke from the relocated staging tree passes without adjacent `node_modules`; it does not rely on the source checkout's package peers. It does not overwrite an installed desktop app.

The current [source ZIP](/workspace/RLZX-HQ-source-2026-12-03.zip) is separately rebuilt from tracked and eligible untracked source with an internal per-file manifest. Its external `.manifest.json` / `.zip.sha256` sidecars record the archive hash without a circular self-reference. Installed project Skills, user config, credentials, Session data, dependencies and build/cache directories are excluded; internal source symlinks are materialized and tracked fixture credentials retained as test data. Download artifacts remain on persistent `/workspace`, rather than pointing to RAM-only files.
