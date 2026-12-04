# RLZX HQ progress and session handoff

## 2026-12-03 — verified Build/Release development skill

Created project-local `rlzx-build-release-engineering` as a 413-word reference with an on-demand native source map. A fresh-context baseline proposed an existing CLI output directory that the builder would remove; the guided run uses a fresh owned parent and new output child. Separate variation cases correctly identify current Rust artifact limits and the limitation of equal endpoint source snapshots. Native config discovery, parsing, lazy content and permission filtering pass alongside existing Skill contracts: 31 tests / 96 assertions. Evidence is in `/workspace/rlzx-build-skill-evidence-2026-12-03/verification.json`; the guide is `.opencode/skills/rlzx-build-release-engineering/SKILL.md`. This adds a development reference, not Cargo support, OS quotas or a production release. No application/runtime code, selected provider/model, permissions or paid inference changed. Existing source downloads remain unchanged and exclude installed personal Skills.

## 2026-12-03 — multi-language durable code intelligence

Extended existing Harness source intelligence with real TS/JS, Python, Go, Rust and Java AST facts, a Git-aware native-KV repository map, bounded incremental indexing and portable lazy WASM assets. Fixed a reproduced native relative-path permission mismatch; cached facts recheck file policies. Host-source plugin setup now refuses non-hosted workspace placements. [Implementation and evidence](CODE_INTELLIGENCE_PROGRESS.md) record exact scope, regression checks, source-read/parse ablation, real repository observation, dependency licenses and remaining gates. No paid inference or claimed token/quality advantage.

## 2026-12-03 — task/budget/experience and native revision guards

Extended the current Harness with declared-task assessment, native model capability projection, current-user-turn response budgets and a source/evidence-linked pending experience inbox. Opt-in native write/edit/patch now refuse changed revisions after approval and preserve later user edits; the canonical model-visible error is `tool.revision-conflict`. The reproducible offline compatibility gate passes 58 Harness tests, 687 native contract tests, 2 Build API regressions, official Core/Harness TypeScript and all 37 canonical workspace tasks. Real bundle lazy paths and the rebuilt Linux CLI/Web authentication/plugin checks pass. [Current completion register](HARNESS_COMPLETION_REGISTER.md) records implementation, actual CPU/RAM/startup samples, retained failed reproductions, package evidence and unfinished P0–P6 gates. No paid inference or claimed coding/token advantage.

## 2026-12-02 — Harness runtime/context preview

Implemented native no-progress control and cancellable four-tool fan-out, bounded incremental repository retrieval, source-linked project memory, native Skill ranking and a content-free Session inspector. Existing model/provider, permissions, compaction, retry, subagents and Skill loaders remain in place. Activated this checkout without changing its model or budgets. The Linux CLI with embedded web UI and a separately bundled Harness plugin pass real authenticated server/activation checks; bundle lazy paths execute through the native registry. A persistent preview archive has been verified against every payload checksum. See [current Harness register](HARNESS_RUNTIME_PROGRESS.md) for exact tests, offline cache measurements, remaining gates and source hashes. This is not the full Ultimate Harness/production release; the main plan's live-model targets remain unmeasured.

## 2026-12-02 — real Build Center

Added a built-in Build Center connected through the generated client and experimental API to the native Shell service. It discovers package scripts, requires review and Session shell permission, runs/cancels real processes, drains paged logs, persists source-linked history, and captures fresh artifacts with checksum-verified downloads. Six focused Build tests pass (37 assertions); the existing Harness regression passes 42 tests. Production web/PWA and the canonical 37-task check pass. Real-browser checks cover desktop, touch mobile, long logs, reload history and exact download bytes. Graceful server restart retains history/artifacts and does not replay interrupted commands. This is a verified first increment; the full Ultimate Harness and installer release remain incomplete. See the [current register](VERIFIED_HARNESS_PROGRESS.md) and [retained evidence](ide-evidence/2026-12-02/README.md) for limits, source hashes, disk constraints and next work.

## 2026-12-01 — real workspace editor

Partial Agentic IDE implementation: existing tabs now load Monaco on desktop and CodeMirror on touch, with Save/Auto Save, undo/redo, find/replace, persistent drafts and conflict recovery. Generated document APIs use confined UTF-8 reads, SHA-256 revisions, serialized cooperating saves and staged replacement. Browser tests exercise real document HTTP/filesystem behavior. Team isolation, full LSP, multi-agent management and other release gates remain open. See [implementation register](AGENTIC_IDE_IMPLEMENTATION.md) for evidence and limitations.

