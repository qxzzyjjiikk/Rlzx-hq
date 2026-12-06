# Upstream vs RLZX benchmark

Runs the same coding tasks with upstream OpenCode and with the RLZX harness loaded, on the same build and model, and
scores each result with acceptance tests the agent never sees. Protocol: [docs/BENCHMARK_PLAN.md](../../../docs/BENCHMARK_PLAN.md).

## Commands

From the repository root:

```sh
# Prove every task is fair: hidden tests fail on the starting repo and pass with the reference solution. No model call.
bun packages/rlzx-harness/bench/run.ts --check

# Paired run. Each trial gets a fresh git workspace, server, database and config.
bun packages/rlzx-harness/bench/run.ts --model <provider/model> --reps 3

# Ablation: the rlzx arm with one feature off.
bun packages/rlzx-harness/bench/run.ts --model <provider/model> --arms rlzx --flag RLZX_THINK_LANGUAGE=0

# A provider that needs configuration: --config holds a base opencode.json shared by both arms.
bun packages/rlzx-harness/bench/run.ts --model mine/model-1 --config my-provider.json
```

Results land in `bench/results/<time>/`: `manifest.json` (commit, model, flags, seed), `results.json`, `summary.md`,
and per trial the event stream, the diff, the verifier log and server logs.

## What it measures

| Field | Meaning |
| --- | --- |
| Passed | Hidden acceptance tests pass on a copy of the final workspace. |
| Tokens | Input, output, reasoning and cache tokens of every step, read from the server's event store. |
| Steps / tool calls | Model calls and tool calls; repeated calls are identical tool + input pairs. |
| Seconds | Wall time of the prompt, after the server is up and the harness is active. |
| Cost | From the model's configured price. A model without a price reports 0. |

The arms differ only in the `plugins` entry. The rlzx arm must report the harness as `active` and the upstream arm must
not load it, or the trial is a runner error. Arm order per task is randomized with a recorded seed.

## Known limits

- Core records no usage for the session-title call, so neither arm counts it.
- The verify gate reminds the model from a hook that runs before the session goes idle, so its follow-up should stay in
  the same trial. This has not yet been confirmed with a real model; check a trial's `events.jsonl` for the reminder.
- Six tasks is a pilot. Use several repetitions and report the spread; one run cannot show that either arm is better.
- OpenCode's free models refuse requests from this build ("Free models work in OpenCode"). Use a provider you pay for.

## Tasks

Each directory in `tasks/` holds `prompt.md`, `task.json` (category, language, verify command and where the hidden tests
go), `repo/` (starting state), `hidden/` (acceptance tests, copied in only for scoring) and `solution/` (reference fix
used by `--check`).
