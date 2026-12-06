/**
 * Paired benchmark of upstream OpenCode against the same build with the RLZX harness loaded.
 *
 *   bun packages/rlzx-harness/bench/run.ts --check
 *   bun packages/rlzx-harness/bench/run.ts --model <provider/model> [--reps 1] [--tasks a,b] [--arms upstream,rlzx]
 *     [--flag RLZX_VERIFY_GATE=0 ...] [--config base.json] [--timeout 900] [--out <dir>] [--seed 1]
 *
 * `--check` proves each task is fair before any model runs: the hidden acceptance tests fail on the starting repo and
 * pass with the reference solution. A trial copies the task's repo into a fresh git workspace with its own server,
 * database and config, runs one prompt headlessly, then scores a copy of the result with tests the agent never saw.
 * Protocol: docs/BENCHMARK_PLAN.md. Results are evidence for this task set and model only.
 */
import { $ } from "bun"
import { Database } from "bun:sqlite"
import { cp, mkdir, mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { parseArgs } from "node:util"

const bench = import.meta.dir
const root = resolve(bench, "../../..")
const cli = join(root, "packages/cli/src/index.ts")
const cliConfig = join(root, "packages/cli/bunfig.toml")

const args = parseArgs({
  options: {
    check: { type: "boolean", default: false },
    model: { type: "string" },
    reps: { type: "string", default: "1" },
    tasks: { type: "string" },
    arms: { type: "string", default: "upstream,rlzx" },
    flag: { type: "string", multiple: true, default: [] },
    config: { type: "string" },
    timeout: { type: "string", default: "900" },
    out: { type: "string" },
    seed: { type: "string", default: "1" },
  },
})

type Task = {
  id: string
  dir: string
  category: string
  language: string
  hidden: string
  verify: string
  prompt: string
}
type Arm = "upstream" | "rlzx"

const tasks = await loadTasks(args.values.tasks?.split(","))

if (args.values.check) {
  const failures = (await Promise.all(tasks.map(checkTask))).filter((line) => line !== undefined)
  failures.forEach((line) => console.error(line))
  process.exit(failures.length ? 1 : 0)
}

if (!args.values.model) throw new Error("--model <provider/model> is required (or --check)")
const arms = args.values.arms.split(",") as Arm[]
const flags = Object.fromEntries(args.values.flag.map((item) => item.split("=") as [string, string]))
const out = resolve(args.values.out ?? join(bench, "results", new Date().toISOString().replace(/[:.]/g, "-")))
await mkdir(out, { recursive: true })
const random = seeded(Number(args.values.seed))
const reps = Number(args.values.reps)
// Shared by both arms, e.g. a provider definition; only the harness plugin differs between them.
const baseConfig: Record<string, any> = args.values.config ? await Bun.file(resolve(args.values.config)).json() : {}

const manifest = {
  model: args.values.model,
  config: args.values.config ? resolve(args.values.config) : null,
  arms,
  flags,
  reps,
  seed: Number(args.values.seed),
  timeoutSeconds: Number(args.values.timeout),
  commit: (await $`git -C ${root} rev-parse HEAD`.text()).trim(),
  dirty: (await $`git -C ${root} status --porcelain`.text()).trim().length > 0,
  tasks: tasks.map((task) => task.id),
  started: new Date().toISOString(),
}
await Bun.write(join(out, "manifest.json"), JSON.stringify(manifest, null, 2))

const results: Trial[] = []
for (const task of tasks)
  for (let rep = 1; rep <= reps; rep++) {
    // Randomized, recorded arm order, so a warm cache or a provider slowdown does not always favour one arm.
    const order = random() < 0.5 ? arms : [...arms].reverse()
    for (const arm of order) {
      console.error(`[bench] ${task.id} rep ${rep} ${arm}`)
      const trial = await runTrial(task, arm, rep, join(out, task.id, `${arm}-${rep}`))
      results.push(trial)
      console.error(
        `[bench]   -> ${trial.outcome}${trial.passed ? " (passed)" : ""}, ${trial.tokens.total} tokens, ${trial.seconds}s`,
      )
    }
  }

await Bun.write(join(out, "results.json"), JSON.stringify(results, null, 2))
await Bun.write(join(out, "summary.md"), summary(results))
console.log(summary(results))
console.error(`[bench] wrote ${out}`)

type Tokens = { input: number; output: number; reasoning: number; cacheRead: number; cacheWrite: number; total: number }
type Trial = {
  task: string
  category: string
  arm: Arm
  rep: number
  outcome: "completed" | "timeout" | "provider-error" | "runner-error"
  passed: boolean
  error?: string
  seconds: number
  steps: number
  tokens: Tokens
  auxiliaryTokens: number
  cost: number | null
  toolCalls: number
  repeatedToolCalls: number
  changedFiles: number
}

async function runTrial(task: Task, arm: Arm, rep: number, dir: string): Promise<Trial> {
  await mkdir(dir, { recursive: true })
  const scratch = await mkdtemp(join(tmpdir(), `rlzx-bench-${task.id}-`))
  const workspace = join(scratch, "workspace")
  const state = join(scratch, "state")
  await cp(join(task.dir, "repo"), workspace, { recursive: true })
  await $`git init -q && git add -A && git -c user.name=bench -c user.email=bench@localhost commit -qm start`
    .cwd(workspace)
    .quiet()

  const config = join(scratch, "opencode.json")
  const harness = { package: pathToFileURL(join(root, "packages/rlzx-harness")).href }
  await Bun.write(
    config,
    JSON.stringify(arm === "rlzx" ? { ...baseConfig, plugins: [...(baseConfig.plugins ?? []), harness] } : baseConfig),
  )
  const password = crypto.randomUUID()
  const env = {
    ...process.env,
    ...(arm === "rlzx" ? flags : {}),
    XDG_CONFIG_HOME: join(state, "config"),
    XDG_DATA_HOME: join(state, "data"),
    XDG_CACHE_HOME: join(state, "cache"),
    XDG_STATE_HOME: join(state, "state"),
    OPENCODE_CONFIG_DIR: join(state, "config/opencode"),
    OPENCODE_CONFIG: config,
    OPENCODE_DB: join(state, "db.sqlite"),
    OPENCODE_PASSWORD: password,
  }
  const port = await freePort()
  const url = `http://127.0.0.1:${port}`
  const server = Bun.spawn(
    ["bun", `--config=${cliConfig}`, "run", cli, "serve", "--hostname", "127.0.0.1", "--port", String(port)],
    {
      cwd: workspace,
      env,
      stdout: Bun.file(join(dir, "server.log")),
      stderr: "pipe",
    },
  )
  const base = { task: task.id, category: task.category, arm, rep, steps: 0, toolCalls: 0, repeatedToolCalls: 0 }
  const empty = { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0, total: 0 }

  try {
    const failed = (error: string): Trial => ({
      ...base,
      outcome: "runner-error",
      passed: false,
      error,
      seconds: 0,
      tokens: empty,
      auxiliaryTokens: 0,
      cost: null,
      changedFiles: 0,
    })
    if (!(await ready(url, password))) return failed("server did not start")
    // Plugins load asynchronously: wait until the harness is active in the rlzx arm, and make sure upstream has none.
    const harnessState = await pluginState(url, password, workspace, arm === "rlzx")
    if (arm === "rlzx" && harnessState !== "active") return failed(`harness not active: ${harnessState}`)
    if (arm === "upstream" && harnessState !== "absent")
      return failed(`harness loaded in the upstream arm: ${harnessState}`)
    const started = performance.now()
    const run = Bun.spawn(
      [
        "bun",
        `--config=${cliConfig}`,
        "run",
        cli,
        "run",
        "--server",
        url,
        "--model",
        args.values.model!,
        "--format",
        "json",
        "--dangerously-skip-permissions",
        task.prompt,
      ],
      { cwd: workspace, env, stdout: "pipe", stderr: Bun.file(join(dir, "run.stderr")) },
    )
    const timer = setTimeout(() => run.kill(), Number(args.values.timeout) * 1000)
    const stdout = await new Response(run.stdout).text()
    const code = await run.exited
    clearTimeout(timer)
    const seconds = Math.round((performance.now() - started) / 100) / 10
    await Bun.write(join(dir, "events.jsonl"), stdout)

    const events = stdout
      .split("\n")
      .filter(Boolean)
      .flatMap((line) => {
        try {
          return [JSON.parse(line)]
        } catch {
          return []
        }
      })
    const usage = readUsage(join(state, "db.sqlite"), events)
    const tools = events
      .filter((event) => event.type === "tool_use")
      .map((event) => JSON.stringify([event.part?.tool, event.part?.state?.input ?? event.part?.input]))
    const providerError = events.find((event) => event.type === "error")
    const diff = await $`git add -A && git diff --cached --stat HEAD`.cwd(workspace).quiet().text()
    await Bun.write(join(dir, "diff.patch"), await $`git diff --cached HEAD`.cwd(workspace).quiet().text())
    const changedFiles = diff.split("\n").filter((line) => line.includes("|")).length
    const verdict = await verify(task, workspace, dir)
    const timedOut = code !== 0 && run.signalCode === "SIGTERM"

    const trial: Trial = {
      ...base,
      outcome: timedOut ? "timeout" : providerError && usage.steps === 0 ? "provider-error" : "completed",
      passed: verdict,
      error: providerError?.error?.message,
      seconds,
      steps: usage.steps,
      tokens: usage.tokens,
      auxiliaryTokens: usage.auxiliary,
      cost: usage.cost,
      toolCalls: tools.length,
      repeatedToolCalls: tools.length - new Set(tools).size,
      changedFiles,
    }
    await Bun.write(join(dir, "trial.json"), JSON.stringify(trial, null, 2))
    return trial
  } finally {
    server.kill()
    await server.exited
    await rm(scratch, { recursive: true, force: true })
  }
}

// The event store records every call, including title generation and compaction, which the console stream omits.
function readUsage(file: string, events: Array<Record<string, any>>) {
  const tokens = { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
  const add = (value: any) => {
    tokens.input += value.input
    tokens.output += value.output
    tokens.reasoning += value.reasoning
    tokens.cacheRead += value.cache.read
    tokens.cacheWrite += value.cache.write
    return value.input + value.output + value.reasoning + value.cache.read + value.cache.write
  }
  const stored = (() => {
    try {
      const db = new Database(file, { readonly: true })
      // Stored types carry their schema version: `session.step.ended.1`.
      const rows = db
        .query(
          "select type, data from event where type like 'session.step.ended.%' or type like 'session.usage.recorded.%'",
        )
        .all() as Array<{ type: string; data: string }>
      db.close()
      return rows.map((row) => ({ type: row.type.replace(/\.\d+$/, ""), data: JSON.parse(row.data) }))
    } catch {
      return []
    }
  })()
  const steps = stored.length
    ? stored.filter((row) => row.type === "session.step.ended").map((row) => row.data)
    : events.filter((event) => event.type === "step_finish").map((event) => event.part)
  const auxiliaryRows = stored.filter((row) => row.type === "session.usage.recorded").map((row) => row.data)
  const costs = [...steps, ...auxiliaryRows].map((item) => item.cost)
  steps.forEach((item) => add(item.tokens))
  const auxiliary = auxiliaryRows.reduce((sum, item) => sum + add(item.tokens), 0)
  tokens.total = tokens.input + tokens.output + tokens.reasoning + tokens.cacheRead + tokens.cacheWrite
  // An unknown price is reported as unknown, never as free.
  const cost =
    costs.length && costs.every((value) => typeof value === "number") ? costs.reduce((a, b) => a + b, 0) : null
  return { steps: steps.length, tokens, auxiliary, cost }
}

/** Scores a copy, so tests the agent never saw cannot be edited by it and cannot leak into the next trial. */
async function verify(task: Task, workspace: string, dir: string) {
  const copy = await mkdtemp(join(tmpdir(), `rlzx-verify-${task.id}-`))
  try {
    await cp(workspace, copy, { recursive: true })
    await mkdir(join(copy, task.hidden), { recursive: true })
    await cp(join(task.dir, "hidden"), join(copy, task.hidden), { recursive: true })
    const result = await $`bash -c ${task.verify}`.cwd(copy).nothrow().quiet()
    await Bun.write(join(dir, "verify.log"), result.stdout.toString() + result.stderr.toString())
    return result.exitCode === 0
  } finally {
    await rm(copy, { recursive: true, force: true })
  }
}

async function checkTask(task: Task) {
  const start = await mkdtemp(join(tmpdir(), `rlzx-check-${task.id}-`))
  try {
    await cp(join(task.dir, "repo"), start, { recursive: true })
    if (await verify(task, start, start)) return `${task.id}: hidden tests already pass on the starting repo`
    await cp(join(task.dir, "solution"), start, { recursive: true, force: true })
    if (!(await verify(task, start, start))) return `${task.id}: hidden tests fail with the reference solution`
    console.error(`[check] ${task.id}: fails at start, passes with the reference solution`)
  } finally {
    await rm(start, { recursive: true, force: true })
  }
}

async function loadTasks(only?: string[]) {
  const names = (await readdir(join(bench, "tasks"))).sort().filter((name) => !only || only.includes(name))
  return Promise.all(
    names.map(async (id): Promise<Task> => {
      const dir = join(bench, "tasks", id)
      const meta = await Bun.file(join(dir, "task.json")).json()
      return { id, dir, ...meta, prompt: (await Bun.file(join(dir, "prompt.md")).text()).trim() }
    }),
  )
}

function summary(trials: Trial[]) {
  const by = (arm: Arm) => trials.filter((trial) => trial.arm === arm)
  const median = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b)
    if (!sorted.length) return 0
    const middle = Math.floor(sorted.length / 2)
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
  }
  const row = (arm: Arm) => {
    const items = by(arm)
    const scored = items.filter((trial) => trial.outcome === "completed")
    const passed = items.filter((trial) => trial.passed)
    const costs = scored.map((trial) => trial.cost)
    return `| ${arm} | ${passed.length}/${items.length} | ${scored.length} | ${median(scored.map((t) => t.tokens.total))} | ${median(scored.map((t) => t.tokens.output))} | ${median(scored.map((t) => t.seconds))} | ${median(scored.map((t) => t.steps))} | ${median(scored.map((t) => t.toolCalls))} | ${scored.reduce((s, t) => s + t.repeatedToolCalls, 0)} | ${costs.length && costs.every((c) => c !== null) ? costs.reduce((a, b) => a! + b!, 0)!.toFixed(4) : "unknown"} |`
  }
  const arms = [...new Set(trials.map((trial) => trial.arm))]
  const tasks = [...new Set(trials.map((trial) => trial.task))]
  return [
    `# Benchmark: ${manifest.model}`,
    "",
    `Commit ${manifest.commit.slice(0, 7)}${manifest.dirty ? " (dirty)" : ""}, ${tasks.length} tasks × ${manifest.reps} reps, flags ${JSON.stringify(manifest.flags)}.`,
    "",
    "| Arm | Passed | Scored runs | Median tokens | Median output | Median s | Median steps | Median tool calls | Repeated calls | Cost (USD) |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...arms.map(row),
    "",
    "| Task | " + arms.join(" | ") + " |",
    "|---|" + arms.map(() => "---").join("|") + "|",
    ...tasks.map(
      (task) =>
        `| ${task} | ` +
        arms
          .map((arm) =>
            trials
              .filter((trial) => trial.task === task && trial.arm === arm)
              .map(
                (trial) =>
                  (trial.outcome === "completed" ? (trial.passed ? "pass" : "fail") : trial.outcome) +
                  ` ${trial.tokens.total}t ${trial.seconds}s`,
              )
              .join(", "),
          )
          .join(" | ") +
        " |",
    ),
    "",
    "Medians use scored runs only; provider errors and timeouts are listed per task, never counted as passes.",
    "Fewer tokens on a failed task is not an improvement. A small run is a pilot, not evidence of superiority.",
  ].join("\n")
}

