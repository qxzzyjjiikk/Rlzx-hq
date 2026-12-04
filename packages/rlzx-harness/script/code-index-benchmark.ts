import assert from "node:assert/strict"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createCodeIndex } from "../src/code-index"
import { memoryStorage } from "./memory-storage"

const root = await mkdtemp(join(tmpdir(), "rlzx-code-index-benchmark-"))
try {
  for (let start = 0; start < 256; start += 16)
    await Promise.all(
      Array.from({ length: 16 }, (_, offset) => {
        const id = start + offset
        const source = [
          ["ts", `export function symbol_${id}() { return ${id} }\n`],
          ["js", `export function symbol_${id}() { return ${id} }\n`],
          ["py", `def symbol_${id}(): return ${id}\n`],
          ["go", `package proof\nfunc Symbol_${id}() int { return ${id} }\n`],
          ["rs", `pub fn symbol_${id}() -> i32 { ${id} }\n`],
          ["java", `class Symbol_${id} { int value() { return ${id}; } }\n`],
        ][id % 6]
        return writeFile(join(root, `unit-${id}.${source[0]}`), source[1])
      }),
    )
  const saved = memoryStorage()
  const initial = await createCodeIndex(root, saved).map()
  assert.equal(initial.stats.parserRuns, 256)
  const samples = []
  for (let i = 0; i < 6; i++) {
    const pair: Partial<Record<"cold" | "restored", Awaited<ReturnType<ReturnType<typeof createCodeIndex>["map"]>>>> =
      {}
    const elapsed: Partial<Record<"cold" | "restored", number>> = {}
    for (const kind of i % 2 ? (["restored", "cold"] as const) : (["cold", "restored"] as const)) {
      const started = performance.now()
      pair[kind] = await createCodeIndex(root, kind === "cold" ? memoryStorage() : saved).map({
        query: `symbol_${17 + i}`,
        budget: 6000,
      })
      elapsed[kind] = performance.now() - started
    }
    assert.deepEqual(pair.cold?.results, pair.restored?.results)
    assert.equal(pair.restored?.stats.parserRuns, 0)
    assert.equal(pair.restored?.stats.fileReads, 0)
    samples.push({
      query: `symbol_${17 + i}`,
      identicalFacts: true,
      coldReads: pair.cold?.stats.fileReads,
      restoredReads: pair.restored?.stats.fileReads,
      coldParses: pair.cold?.stats.parserRuns,
      restoredParses: pair.restored?.stats.parserRuns,
      elapsedMs: elapsed,
    })
  }
  await writeFile(join(root, "unit-18.ts"), "export function changed_18() { return 18 }\n")
  const changed = await createCodeIndex(root, saved).map({ query: "changed_18" })
  assert.equal(changed.stats.parserRuns, 1)
  assert.equal(changed.stats.cacheHits, 255)
  console.log(
    JSON.stringify(
      {
        kind: "offline-six-language-derived-index-cache-ablation",
        files: 256,
        languages: ["typescript", "javascript", "python", "go", "rust", "java"],
        warmup: initial.stats,
        samples,
        afterOneEdit: changed.stats,
        metadataStorage: "JSON-copying in-memory adapter; real native SQLite scope reconstruction is tested separately",
        liveModelCalls: 0,
        measuredTokenSavings: null,
        limitation:
          "Cold versus cached execution of the same engine, not OpenCode or task-quality comparison. Local timings are observations, not a demonstrated whole-task speedup.",
      },
      null,
      2,
    ),
  )
} finally {
  await rm(root, { recursive: true, force: true })
}
