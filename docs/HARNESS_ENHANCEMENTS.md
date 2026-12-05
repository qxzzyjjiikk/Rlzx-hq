# RLZX harness extension 0.1.0

Status: **Completed for the bounded extension; overall intelligence/reliability roadmap Partial**. Installed in `/workspace/rlzx-hq/opencode.json`. Real source-built server loading passed. Real-model coding performance and token savings are **Blocked / unmeasured** pending a fixed connected model and budget.

## Performance update — 2026-11-25

The extension now avoids verification hashing during mapping, overlaps independent Git metadata reads and indexes dependency/history aggregation. Exact outputs and content-based freshness are retained. [Measurements, regression evidence and limits](PERFORMANCE.md) compare the archived preceding RLZX implementation with this version; model-task speed and token savings remain unmeasured.

## What is available

| Capability | Behavior | Status |
| --- | --- | --- |
| Project map | Scoped/paginated Git paths, package summaries, instruction locations and changed files; no source bodies returned. | Completed |
| Declared change impact | Direct package ownership and transitive reverse dependencies, cycle-safe; root build-input changes conservatively affect all discovered packages. | Completed, manifest scope |
| Check discovery | Real npm/Bun/pnpm/Yarn package scripts, with exact command and directory; duplicate typecheck/typecheck:tsc avoided. | Completed, Node projects |
| Verification evidence | Actual native shell exits, background completion and error outcomes; freshness checked against source state. | Completed |
| Recovery signal | Repeated identical foreground failure signatures and inconsistent success/failure history remain visible. No automatic retries added. | Completed |
| Durable state | Native plugin KV, namespaced by canonical workspace hash and session; retrieval after compaction or reconstruction. | Completed |
| Context efficiency | Compact metadata and paging support focused reading; no context/output limit reduction or lossy message removal. | Partial; savings unmeasured |
| Semantic symbol index / full project memory | Not included in this version. | Not Started |
| Proven superiority over upstream | No same-model trials have run. | Blocked |

## Installation and use

Use the pinned repository toolchain, Bun `1.4.4`. From the RLZX source root:

```sh
bun install --filter @rlzx/harness --frozen-lockfile
bun run packages/cli/script/rlzx-harness-setup.ts
```

To enable it for another project chosen through Agents:

```sh
bun run packages/cli/script/rlzx-harness-setup.ts --workspace /absolute/path/to/project
```

This installs a local file-URL package reference in that project's `opencode.json`; keep the RLZX source directory available. Installation is per workspace, not automatic for every folder opened in the UI. It preserves existing model/provider settings and plugin entries. The original config backup is ignored by Git and readable only by its owner on Unix. Setup does not restart a running server; normal native configuration discovery/reload applies. The isolated smoke specifically verifies a newly started location. A packaged, portable all-project installation is a later release gate.

The model receives one additional tool:

```json
{"action":"inspect","path":".","limit":60}
```

Narrow `path` to a relevant directory or request `offset` for another page. Inspection lists AGENTS.md/CLAUDE.md locations; the agent must still read relevant instructions and code with existing tools. Package summaries list script names rather than automatically treating repository script contents as instructions. Declared impact is a starting point for source analysis, not authority to omit required regression checks.

Before relevant verification, call `{"action":"prepare","path":"packages/example"}`. Read the discovered script implementations, then run appropriate supplied command/workdir pairs through the existing shell tool. Multiple prepares on unchanged source retain earlier packages' checks and results. Call `{"action":"report"}` before delivery and after compaction when prior outcomes are needed. The tool never executes a test itself or makes an AI request.

`passed` means every discovered prepared check has observed successful evidence for the unchanged inspected source. `partial` means some checks passed while others remain unrun; it does not prove the whole task. `stale`, `unknown`, `inconsistent`, `running`, `not_run`, `unprepared` and `no_checks_discovered` are not successful verification. A passing command does not prove its test suite is adequate. Report acceptance and untested areas separately.

To disable, remove only the `rlzx-harness` local package entry from that workspace's config. Do not restore the full backup over later user changes. Existing upstream capabilities remain available.

