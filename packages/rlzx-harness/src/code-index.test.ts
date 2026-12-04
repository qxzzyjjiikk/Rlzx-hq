import { expect, test } from "bun:test"
import type { Plugin } from "@opencode/plugin"
import type { Schema } from "effect"
import { mkdtemp, mkdir, rename, rm, stat, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createCodeIndex } from "./code-index"

function storage(): Plugin.Context["storage"] {
  const values = new Map<string, Schema.Json>()
  return {
    async get(key) {
      return structuredClone(values.get(key))
    },
    async set(key, value) {
      values.set(key, structuredClone(value))
    },
    async remove(key) {
      values.delete(key)
    },
    async scan({ prefix, after, limit = 100 }) {
      const found = [...values]
        .filter(([key]) => key.startsWith(prefix) && (!after || key > after))
        .sort(([a], [b]) => a.localeCompare(b))
      const entries = found.slice(0, limit).map(([key, value]) => ({ key, value: structuredClone(value) }))
      return { entries, ...(found.length > limit ? { next: entries.at(-1)!.key } : {}) }
    },
  }
}

test("repository map persists real AST facts and path candidates, then incrementally invalidates edits and deletes", async () => {
  const root = await mkdtemp(join(tmpdir(), "rlzx-code-index-"))
  try {
    await writeFile(
      join(root, "consumer.ts"),
      'import { ready } from "./dep"\nexport function run() { return ready }\n',
    )
    await writeFile(join(root, "dep.ts"), "export const ready = true\n")
    await writeFile(join(root, "worker.py"), "from .dep import ready\ndef run(): return ready\n")
    await writeFile(join(root, "dep.py"), "ready = True\n")
    const saved = storage()
    const first = await createCodeIndex(root, saved).map({ budget: 16_384 })
    expect(first.complete).toBe(true)
    expect(first.stats).toMatchObject({ fileReads: 4, parserRuns: 4, cacheHits: 0 })
    expect(first.results.find((item) => item.path === "consumer.ts")?.edges[0]).toMatchObject({
      candidates: ["dep.ts"],
      resolution: "single-path-candidate",
    })
    expect(first.results.find((item) => item.path === "worker.py")?.edges[0].candidates).toEqual(["dep.py"])
    const restored = createCodeIndex(root, saved)
    const second = await restored.map({ query: "run", budget: 16_384 })
    expect(second.stats).toMatchObject({ fileReads: 0, parserRuns: 0, cacheHits: 4 })
    expect(second.results.map((item) => item.path).sort()).toEqual(["consumer.ts", "worker.py"])
    const before = await stat(join(root, "dep.ts"))
    await writeFile(join(root, "dep.ts"), "export const ready = null\n")
    await utimes(join(root, "dep.ts"), before.atime, before.mtime)
    expect((await restored.map()).stats).toMatchObject({ fileReads: 1, parserRuns: 1, cacheHits: 3 })
    await rename(join(root, "dep.ts"), join(root, "renamed.ts"))
    const renamed = await restored.map()
    expect(renamed.results.some((item) => item.path === "dep.ts")).toBe(false)
    expect(renamed.results.find((item) => item.path === "consumer.ts")?.edges[0].resolution).toBe("unresolved")
    await rm(join(root, "renamed.ts"))
    expect((await restored.map()).stats.persistedRecords).toBe(3)
    expect((await restored.clear()).removed).toBe(3)
    expect((await restored.map()).stats.parserRuns).toBe(3)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test("map excludes generated/credential source, enforces current permissions, budgets, ambiguity and cancellation", async () => {
  const root = await mkdtemp(join(tmpdir(), "rlzx-code-boundaries-"))
  try {
    await writeFile(join(root, "main.ts"), 'import item from "./dep"\nexport const needle = item\n')
    await writeFile(join(root, "dep.ts"), "export default 1\n")
    await writeFile(join(root, "dep.js"), "export default 2\n")
    await writeFile(join(root, "secret.py"), 'key = "ccsk-abcdefghijklmnop"\n')
    await mkdir(join(root, "node_modules"))
    await writeFile(join(root, "node_modules", "generated.ts"), "export const excluded = true\n")
    const saved = storage()
    const index = createCodeIndex(root, saved)
    const result = await index.map({ budget: 6000 })
    expect(result.complete).toBe(false)
    expect(result.coverage.unavailable).toBe(1)
    expect(JSON.stringify(result)).not.toContain("ccsk-")
    expect(result.results.some((item) => item.path.includes("generated"))).toBe(false)
    expect(result.results.find((item) => item.path === "main.ts")?.edges[0]).toMatchObject({
      resolution: "ambiguous",
      candidates: ["dep.ts", "dep.js"],
    })
    expect(Buffer.byteLength(JSON.stringify(result))).toBeLessThanOrEqual(6000)
    await expect(
      createCodeIndex(root, saved).map({
        authorize: async () => {
          throw new Error("denied")
        },
      }),
    ).rejects.toThrow("denied")
    await expect(index.map({ budget: 100 })).rejects.toThrow("budget")
    await expect(index.map({ scanOffset: -1 })).rejects.toThrow("scanOffset")
    await expect(index.map({ signal: AbortSignal.abort() })).rejects.toThrow()
    expect(await Bun.file(join(root, "main.ts")).exists()).toBe(true)
    const isolated = await createCodeIndex(root + "-other", saved).clear()
    expect(isolated.removed).toBe(0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test("map bounds source reads and large metadata, supports scan continuation and recovers from a cancelled queue", async () => {
  const root = await mkdtemp(join(tmpdir(), "rlzx-code-budgets-"))
  try {
    await Promise.all(
      Array.from({ length: 36 }, (_, i) =>
        writeFile(join(root, `file${String(i).padStart(2, "0")}.ts`), " ".repeat(250_000)),
      ),
    )
    const index = createCodeIndex(root, storage())
    const first = await index.map({ budget: 16_384, limit: 1 })
    expect(first.stats.bytesRead).toBeLessThanOrEqual(8 * 1024 * 1024)
    expect(first.complete).toBe(false)
    expect(first.coverage.nextScanOffset).toBeGreaterThan(0)
    const continuation = await index.map({ scanOffset: first.coverage.nextScanOffset!, budget: 16_384 })
    expect(continuation.coverage.nextScanOffset).toBeNull()
    expect(continuation.coverage.processed).toBeGreaterThan(0)
    await writeFile(
      join(root, "large-metadata.ts"),
      Array.from({ length: 2500 }, (_, i) => `export const variable${i} = ${i}\n`).join(""),
    )
    const large = await index.map({ query: "variable", scanOffset: 36, budget: 16_384 })
    expect(large.results[0]).toMatchObject({ totalSymbols: 2500, factsTruncated: true })
    expect(large.stats.persistedBytes).toBeLessThanOrEqual(8 * 1024 * 1024)
    const controller = new AbortController()
    await expect(index.map({ signal: controller.signal, authorize: async () => controller.abort() })).rejects.toThrow()
    expect((await index.map({ scanOffset: 36 })).coverage.processed).toBe(1)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
