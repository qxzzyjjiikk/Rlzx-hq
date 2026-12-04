import assert from "node:assert/strict"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import type { Plugin } from "@opencode/plugin"
import type { Schema } from "effect"
import { createEvidence } from "../src/evidence"

// Offline hook overhead only; this does not run a model or measure coding quality.
const previous = await import(pathToFileURL(join(resolve(process.argv[2]), "evidence.ts")).href)
const root = await mkdtemp(join(tmpdir(), "rlzx-boundary-benchmark-"))
const samples: Record<string, number[]> = { before: [], after: [] }
try {
  await writeFile(join(root, "package.json"), JSON.stringify({ scripts: { test: "bun test" } }))
  await Promise.all(Array.from({ length: 50 }, (_, index) => writeFile(join(root, `f${index}.ts`), "export const value = 1\n".repeat(100))))
  for (let round = 0; round < 11; round++) {
    for (const variant of round % 2 ? ["after", "before"] : ["before", "after"]) {
      const values = new Map<string, Schema.Json>()
      const storage: Plugin.Context["storage"] = {
        async get(key) { return values.get(key) },
        async set(key, value) { values.set(key, value) },
        async remove(key) { values.delete(key) },
        async scan({ prefix }) { return { entries: [...values].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => ({ key, value })) } },
      }
      const ledger = variant === "before" ? previous.createEvidence(root, storage) : createEvidence(root, storage)
      const plan = await ledger.prepare("benchmark", ".")
      const start = performance.now()
      await ledger.before("benchmark", "command", { command: plan.checks[0].command, workdir: root })
      await ledger.after("benchmark", "command", { status: "completed", metadata: { exit: 0 } })
      const elapsed = performance.now() - start
      assert.equal((await ledger.report("benchmark", true)).status, "passed")
      if (round) samples[variant].push(elapsed)
    }
  }
  const percentile = (values: number[], fraction: number) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1]
  console.log(JSON.stringify({ kind: "offline-execution-boundary-overhead", measuredAt: new Date().toISOString(), bun: Bun.version,
    fixture: { files: 51, sourceBytes: 110000, git: false }, iterations: 10, alternatingOrder: true, samples,
    summary: Object.fromEntries(Object.entries(samples).map(([name, values]) => [name, { medianMs: percentile(values, 0.5), p95Ms: percentile(values, 0.95) }])),
    modelCalls: 0, tokenSavings: null, endToEndSpeedup: null }, null, 2))
} finally {
  await rm(root, { recursive: true, force: true })
}