## Validation recorded on 2026-11-24

| Check | Result |
| --- | --- |
| Extension unit contracts | 23 passed, 0 failed; ten-repeat run 230 passed. |
| Native SDK integration | 3 passed, 0 failed; ten-repeat run 30 passed. Includes an actual `bun run check` shell process and source-edit invalidation. |
| Source-built server | Plugin `rlzx.harness` active through production local-package loader; unauthenticated API 401. No model prompt. |
| Setup preservation | Existing free profile/zero price ceilings and plugin preserved; repeat install unchanged; original owner-only backup retained. |
| Official TypeScript | Extension, CLI and Core source/tests checks passed. |
| Existing SDK regression tests | 10 passed, including cancellation and native Promise tool behavior. |
| Extension bundle | Five modules built with SDK/Effect external. |
| Frozen offline filtered install | Passed; existing filtered-graph patch warnings retained. |
| Root lint | Passed, with existing warnings. |
| Canonical `bun run check` | Blocked/non-green: excluded `services/legacy` dependencies `@cloudflare/workers-types` and `@tsconfig/node22` are missing from this filtered installation. No source checks were weakened. |

Raw records and reproducer scripts are in [harness-evidence](harness-evidence/). Unit tests use a small in-memory storage fixture; native integration uses the actual host KV and shell. Neither fabricates AI-task completion.

The local instrumentation inspected 14,320 paths at measurement time and returned 60 paths plus metadata in 16,324 UTF-8 JSON bytes. The complete path-name array alone was 745,849 bytes. The static instruction is 787 UTF-8 bytes, plus the tool definition. These are reproducible payload observations on this dirty worktree, **not** token counts, an equivalent-work upstream comparison, a cache benchmark or measured savings. Exact results/commit/time are in the raw instrumentation log. No inference calls were sent.

## Compatibility, limits and changelog

Version 0.1.0 adds `@rlzx/harness` through OpenCode's public server plugin interface. Runtime Core, Server, Protocol, generated clients, native shell, model adapter settings and permissions are unchanged. The original MIT license and copyright remain. Upstream synchronization should rerun native registry, hook, KV and shell-event contracts before enabling a new version.

Git metadata calls are bounded, read-only argv operations. Paths are canonicalized against the selected workspace; symlink escapes are rejected. Non-Git traversal omits generated directories, stops at 100,000 paths, and flags incomplete snapshots. Content hashing is limited to 8 MiB per file / 64 MiB total; sensitive paths and symlinks cannot produce a complete verification snapshot. Git-backed freshness covers visible changed/untracked files and HEAD, not ignored dependencies, ignored credentials/environment files or external services. The inspector is not a sandbox for arbitrary native shell execution; native permissions remain responsible.

Package graph parsing is limited to 200 manifests, 20 summaries and 40 reported affected packages, with omitted counts/completeness indicators. This version does not compute symbol references or runtime dependency relationships. Test commands whose meaningful output changes from run to run can vary failure signatures; these are signals, not automatic diagnoses.

Evidence hook/storage errors preserve native execution and mark the session's evidence unhealthy; restart/reinitialize and rerun verification rather than trusting missing records. A background process whose exit event was missed across a server restart remains unverified. Same-source failures followed by passes are reported inconsistent until investigated; changing source and preparing again creates a new evidence generation. Record scans are bounded at 2,000 attempts and report incomplete history rather than a false pass. Durable evidence separation does not provide the requested multi-user authentication or workspace process isolation.

The extension is not yet bundled into a rebuilt portable Windows installer. Free-cloud inference remains blocked on an OpenRouter key. Controlled coding/analysis/terminal-task trials, measured API cost and context efficiency, complete semantic indexing, task-budget enforcement and team isolation remain outstanding; see [upgrade plan](ENGINE_UPGRADE_PLAN.md) and [benchmark protocol](BENCHMARK_PLAN.md).

## Prompt overhead and ablation switches