## 2026-11-28 — session memory before wider harness work

Added `rlzx remember`, `recall`, `forget` and `clear-memory` through the existing plugin and persistent OpenCode KV. Up to 64 notes of 2 KiB each are isolated by workspace and session; duplicate notes reuse an ID. Notes survive a new memory instance and remain available after context compaction without adding note bodies to every request. Common credential patterns are rejected, note bodies are not logged, and native `session.deleted` events request cleanup. Focused unit tests cover persistence across instances, isolation, limits, concurrent adds, deletion and input rejection; native plugin integration exercises the actions. [Memory behavior and limits](MEMORY.md).

**Compaction frequency is unchanged.** The selected model still has a finite context window, and this increment has no live-model measurement of fewer compactions or improved recall accuracy. Notes are agent-authored and explicitly marked unverified. Team-wide and cross-session memory remain blocked on member identity and access control.

## 2026-11-28 — bounded diagnostic serialization and syntax-cache isolation

The repeated-tool diagnostic used to serialize an entire structured tool result before checking its 128 KiB limit. A regression with 200,000 array elements proved it visited the unused tail before the fix. It now stops JSON traversal when a conservative byte budget is reached; oversized results still skip the diagnostic, and native tools keep executing. The 1 KiB observation benchmark after the change measured 0.0038 ms median / 0.0277 ms P95 over 1,000 calls ([samples](full-spectrum-evidence/loop-benchmark-bounded.json)). A separate cold 20-call, 200,000-element run fell from 397 ms before to 111 ms immediately after the fix; a later five-run post-change median was 21 ms. These are local observations with different warm-up conditions, not a controlled end-to-end speedup.

`rlzx symbols` also no longer exposes references to cached syntax objects in returned pages. A regression first reproduced caller mutation poisoning and then passed after copying the paginated entries and nested name arrays. Harness unit tests pass 40/40 (141 assertions), including both regressions; TypeScript compiler passes. The existing OpenCode execution, provider and permission behavior is unchanged.

## 2026-11-28 — measured path-only pagination

Added `rlzx paths` using the existing workspace-scoped inventory for later file-list pages. It preserves `inspect` for the initial package, change and impact summary. On this 14,555-path checkout, 20 alternating measured calls after two warm-ups at offset 60/limit 60 returned identical paths and totals. `inspect` measured 64.66 ms median / 105.31 ms P95 and 15,887 JSON bytes; `paths` measured 31.54 ms median / 47.50 ms P95 and 2,320 bytes. [Raw samples and method](full-spectrum-evidence/path-benchmark.json) are generated by `packages/rlzx-harness/script/path-benchmark.ts`. This is a local read-only page measurement, not measured token savings or whole-task speed. Security regression checks symlink scope escapes for both actions; focused harness and native plugin tests pass. Remaining full-spectrum work and live-model comparison are open.

## 2026-11-28 — repeated-tool-outcome diagnostic

Added `packages/rlzx-harness/src/loop.ts` through native tool and session hooks. When a session receives the same tool input and output three times consecutively, the next model context contains a generic instruction to inspect evidence and change approach. The detector is per workspace/plugin instance and session, retains only hashes and call IDs, caps at 256 sessions and skips outputs above 128 KiB. A new user message clears an old streak. It neither blocks native tool execution nor changes permissions or the user-selected model. Unit tests cover identical outcomes, changed results, duplicate hook events, session isolation, large outputs and eviction; native plugin integration covers warning delivery and reset. A 1 KiB result benchmark measured 0.0042 ms median / 0.0471 ms P95 per observation (1,000 calls); [raw samples](full-spectrum-evidence/loop-benchmark.json).

This is a no-progress signal, not a proof of universal loop prevention. OpenCode's existing model retry and agent step allowance remain the actual bounded execution controls where configured. No improvement in end-to-end task completion, tokens or CPU has been established.

## 2026-11-28 — measured relationship-cache upgrade

