# Harness validation evidence

`VALIDATION.json` records check outcomes and SHA-256 hashes of the raw records. All commands ran without provider credentials; no inference request was submitted. `rlzx-harness-root-check` is the only non-green final gate here: missing type dependencies in the excluded legacy service stop full-monorepo type checking after root lint passes. Earlier development/debugging runs in the machine's working evidence directory are not the final validation gate.

The 23 extension unit cases and 3 native host cases each passed ten repetitions (230 and 30 executions). Ten existing SDK regression cases also passed. `rlzx-harness-final-focused` runs the three native cases and those ten existing cases together. Do not count repeated executions as additional independent test contracts.

`inspection-result.json` is local metadata instrumentation on the then-current dirty RLZX worktree. Byte counts are UTF-8 JSON bytes, not tokens; latency is one local observation, not a benchmark distribution. No upstream comparison or token savings was measured.

The `.json` command records include exact commands, directories, timestamps, exit codes and timeouts; matching `.log` files hold output. `run.py` strips provider credentials and records a bounded command. Archived original absolute paths identify this execution environment; substitute your checkout path when reproducing.

`harness_smoke.py` launches a disposable loopback-only server with its own random password, database and XDG directories, checks production plugin activation/HTTP authentication, and stops its own process. Set `RLZX_SOURCE_ROOT` to your RLZX source checkout and `RLZX_CLI_BINARY` to your source-built CLI. Its default binary path identifies this run's preceding compiled CLI; because the extension loads at runtime, that binary did not need a Core rebuild. This does not prove a portable desktop installer includes the plugin.

`harness_setup_check.py` exercises settings preservation, repeat installation and backup permissions in a disposable project; set `RLZX_SOURCE_ROOT` for another machine. Neither reproducer sends a model prompt. Real-model trials remain blocked and must follow [the benchmark protocol](../BENCHMARK_PLAN.md).