`bun packages/rlzx-harness/script/overhead.ts` reports the static bytes the plugin adds to every request (guidance, tool descriptions, Core-converted input schemas) from the real registered tools; it runs no action and calls no provider. Bytes are not tokens and say nothing about prompt-cache hit rate. Baseline at `74d5153`: guidance 1,534 + description 1,788 + schema 1,343 = 4,665 bytes; guidance + full tool definition 4,726 bytes.

Behavior changes are switchable for ablation. Switches are read once at plugin setup (`1`, `true` or `on` enables; `0`, `false` or `off` disables, in any case; empty or unset means the default; any other value turns that feature off and logs its name), so a change needs a plugin reload.

| Switch | Default | Effect |
| --- | --- | --- |
| `RLZX_LOOP_WARNING` | 1 | Notice after the third identical tool outcome in a row |
| `RLZX_SPLIT_TOOLS` | 1 | Four focused tools (`rlzx_explore`, `rlzx_memory`, `rlzx_verify`, `rlzx_plan`) instead of the single `rlzx` tool |
| `RLZX_COMPACT_GUIDANCE` | 1 | Constant system guidance of at most 600 bytes instead of the original ~1.5 KB; keeps the safety and verification clauses (preserve user edits and permissions, investigate repeated failures, report untested work, re-report after compaction) and drops the per-action usage notes |
| `RLZX_SHAPE_OUTPUT` | 1 | Shrinks the text of completed shell results larger than 8 KiB before the model sees it |
| `RLZX_READ_DEDUP` | 0 | Experimental: replaces a repeated, byte-identical `read` result with a short pointer to the earlier call while that earlier result is verifiably still in context |
| `RLZX_VERIFY_GATE` | 1 | Before a session goes idle after code changes with no passing check, asks the model (a synthetic message, at most twice per user turn) to run the project's checks |
| `RLZX_EDIT_DIAGNOSTICS` | 1 | After a completed `edit`, `write` or `patch` of a `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.mts` or `.cts` file, appends the syntax errors the edit introduced (at most 20) |
| `RLZX_EDIT_SEMANTIC` | 0 | Also appends the type errors the edit introduced, from a warm per-project language service (3 s limit per check) |

**Loop notice moved out of the system prompt.** The notice used to be pushed into `system` on later turns, so the system prompt changed mid-session and invalidated the provider's prompt cache for the whole conversation. It is now appended to the result of the third identical completed call, and `system` carries only the constant guidance. The notice is reported on the third identical outcome and again on every third one after it (sixth, ninth, ...) while the streak continues, so a model that ignored it is told again; a changed outcome or a new user turn starts the count over. The first report is on the third identical outcome (a result with no `content` is compared and annotated through its `output`, as Core would show it). A failed call keeps its original message as the prefix of the notice-bearing error. Code Mode calls are neither counted nor annotated. The signal is computed from the original result before the notice is appended.

**Split tools and compact guidance.** The 20 actions of the single `rlzx` tool are grouped into four tools; each declares only the fields its actions read, and every call still asserts project read permission first. Defaults, bounds, errors and handlers are the original ones (`RLZX_SPLIT_TOOLS=0` registers the original single tool on the same handlers). Guidance always names the tools that are actually registered. A session whose history already contains calls to `rlzx` replays normally; a model that still calls the old name under split tools gets Core's unknown-tool error and must use the new names. Permission policies that name the `rlzx` tool need the new names.

Measured with `script/overhead.ts` (bytes of guidance + complete tool definitions; baseline 4,726):

| Configuration | Guidance | Tool definitions | Total | vs baseline |
| --- | ---: | ---: | ---: | ---: |
| Default (split + compact) | 594 | 3,865 | 4,459 | -267 (-5.6%) |
| `RLZX_SPLIT_TOOLS=0` (single tool, compact) | 567 | 3,192 | 3,759 | -967 (-20.5%) |
| `RLZX_COMPACT_GUIDANCE=0` (split, original guidance) | 1,585 | 3,865 | 5,450 | +724 |
| Both off | 1,534 | 3,192 | 4,726 | 0 |