The existing OpenCode codebase already has session history, home memory, shared cache, bounded model retry, skill discovery/loading, snapshots and session restart handling. This increment did not duplicate them. It added an eight-scope LRU to `rlzx relations`, capped at 512 KiB of serialized relationships per entry, with content hashes checked on every request and an observable `cacheHit`. Unit tests cover unchanged reuse, restored-mtime edits, caller mutation isolation, eviction, parallel requests and independent cancellation; native plugin integration confirms reuse. A 100-iteration paired local fixture measured 4.0801 ms median cold versus 0.1250 ms cached (32.6× for this lookup only). Raw samples: [relationship cache benchmark](full-spectrum-evidence/relations-benchmark-cache.json).

**Status: Partial.** The cache reduces repeated TypeScript analysis; it still reads selected files to prove freshness. It does not demonstrate lower token use, faster whole tasks or better model quality. Multi-user long-term memory, automatic model/skill routing, cross-tool loop detection, wider checkpoint policy, cross-process coalescing and competitor benchmarks still require scoped design and acceptance tests. Disk space on this executor remains around 15 MiB, so use RAM-backed logs/build outputs.

## 2026-11-28 — scoped code relationships and Linux lifecycle repair

Status: **Partial overall**. The `rlzx relations` action now resolves named/default imports to definitions and references within at most 17 explicitly selected TypeScript/JavaScript files (1 MiB total, 256 KiB each). Its in-memory TypeScript compiler host cannot read an unselected dependency. Workspace symlink escapes, cancellation, edits with restored mtime, missing definitions and pagination have focused coverage. Package aliases, namespace/dynamic imports, a persistent repository index, type libraries and non-TS/JS adapters remain open.

The full Linux Core suite passed 8,047/8,075 tests (28 skipped), CLI 432/441 (9 skipped), and Server 165/166 (1 skipped). MCP stdio now kills a still-running process group after its wrapper exits. The local service lifecycle recognizes an exited process left as a Linux zombie by a container lacking an init reaper; tests distinguish this from a live process. The root canonical check passed 37/37 tasks. Exact commands and scope are in [test report](../TEST_REPORT.md); raw microbenchmark samples are in [benchmark evidence](full-spectrum-evidence/relations-benchmark.json).

App unit and Bun browser-condition suites, Session UI, and shared UI also passed in this Linux checkout; see the test report for counts. Web/PWA and Desktop source bundles passed with RAM-backed outputs. Electron's development binary is absent and the overlay has about 15 MiB free, so Desktop tests/installers and real browser/mobile interaction remain unverified here.

The complete full-spectrum directive is **not completed**. Team authentication/isolation, large-scale semantic indexing, other language adapters, multi-agent comparative evidence, live-model token/success benchmarks, Windows packaging and real mobile/browser acceptance remain open. Continue from [coverage and gates](FULL_SPECTRUM_PLAN.md) without treating this Linux check as a release certification.

## Latest update — selected-file code intelligence (2026-11-28)

Continued Phase 2 through the existing `@rlzx/harness` plugin. Added `rlzx symbols` for a selected TypeScript/JavaScript file: top-level declarations, import/export syntax, line numbers, bounded pagination and a 128-entry content-hash parse cache. The TypeScript parser loads only when this action is requested. Equal-sized edits with restored mtime invalidate the result; outside-workspace and unsupported/oversized files are rejected. Output states `syntactic-only` and does not claim cross-file resolution, type relationships or support for Python/Rust/C/Go/Java. The package now declares TypeScript as a runtime dependency, using the existing catalog version. Focused unit/integration/root checks are in [TEST_REPORT](../TEST_REPORT.md). Full-spectrum milestones remain Partial/Not Started as shown in [the coverage register](FULL_SPECTRUM_PLAN.md).

## Latest update — full-spectrum Phase 1 (2026-11-28)

The current full-spectrum directive is active. Coverage and dependency-ordered gates are recorded in [FULL_SPECTRUM_PLAN](FULL_SPECTRUM_PLAN.md); it supersedes the earlier V1 prohibition on new multi-agent work, while retaining the requirement for comparative evidence before enabling orchestration. Phase 1 is Partial, subsequent new engines are not presented as completed.

Reproduced missing declared dependencies in this checkout; frozen installation added 261 packages and canonical root check passed 37/37 tasks with no cache hits. Harness baseline was 24 tests. FS-001 reproduced three false verification passes when source differed at command start/end/background completion and was later restored. Added execution-boundary fingerprints, immutable terminal replay handling, and v2 generation migration. See root [test report](../TEST_REPORT.md), [benchmark](../BENCHMARK_RESULTS.md), [security review](../SECURITY_REVIEW.md), [migration](FULL_SPECTRUM_MIGRATION.md), and portable evidence in `full-spectrum-evidence/`. No live-model benchmark was run. Remaining full suites, Windows, team isolation and broader engines remain open.

