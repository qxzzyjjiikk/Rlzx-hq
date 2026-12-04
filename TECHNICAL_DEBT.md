# Current technical debt

The source-backed risk register remains [docs/TECHNICAL_DEBT.md](docs/TECHNICAL_DEBT.md). The active whole-harness coverage and phase gates are [FULL_SPECTRUM_PLAN](docs/FULL_SPECTRUM_PLAN.md).

Session memory is now durable and on demand, but it is limited to one session. It does not change compaction frequency, verify agent notes, or provide private cross-session/team knowledge. The plugin KV has no atomic compare-and-swap for cross-process note-count enforcement; the current limit is serialized within one plugin instance. Enabling team memory requires identity, access checks, deletion/retention policy and multi-instance concurrency controls.

Update 2026-11-28: this checkout's missing declared dependencies were installed with the frozen lockfile and root canonical check passed 37/37 tasks. Earlier dependency-blocked results are historical. Full tests, clean provisioned builds, Windows distribution and team isolation remain open. FS-001 execution-boundary freshness is repaired and tested; it adds measurable local hashing overhead and cannot observe changes entirely between snapshot boundaries.

Code intelligence now includes selected-file TS/JS syntax facts plus explicit-scope TypeChecker import-definition/reference lookup. Project-wide resolution, package alias support, incremental repository graph persistence, non-JS adapters and retrieval-quality evaluation remain unimplemented. `symbols` itself still reports syntactic facts only; use `relations` for bounded cross-file lookup.

`relations` now caches at most eight explicit scopes with hash-validated invalidation and a 512 KiB serialized-result ceiling per entry. It still reads each selected file on every call, preserving equal-size/restored-mtime edit detection. Parallel reads in one plugin instance produced one cold parse and one cache hit in a regression test; cross-process coalescing remains unimplemented. The 32.6× lookup microbenchmark is not evidence of end-to-end task or token savings.

The new loop diagnostic detects only three consecutive identical tool input/output pairs within one plugin instance. Dynamic outputs, alternating calls and loops that repeatedly change arguments are outside its scope. It warns the model without blocking tools; OpenCode's configured agent step limit and retry policy remain the execution bounds. A hard stop without false positives needs separate acceptance fixtures and user-facing override semantics.

Linux process lifecycle previously treated zombie PIDs as live. MCP stdio missed descendants when a wrapper exited before its process group closed. Both paths now have focused tests and passed full Core/CLI suites here. Windows and init-reaper-enabled Linux acceptance remain unverified; the `/proc/PID/stat` branch is Linux-only and falls back to the original live-PID check when procfs is unavailable.