The saving comes from the compact guidance. Splitting by itself adds 673 bytes of definitions, because each tool repeats its own wrapper and `action` enum. Whether four focused tools help the model choose better is not measured; bytes are not tokens and say nothing about tool-selection accuracy or prompt-cache hit rate.

**Shell output shaping.** For a completed `shell` call whose combined output text is larger than 8 KiB, the harness strips ANSI sequences and collapses runs of identical lines (the line, then `(repeated N times)`, N being the extra repeats). It then keeps the first 40 and the last 80 of the resulting lines (a collapsed run counts as one line), and every line that matches `error|fail|panic|exception|traceback|assert|✗|✘|✖` (case-insensitive) with two lines of context plus its surrounding diagnostic block (bun test source gutter and `Expected`/`Received`, pytest `E`/`>` lines, tsc messages). Dropped ranges become `[RLZX: X lines omitted]`, counted in source lines. It does not shape output when the saving is under 10%, for background or running commands, when the content is not all text, for Code Mode, or when the command starts with a content viewer (`cat`, `head`, `tail`, `sed`, `awk`, `grep`, `rg`, `find`, `ls`, `tree`, `less`, `git diff|show|log|blame|grep`), because there the omitted middle is exactly what the model asked for. That check looks only at the start of the command line, so it is a heuristic. The structured `output`, exit code, `metadata`, `outputPath` and any notice part are left as they were, and verification evidence is recorded from the raw result before shaping.

Limits: Core already truncates the shell preview to 50 KiB / 2000 lines before plugin hooks run, so errors cut earlier by Core cannot be recovered here; when Core saved the full output to a file, the notice part with that path still follows the shaped text. Lines omitted from output that Core did not save are not recoverable by the model. The saving is measured in bytes of text only; it is not a measured token, cost or cache effect. Tests replay realistic failing logs of `bun test`, `go test`, `cargo test`, `pytest` and `tsc` and check that the failing test, its message and the final verdict survive.

**Read dedup (off by default).** When `RLZX_READ_DEDUP=1`, a completed `read` of at least 2 KiB of plain text whose path, offset, limit and exact text equal an earlier read in the same session is replaced, in the text the model sees, by `[RLZX: <path> is unchanged since tool call <id>; the full result is already above in this conversation.]`. The stored `output` and metadata are untouched, and the loop detector still sees the original result.

Why it is only used when safe: a read becomes a possible source only after the `context` hook has seen that call's exact result among the messages about to be sent. Entries whose result is missing (compaction, revert), shortened or rewritten (pruning, another plugin, the loop notice) are dropped at the same point. Equal content is required, so an edited or renamed file never matches, and no filesystem watching is needed. A read in the same step as its source, a read by a Code Mode program and a small read are never deduplicated. State is per session, bounded (256 sessions, 128 entries each) and cleared when the session is deleted; a session evicted from the 256-session bound loses its repair records. A pointer that is already in the history when its source disappears (for example after compaction keeps the newer message) is rewritten in the outgoing messages to say the earlier result is gone and the file should be read again; the repair repeats on each request until the pointer leaves the history, and no new pointers are issued once 128 are outstanding in a session. Tests cover repeat, same-step, compaction, pruning, edit, range change, orphaned pointers, switch off and bounds.

Limits: the check happens when this plugin's context hook runs; a context hook of another plugin that runs later and removes the earlier result could still leave a pointer without its source, which is why the switch is off by default. The effect on tokens, cost or answer quality is not measured.

**Verify gate.** The plugin records the files that completed `edit`, `write` and `patch` calls changed in the current user turn. When the session is about to go idle (`experimental.idle`) it adds a synthetic message naming the project's check commands, if all of these hold: at least one changed file is code (a docs, text, image or data-only change is skipped); the session has no background shell or subagent of its own still running; the latest user message does not ask for no tests or checks (English and Thai phrasings); a check was discovered for the changed file; the verification report is not already a fresh pass; and fewer than two reminders were sent this turn. Preparing the plan at that point means the commands the reminder names are recorded as evidence when the model runs them, so the next idle sees the pass and stays quiet. The gate only adds a message: it never blocks, runs commands or throws, and any failure leaves the session to go idle as it would without it. State is in memory, per session and per user turn, so a server restart forgets pending edits and the gate stays silent rather than guessing. Code Mode calls are not tracked. Tests cover the decision table, the per-turn limit and the real hooks; whether it raises the share of verified tasks is not measured.