Final gates: 28 harness tests (69 assertions); ten repetitions passed 280/280; native plugin/shell integration passed 3/3; official harness compiler passed; final root check passed 37/37 (36 cached). Default Web build passed with service worker; alternate-output attempt failed because the PWA helper remains tied to default dist and is recorded without hiding that failed attempt. Offline execution-hook measurement shows approximately 8.66 ms added median overhead in a 51-file fixture, not an acceleration. New preparations invalidate v1 evidence. Next session: preserve user changes, read this register and current root reports, then finish remaining Phase 1 gates before claiming broader engines complete.

## Latest update — P0 dependency and root-check repair (2026-11-27)

The user requested implementation of the architecture repair plan, with P0 before new intelligence features. A separate full frozen-lock installation in `/dev/shm/rlzx-p0-install` completed on Linux (1,586 packages; no lockfile change). This showed that previously missing `@cloudflare/workers-types`, `@tsconfig/node22`, and `@happy-dom/global-registrator` are declared correctly and were absent only from the existing filtered installation. The full install exposed a real source check failure: the GUI plugin icon union omitted the UI's `book-open` icon. Ran the existing `packages/plugin` generator; `packages/plugin/src/gui/icon-name.ts` gained one name. Canonical `bun run check` then passed **37/37 tasks**, exit 0, with no cache hits in the isolated copy. Evidence: `/workspace/rlzx-evidence/p0-isolated-root-check*.json` and `.log`.

The root `bun run typecheck:tsc` with three concurrent packages was killed with exit 137 in the 8 GiB memory cgroup; cgroup `oom_kill` increased. `packages/app` official compiler passed alone and the sequential whole-workspace compiler passed **35/35**. A fresh Web build passed. A CLI build exposed a missing ignored `.cache` directory; `packages/cli/script/build.ts` now creates it, and exact Linux x64 baseline CLI build with embedded Web UI passed. The one-shot Desktop build was OOM-killed after copying that CLI; after releasing scratch build outputs, Electron renderer and main/preload syntax verification passed in stages. Full package tests, a one-shot Desktop build on a sufficiently provisioned runner and Windows packaging remain open. Team authentication/isolation remains a blocking P0 feature gap; do not deploy owner-mode service as a team service. No model benchmark or paid model call was made. Raw P0 logs are archived in [portable evidence](evidence/rlzx-p0-2026-11-27.tar.gz). Root reports: [audit](../RLZX-HQ-AUDIT.md), [architecture](../RLZX-HQ-ARCHITECTURE.md), [repair](../RLZX-HQ-REPAIR-REPORT.md), [benchmark](../RLZX-HQ-BENCHMARK.md).

## Latest update — reasoning activity sheet

Added the user-requested thinking-duration/details sheet in both shared timeline renderers, with mobile bottom placement and desktop dialog layout. Provider text/timestamps remain authoritative; missing details/time are not fabricated, and full/inline reasoning is retained. See [REASONING_ACTIVITY.md](REASONING_ACTIVITY.md) for tests, previews and delivery limits. Root monorepo type checks and headed performance verification retain the documented environment limitations. No model calls or backend restart were performed.

## Latest update — measured extension performance

Implemented and verified faster project mapping, declared impact and evidence aggregation without changing model/context budgets, permissions, guidance or verification truth. The final offline comparison on this checkout measured the root map at **175.53 → 55.61 ms (3.16× component ratio)**, with Git calls **6 → 3**, and identical returned data. Fixture maps, impact and synthetic history measurements are in [PERFORMANCE.md](PERFORMANCE.md); these are not whole-task or upstream-superiority claims. Token/API usage has not been measured; no model call was sent.

24 unit contracts passed ten repeats (240), native SDK integration passed three cases plus ten repeats (30), official extension types, root lint and extension bundling passed. Canonical root check still fails on excluded service dependencies. All raw evidence and exact pre-change modules are retained. No existing application/backend was restarted; the environment had already restarted and removed prior `/dev/shm` live state. Updated-source delivery is separate from a live product or packaged Windows update.

## Latest update — shared RLZX navigation and settings

