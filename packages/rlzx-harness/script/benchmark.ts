import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import type { Plugin } from "@opencode/plugin"
import type { Schema } from "effect"
import { inspect, snapshot } from "../src/repository"
import { impact } from "../src/impact"
import { createEvidence, namespace } from "../src/evidence"

// Offline before/after RLZX component comparison, not an AI-task or upstream benchmark.
// Pass an archived pre-change source directory, then optionally a real workspace.
if (process.argv[2] === "--trace") {
  const source = await import(pathToFileURL(resolve(process.argv[3])).href)
  await source[process.argv[4]](...JSON.parse(process.argv[5]))
  process.exit(0)
}
const baseline = resolve(process.argv[2])
const previous = await import(pathToFileURL(join(baseline, "repository.ts")).href)
const graph = await import(pathToFileURL(join(baseline, "impact.ts")).href)
const evidence = await import(pathToFileURL(join(baseline, "evidence.ts")).href)
const fixture = await mkdtemp(join(tmpdir(), "rlzx-performance-"))
const ledgerRoot = await mkdtemp(join(tmpdir(), "rlzx-ledger-"))
const traces = await mkdtemp(join(tmpdir(), "rlzx-traces-"))
const packages = Array.from({ length: 200 }, (_, index) => ({
  path: `packages/p${index}/package.json`, name: `p${index}`,
  dependencies: index ? [`p${index - 1}`] : [],
}))
const changed = Array.from({ length: 2_000 }, (_, index) => ({ path: `packages/p${index % 200}/file${index}.ts` }))
const cases: {
  name: string; before: () => Promise<unknown>; after: () => Promise<unknown>;
  trace?: { action: "inspect" | "snapshot"; args: (string | number)[] }
}[] = []
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex")