**Edit diagnostics.** Core's `edit` and `write` do not attach compiler diagnostics (their LSP step is a TODO), so the plugin adds a narrow version. Before an edit call the plugin records the compiler errors of each changed script file (up to five); after it, it checks the file again and appends only the errors that were not there before, matched by code and message (a moved line is not new; a surplus copy of an old error is). A repository that already has errors therefore never sends the model after problems it did not cause. A file that cannot be read, is over 256 KiB, looks like it holds a credential, or cannot be checked before the edit is left out rather than reported as clean or as all new; a new file starts from no errors. The note is appended after the loop notice, so the loop detector still sees the original result, and a failure anywhere leaves the tool result unchanged. Code Mode calls are not checked.

Syntax errors (`RLZX_EDIT_DIAGNOSTICS`) parse only the edited file's text. Type errors (`RLZX_EDIT_SEMANTIC`, off by default) use one TypeScript language service per `tsconfig.json`, kept warm between edits. The first check of a project builds its program; later checks revisit only what changed. A check that runs past 3 s is cancelled and reports nothing (the built program is kept for the next check). Reads stay inside the project root, plus the compiler's own libraries, and skip credential-like file names, so nothing outside the root is read and the user is never asked a permission question; as a consequence a package opened on its own, with `node_modules` above the root, shows false "cannot find module" errors, which the before/after comparison removes unless the edit adds a new unresolvable import.

Measured with `script/diagnostics-benchmark.ts` (one cold check, then 20 edits to a scratch file; milliseconds, this container):

| Project | Cold | Warm p50 | Warm p95 |
| --- | ---: | ---: | ---: |
| `packages/rlzx-harness` | 1,062 | 10 | 28 |
| `packages/ui` | 1,503 | 18 | 91 |
| `packages/app` | 3,366 | 58 | 325 |

The cold check of `packages/app` is over the 3 s limit, so its first check can be cancelled; later checks fit easily. That is why the switch stays off until it is measured on the machines that matter. Tests cover the before/after comparison, new files, moved lines, other tools and non-script files, the deadline and the real hooks.

**Checks beyond Node.** Verification discovery (`rlzx_verify` `prepare`, and the verify gate) used to understand only `package.json`. It now looks from the changed path up to the project root for the nearest directory with a manifest and offers what that project declares: `pyproject.toml` gives `python -m pytest` (when pytest is mentioned, or `pytest.ini` or `conftest.py` exists) and `ruff check .` (when `[tool.ruff]` exists); `go.mod` gives `go vet ./...` and `go test ./...`; `Cargo.toml` gives `cargo test`, plus `cargo clippy` only when the project configures clippy; a `Makefile` or `justfile` gives `make`/`just` for the targets `lint`, `check` and `test` that actually exist. `package.json` behaves as before. Nothing is run during discovery, and a project with no manifest still offers nothing.

When the plan is prepared after edits (the gate does this; `prepare` uses the session's changed code files), tests that sit beside the changed files are offered first as a check of kind `targeted-tests`: `x.test.*` and `x.spec.*` beside the file or in a `__tests__` folder, `test_x.py`, `x_test.py` or `tests/test_x.py`, and `x_test.go`, which runs as `go test ./<package>` because Go tests run per package. A runner is named only when the project's own configuration shows it: a `test` script containing `bun test`, `vitest` or `jest` (run through the project's package manager), or pytest for Python. Otherwise no targeted command is invented and the full command stays. Files outside the project directory and names with characters a shell would treat specially are never offered, at most ten test files per command. Targeted tests are an extra check, not a replacement: the report is a pass only when every prepared check, the full suite included, has passed. Tests use fixture projects for each ecosystem and compare the discovered commands; no command is executed.