The user clarified that the Desktop app and Web should share a Claude/ChatGPT-inspired navigation experience with an explicit Settings button. The shared app now has a permanent desktop sidebar Settings button independent of project-navigation experiments, a branded phone header and left drawer, and a 12-category mobile settings chooser. The actual existing settings screens, routes, search, provider controls and tool/workspace actions remain wired to their native implementation. See [navigation redesign](NAVIGATION_REDESIGN.md) for files, screenshots and evidence.

Web build, focused tests (21), official app TypeScript, root lint and real authenticated browser navigation passed. The Electron main/preload/shared renderer source build also passed after an initial memory-pressure failure and retry. This is not a packaged Windows release; limitations are recorded in the navigation report. The canonical root check remains blocked by missing dependencies in excluded monorepo services; it has not been marked green. No model prompt was sent.

The same public route now forwards to a separate UI proxy on loopback 4173, which serves the new Web build and forwards native API/auth/streaming to the unchanged backend PID 56730 on 4096. The new owned tunnel forwarder is PID 61998; the UI proxy is PID 59243. Only the tunnel forwarder was switched; the app/backend was not restarted. Public verification confirmed latest HTML bytes, API 401 without credentials and 200 with credentials, using verified TLS. Existing browser sign-in cookies remain usable. The base URL is a temporary environment preview, not a production deployment. Do not repeatedly issue expired five-minute pairing links; use the base URL after sign-in, and keep private access/tunnel files out of deliveries.

## Live preview — running through native Remote Access

Historical initial tunnel setup forwarded the native OpenTunnel route directly to the authenticated backend. It was superseded by the UI-proxy routing described above. Runtime secrets remain under `/dev/shm/rlzx-live-runtime`; never publish identity/token/key files. The preview remains temporary and depends on the environment and its processes. No provider inference request was made; the selected free OpenRouter profile needs the owner's provider connection.

### Earlier platform preview limitation (resolved through the native remote-access alternative)

At the user's request, started the latest source-built RLZX server on `0.0.0.0:4096` (PID 56730) without restarting any existing service. Runtime state is isolated under `/dev/shm/rlzx-live-runtime`; its access record is owner-readable only and must not be published. HTML serves RLZX HQ, authenticated `/api/info` returns 200 and unauthenticated API access returns 401. See `/workspace/rlzx-live-status.json` for non-secret status.

The selected Cloud environment currently advertises only an SSH portal on port 22, with no HTTP preview or available forwarding tool. A user-accessible URL is **Blocked** until the owner adds HTTP Preview port **4096** in Edit Environment and applies it to this chat. Do not present the environment's localhost/private IP as the user's link. After the HTTP portal appears, use its exact returned URL, verify the running service and create a fresh short-lived pairing link for the owner. Do not stop/restart the live preview simply to get a URL, and never publish its native password or bypass authentication.

## Latest feature — server URLs and phone sign-in

Added the requested **Server / เซิร์ฟเวอร์** button to the desktop sidebar and mobile top bar. It reads actual current/advertised server addresses through the authenticated native SDK, distinguishes loopback from network addresses, copies/opens URLs and creates explicit short-lived single-use browser sign-in links using existing pairing. Requests are bounded, errors retryable and stale callbacks ignored; clipboard fallback supports HTTP LAN origins. No running service, bind address, firewall or authentication policy was changed.

Validation passed: 11 new state/URL tests plus 7 existing pairing regressions, application official TypeScript, root lint, Web build and Linux x64 CLI build with the current embedded Web UI. A real authenticated-backend browser smoke passed local/network selection, clipboard, cookie sign-in in a new browser, 401 for a spent code, retry, 390px mobile layout and Thai mobile labels; no page errors or AI requests. Physical-phone networking and a packaged Windows release remain unverified. [Usage, implementation and raw evidence](SERVER_ACCESS.md) explain how to choose a mobile-reachable address and preserve the distinction between source builds and production deployment.

## Latest presentation update — terminal window lights

Added the user's requested red/amber/green ornaments and a compact RLZX HQ header to the actual shared expanded terminal output component, with a rounded frame, theme-aware gradient and restrained glow. It applies across desktop/mobile and both timeline presentations. Nine existing shell browser tests passed; dark/light production component previews passed at 390px mobile width and 1100px desktop width, with no page errors. The dots are decoration, not fake close/minimize controls or a fabricated online state. Backend and harness configuration are unchanged. [Source, previews and validation](TERMINAL_STYLE.md) record the environment's blocked headed performance comparison and initial resource-pressure failures.