async function ready(url: string, password: string) {
  const headers = { Authorization: `Basic ${btoa(`opencode:${password}`)}` }
  for (let attempt = 0; attempt < 120; attempt++) {
    const ok = await fetch(`${url}/api/info`, { headers }).then(
      (response) => response.ok,
      () => false,
    )
    if (ok) return true
    await Bun.sleep(500)
  }
  return false
}

async function pluginState(url: string, password: string, workspace: string, expectActive: boolean) {
  const headers = { Authorization: `Basic ${btoa(`opencode:${password}`)}` }
  const query = new URLSearchParams({ "location[directory]": workspace })
  for (let attempt = 0; attempt < 90; attempt++) {
    type Plugin = { id?: string; state?: { status?: string } }
    const body = await fetch(`${url}/api/plugin?${query}`, { headers }).then(
      // SAFETY: the plugin list endpoint answers with this shape; only the fields read here are typed.
      (response) => (response.ok ? (response.json() as Promise<Plugin[] | { data?: Plugin[] }>) : undefined),
      () => undefined,
    )
    const plugins = Array.isArray(body) ? body : (body?.data ?? [])
    const harness = plugins.find((plugin) => plugin.id === "rlzx.harness")
    const status = harness?.state?.status ?? "absent"
    if (status === "active" || status === "failed") return status
    // Upstream has nothing to wait for once the plugin list has loaded.
    if (body && !expectActive) return status
    await Bun.sleep(500)
  }
  return "timeout"
}

async function freePort() {
  const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const port = server.port
  server.stop(true)
  return port
}

function seeded(seed: number) {
  let value = seed >>> 0 || 1
  return () => {
    value ^= value << 13
    value ^= value >>> 17
    value ^= value << 5
    return (value >>> 0) / 2 ** 32
  }
}
