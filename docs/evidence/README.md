# Phase Zero evidence

These are real command records from the pinned upstream source. Read [the baseline table](../UPSTREAM_ANALYSIS.md) before interpreting a passing subcommand as a green monorepo baseline.

- Each command has JSON metadata and its complete stdout/stderr log. Early failures and interrupted runs are retained.
- [Environment/source manifest](environment.json), [test totals](test-summary.json), [artifact hashes](artifacts.json), [verified Electron provenance](electron-verified.json), [source-server smoke](source-smoke-result.json), [resource interruption](resource-interruption.json) and [process/reaper observation](process-observation.json) give context.
- The baseline runner is [run.py](run.py). Invocation: `python docs/evidence/run.py NAME ABSOLUTE_CWD TIMEOUT_SECONDS COMMAND ...`. Use a unique NAME to preserve earlier evidence. It removes common secret environment variables; it is not a sandbox or a comprehensive log sanitizer.
- [source_smoke.py](source_smoke.py) launches only the source-built local server with isolated data directories and a transient password, asserts auth/HTML/SSE, sends no provider prompt and shuts down its process group. Its server log is password-redacted.
- `/dev/shm` outputs are volatile development artifacts. Rebuild them after executor replacement; they are not published releases. The worktree has no intentionally changed runtime source, public API or license.
- Browser E2E, live GUI interaction, Windows build/installer/signing, full-monorepo fresh installation and comparative paid-model benchmark are not established by these logs.

A timed-out suite has no invented final pass count. Skipped/filtered tests are not counted as passes. Source failures and environment/setup failures are distinguished in the analysis.