## Current follow-on work — coding harness upgrade

Implemented `@rlzx/harness` 0.1.0 as an opt-in public-SDK server extension. It adds scoped/paginated repository maps, conservative declared dependency impact, real package check discovery and durable verification evidence observed from native shell hooks/events. Source edits invalidate prior success; missing, interrupted, inconsistent or incomplete results cannot become a pass. Repeated failure signatures remain visible without adding an automatic retry loop. Existing planning, goals, compaction, providers, tools and permissions remain in use. No model downgrade, context/output reduction or paid fallback was introduced.

Installed additively in this checkout's ignored `opencode.json`, preserving the existing free-cloud model and zero price ceilings. Setup supports `--workspace /path` for other project folders, is idempotent, and preserves an owner-only original backup. It is not yet automatically bundled/enabled for every Agents folder or a portable desktop release. A real isolated source-built server reported `rlzx.harness` active and rejected unauthenticated API access with 401. No running user server was restarted.

Validation: 23 unit tests and 3 native integration tests passed; ten-repeat runs passed 230 and 30 cases respectively. Integration runs an actual native shell process and checks that later source changes invalidate its result. Ten existing SDK regression cases passed. Extension, CLI and Core source/tests official TypeScript, root lint, extension bundling and frozen offline filtered installation passed. Canonical root `bun run check` remains non-green: excluded `services/legacy` lacks `@cloudflare/workers-types` and `@tsconfig/node22` in this filtered install. No failing check was weakened. Raw evidence and reproducers: [harness-evidence](harness-evidence/).

Offline metadata instrumentation returned 60 paths plus summaries in 16,324 bytes from 14,320 indexed paths at measurement time. This is a local payload observation, not measured token savings or an upstream AI-task comparison. No model requests or API spend occurred. Actual coding-quality/cost A/B is **Blocked** pending a fixed connected model and budget; the existing free router's variable model selection cannot satisfy same-model controls. Full semantic indexing, task-budget enforcement, team isolation and a bundled desktop release remain outstanding. See [implementation and use](HARNESS_ENHANCEMENTS.md), [upgrade plan](ENGINE_UPGRADE_PLAN.md) and [benchmark protocol](BENCHMARK_PLAN.md).

The user requested stronger capabilities only and consultation before a change that could weaken them. Preserve that requirement across sessions. The user subsequently authorized unlimited dollar spend for benchmarking, with finite task resource bounds; actual provider/model configuration is still pending. Do not reduce reasoning/context/tool capability or route project data to an unselected provider.

## Earlier follow-on work — RLZX interface

Prepared the hosted free-model profile requested by the user. `config/rlzx-free-cloud.json` selects OpenRouter's live-verified `openrouter/free` router through the existing native adapter. The setup script validates zero published prompt/completion prices and tool support before generating/installing it; a local ignored `opencode.json` now selects it for this checkout. Model-level routing price ceilings are zero, with no configured paid-model fallback. CLI TypeScript, root lint and an authenticated engine configuration smoke passed. **Activation is blocked on the user's OpenRouter API key**: the isolated engine advertises zero authenticated OpenRouter models without it, and no inference request has been submitted. See [free cloud setup](FREE_CLOUD_MODELS.md).

Implemented semantic activity glyphs and CSS motion for file reads (book), commands (terminal), reasoning (brain), and searches (magnifier), in both timeline presentations and grouped file reads. Motion derives from existing streaming/running state; completed/error/pending rows stay static. OS and in-app reduced-motion settings stop animation. The Session UI suite passed 687 tests (2 existing skips), 28 focused component checks passed, application TypeScript and root lint passed, and Web/Electron source builds passed. [Activity icon delivery](ACTIVITY_ICONS.md) records evidence, a clearly labelled component-state animation preview, and the blocked headed performance benchmark.

Added separate MCP, Tools, Skills and Agents entries to the left sidebar at the user's request. Tools opens the existing command search; MCP and Skills open their actual Extensions tabs. Agents opens the existing platform-aware directory picker, then registers the chosen directory and opens a draft in that exact workspace. The authenticated browser smoke passed button navigation, picker cancellation and real folder selection with zero model prompts and zero page errors. App TypeScript, root lint and web build passed. See [sidebar controls](SIDEBAR_CONTROLS.md) for the current evidence and native acceptance limits.