try {
  await writeFile(join(fixture, "package.json"), JSON.stringify({ name: "root", workspaces: ["packages/*"] }))
  await writeFile(join(fixture, "AGENTS.md"), "Preserve source and run relevant checks.\n")
  for (let batch = 0; batch < 80; batch += 8) {
    await Promise.all(Array.from({ length: 8 }, async (_, item) => {
      const index = batch + item
      const directory = join(fixture, "packages", `p${index}`)
      await mkdir(directory, { recursive: true })
      await writeFile(join(directory, "package.json"), JSON.stringify({
        name: `p${index}`, dependencies: index ? { [`p${index - 1}`]: "workspace:*" } : {}, scripts: { test: "bun test" },
      }))
      await Promise.all(Array.from({ length: 40 }, (_, file) => writeFile(join(directory, `file${file}.ts`), "export const original = 1\n")))
    }))
  }
  for (const args of [["init", "-q"], ["add", "."], ["-c", "commit.gpgsign=false", "-c", "user.name=RLZX Benchmark", "-c", "user.email=benchmark@rlzx.invalid", "commit", "-qm", "baseline"]]) {
    const child = Bun.spawn(["git", "-C", fixture, ...args], { stdout: "pipe", stderr: "pipe" })
    const [code, error] = await Promise.all([child.exited, new Response(child.stderr).text()])
    assert.equal(code, 0, error)
  }
  await Promise.all(Array.from({ length: 200 }, (_, index) => writeFile(join(fixture, "packages", `p${index % 80}`, `file${Math.floor(index / 80)}.ts`), "export const edited = true\n".repeat(600))))
  cases.push(
    { name: "fixture-root-map", before: () => previous.inspect(fixture, ".", 0, 60), after: () => inspect(fixture, ".", 0, 60), trace: { action: "inspect", args: [fixture, ".", 0, 60] } },
    { name: "fixture-scoped-map", before: () => previous.inspect(fixture, "packages/p20", 0, 60), after: () => inspect(fixture, "packages/p20", 0, 60), trace: { action: "inspect", args: [fixture, "packages/p20", 0, 60] } },
    { name: "fixture-verification-snapshot", before: () => previous.snapshot(fixture), after: () => snapshot(fixture), trace: { action: "snapshot", args: [fixture] } },
    { name: "declared-impact-200-packages-2000-changes", before: async () => graph.impact(packages, changed, true), after: async () => impact(packages, changed, true) },
  )
  if (process.argv[3]) {
    const workspace = resolve(process.argv[3])
    cases.push({ name: "real-workspace-map", before: () => previous.inspect(workspace, ".", 0, 60), after: () => inspect(workspace, ".", 0, 60), trace: { action: "inspect", args: [workspace, ".", 0, 60] } })
  }
  // Synthetic history for aggregation cost only: no shell command or model task is executed.
  await writeFile(join(ledgerRoot, "package.json"), JSON.stringify({ name: "ledger", scripts: { test: "bun test" } }))
  const values = new Map<string, Schema.Json>()
  const storage: Plugin.Context["storage"] = {
    async get(key) { return values.get(key) },
    async set(key, value) { values.set(key, value) },
    async remove(key) { values.delete(key) },
    async scan({ prefix, after, limit = 200 }) {
      const all = [...values].filter(([key]) => key.startsWith(prefix) && (!after || key > after)).sort(([a], [b]) => a.localeCompare(b))
      const entries = all.slice(0, limit).map(([key, value]) => ({ key, value }))
      return { entries, ...(all.length > limit ? { next: entries.at(-1)!.key } : {}) }
    },
  }
  const beforeLedger = evidence.createEvidence(ledgerRoot, storage)
  const afterLedger = createEvidence(ledgerRoot, storage)
  const plan = await afterLedger.prepare("benchmark", ".")
  const check = plan.checks[0]
  for (let index = 0; index < 2_000; index++) {
    await storage.set(`${namespace(ledgerRoot, "benchmark")}/calls/${plan.generation}/${String(index).padStart(4, "0")}`, {
      checkId: check.id, command: check.command, workdir: check.workdir, status: "failed",
      startedAt: index, updatedAt: index, exit: 1, signature: String(index === 1_999 ? 0 : index),
    })
  }
  cases.push({ name: "synthetic-evidence-2000-attempts", before: () => beforeLedger.report("benchmark", true), after: () => afterLedger.report("benchmark", true) })
  const results = []
  for (const item of cases) {
    const before = await item.before()
    const after = await item.after()
    assert.deepEqual(after, before, `${item.name}: observable result changed`)
    const milliseconds: { before: number[]; after: number[] } = { before: [], after: [] }
    for (let iteration = 0; iteration < 9; iteration++) {
      for (const variant of iteration % 2 ? ["after", "before"] as const : ["before", "after"] as const) {
        const started = performance.now()
        assert.deepEqual(await item[variant](), before)
        milliseconds[variant].push(performance.now() - started)
      }
    }
    const spawns: { before: number | null; after: number | null } = { before: null, after: null }
    for (const variant of ["before", "after"] as const) {
      if (!item.trace) continue
      const file = join(traces, `${item.name}-${variant}.log`)
      // Bun's default spawn environment captures initial env; trace in a fresh process.
      const module = variant === "before" ? join(baseline, "repository.ts") : resolve(import.meta.dir, "../src/repository.ts")
      const child = Bun.spawn([process.execPath, import.meta.path, "--trace", module, item.trace.action, JSON.stringify(item.trace.args)], {
        env: { ...process.env, GIT_TRACE: file }, stdout: "ignore", stderr: "pipe",
      })
      const [code, error] = await Promise.all([child.exited, new Response(child.stderr).text()])
      assert.equal(code, 0, error)
      const text = await readFile(file, "utf8")
      spawns[variant] = text.split("\n").filter((line) => line.includes("built-in: git ")).length
      assert.ok(spawns[variant] > 0, "Git tracing is unavailable")
    }
    const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
    results.push({ name: item.name, outputSHA256: hash(before), identicalOutput: true, gitProcesses: spawns,
      milliseconds, medianBeforeMs: median(milliseconds.before), medianAfterMs: median(milliseconds.after),
      ratio: median(milliseconds.before) / median(milliseconds.after), responseBytes: Buffer.byteLength(JSON.stringify(after)) })
  }
  console.log(JSON.stringify({ kind: "offline-rlzx-component-comparison", measuredAt: new Date().toISOString(), bun: Bun.version,
    iterations: 9, alternatingOrder: true, providerPromptsSent: 0, measuredTokenSavings: null, wholeTaskSpeedup: null,
    snapshotContentHashingRetained: true, results }, null, 2))
} finally {
  await Promise.all([rm(fixture, { recursive: true, force: true }), rm(ledgerRoot, { recursive: true, force: true }), rm(traces, { recursive: true, force: true })])
}