The user supplied the RLZX HQ app icon. It now replaces the R monogram in the shared UI, web/PWA and all desktop channel asset sets. Original JPEG is preserved exactly; format generation and 158 decoded-asset checks are documented in [app icon](APP_ICON.md). Installer/platform visual acceptance remains pending. The desktop's bundled CLI is the preceding reading build; rebuild it before distributing a combined release.

The user then supplied a mobile screenshot and requested its font/UI direction. Reading typography now uses self-hosted Source Serif 4 + Noto Serif Thai, with licensed pinned sources, larger response text, framed tables and a rounder mobile composer. Explicit font preferences and code/terminal fonts are retained. The shared Desktop renderer preload identity/icons were also aligned with RLZX HQ. The refinement passes 3,255 app tests, application TypeScript, root lint, Web/CLI and Electron source builds, plus HTTP font-byte verification. Current verification is appended to [UI implementation](UI_IMPLEMENTATION.md); the earlier UI runs below remain historical evidence.

The user subsequently authorized implementing the Claude-inspired RLZX HQ interface for computers and mobile. The shared app now contains RLZX branding, an independent light/dark theme, a sidebar default, actual settings shortcuts, a welcome/composer layout, prompt starters and original PWA icons. [UI implementation](UI_IMPLEMENTATION.md) separates completed code/build checks from pending real-browser and Windows acceptance. Web/CLI and Electron source builds, app TypeScript, root lint, 3,254 app tests, 17 theme tests, eight icon tests and the authenticated engine/UI smoke passed. Visual browser/device acceptance and Windows installation are pending. Phase Zero's baseline evidence below is an archived snapshot; its assertion that runtime source was unchanged applies to that earlier phase, not the current UI working tree.

Archived baseline scope: **Phase Zero — Source Code Intelligence**. Upstream `2.4.1` at `f25b09005e1b1559146e1bd164284c6ec8599959`; branch `rlzx-hq`, worktree `/workspace/rlzx-hq`.

Overall: **Partial**. The requested seven documents and portable evidence are complete; the upstream validation gate is not green because full installation/checks, lifecycle tests and Windows validation have remaining limitations. No later-phase product completion is implied.

## Status

| Deliverable | Status | Evidence / next gate |
| --- | --- | --- |
| Pinned local RLZX source worktree | Completed | Recorded source identity, separate worktree; original checkout retained. |
| Architecture and upstream analysis | Completed / Partial | [Architecture](ARCHITECTURE.md) complete; [source-build baseline](UPSTREAM_ANALYSIS.md) reports actual partial/blocked checks. |
| Feature inventory and technical debt register | Completed | [Classification](FEATURE_INVENTORY.md), [risk register](TECHNICAL_DEBT.md). |
| Development and benchmark plans | Completed | [Milestones](DEVELOPMENT_PLAN.md), [benchmark protocol](BENCHMARK_PLAN.md). |
| Full-monorepo installation/check baseline | Blocked | Initial install hit ENOSPC; filtered product graph used. Repeat on larger provisioned runner. |
| Product source-build/test baseline | Partial | Exact outcomes and failure causes are listed in [analysis](UPSTREAM_ANALYSIS.md) and evidence. |
| Linux Web, CLI and Electron source bundle | Completed | Successful recorded builds. Desktop bundled CLI SHA-256 equals the locally built CLI. No packaged installer or GUI-interaction claim. |
| Product official TypeScript checks | Completed | Seven packages passed the initial targeted check; app and desktop subsequently passed individual sequential checks. Root monorepo check remains non-green. |
| Real source-built server smoke | Completed | API without credentials 401; with credentials 200; embedded HTML 200; SSE connected event. No model prompt submitted. |
| RLZX branding/design implementation | Not Started | Existing upstream UI retained. Phase 2 follows baseline/foundation gate. |
| RLZX Web application / responsive mobile UI | Not Started | Upstream Web build evidence is not an RLZX product deliverable. |
| RLZX Windows Desktop build | Blocked | Windows runner required; branding implementation also Not Started. |
| RLZX functional engine enhancements | Not Started | Existing OpenCode runtime preserved; no new engine feature claimed. |
| RLZX provider profiles/configuration | Not Started | Existing provider system analyzed; no provider credentials configured here. |
| RLZX automated regression tests | Not Started | Upstream baseline tests executed; no RLZX behavior introduced in P0. |
| Comparative benchmark results | Blocked | Provider/model, credentials and total API budget unspecified. |
| Team authentication/isolation/concurrent editing | Not Started | Shared-file simultaneous work selected; source locks alone are insufficient evidence. |
| Deployment config and installation/user guides | Not Started | Phase 8; do not deploy current backend as a team service. |
| RLZX changelog and upstream compatibility guide | Not Started | Full guides accompany first source changes; P0 delta and compatibility notes are below. |
| Known issues | Completed (initial register) | [Technical debt/risks](TECHNICAL_DEBT.md) plus actual baseline failures in [analysis](UPSTREAM_ANALYSIS.md). |

## Decisions retained from the user

- OpenCode remains the engine; preserve its capabilities and license. OpenChamber is not the foundation of this fork.
- Desktop release priority is **Windows**.
- Members use **shared project files and simultaneous work**, not a separate checkout per member as the user-facing workspace model.
- Private sessions, credentials, memory and per-user settings remain isolated even when source files are shared by authorized project members.
- No new Agent Team in V1. No paid benchmark until a model/provider and a real spend ceiling are supplied.
- RLZX HQ / RLZX TEAM, premium minimal identity; supplied dark palette, both themes, Claude-inspired clarity without Claude branding/assets.

## Phase Zero delta and compatibility

Only documentation/evidence is added to the upstream source tree. No runtime, frontend, provider, permission or generated client implementation is intentionally changed. No public APIs or database migrations are added. New Bun/dependency/build artifacts are development setup, not product features. No upstream tests were weakened, skipped by editing their source, or replaced with fake product functionality.

The recorded SHA is the compatibility baseline. A future upstream sync must rerun import-boundary, generated-client, session/compaction, permission/tool/file, provider, Web and Desktop checks. Keep the package dependency direction documented in [ARCHITECTURE](ARCHITECTURE.md) and preserve upstream notices.

## Resume instructions

Latest active work (2026-12-02): [Verified Harness + Build Center progress](VERIFIED_HARNESS_PROGRESS.md). Its scoped checks and limitations supersede historical baseline statements below only where explicitly stated; the full Ultimate Harness is still incomplete.

1. Read this file, the final baseline table and [risk register](TECHNICAL_DEBT.md).
2. Confirm branch/SHA and inspect local changes before doing anything else. Evidence is in `docs/evidence`; original command logs are also under `/workspace/rlzx-evidence` on this machine.
3. Use Bun `1.4.4` and frozen lockfile. Full installation requires a larger disk than this run had available; do not erase installed user applications to make room.
4. `/dev/shm` artifacts may disappear. Rebuild the recorded CLI output and reinstall/verify the Electron development runtime if their symlinks no longer resolve.
5. Resolve remaining baseline failures and obtain Windows validation before calling the baseline green. Treat failure classification as provisional until reproduced with complete dependencies.
6. Continue P1 foundation and team-concurrency/security design. No P2-P8 implementation was performed merely by writing their plan.

### Outstanding validation work

- Reproduce and resolve the MCP descendant PID-disappearance failure on an init/reaper-enabled runner; the two initial AppProcess failures passed in isolation.
- Complete the CLI suite, including owner-death and concurrent-restart failures observed before its 240-second cap. Root cause is not established.
- Run a fresh full-monorepo installation and canonical check with adequate disk. The final check still lacks excluded `services/legacy` type dependencies; do not treat its result as a successful full check.
- Obtain a Windows runner for the primary platform. Add browser E2E/mobile interaction and packaged GUI validation in the platform baseline; no such validation is claimed here.
- Configure provider/model and total spend cap before any paid comparative trials.

<!-- FINAL_VALIDATION_START -->
Final documentation validation: **Passed**. All seven requested documents exist; 267 local Markdown references resolve; 70 evidence hashes verify; both helper scripts compile. Upstream tracked source, license and lockfile are unchanged; only `docs/` is untracked in the RLZX branch, and the original checkout is clean.

[Validation record](VALIDATION.json) · [Evidence index](evidence/README.md) · [Evidence hashes](evidence/manifest.json) · [Baseline commands/results](UPSTREAM_ANALYSIS.md)

Build/test limitations remain as stated above. Documentation validation is not a replacement for the non-green runtime baseline.
<!-- FINAL_VALIDATION_END -->
