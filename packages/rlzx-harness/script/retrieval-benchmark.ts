import assert from "node:assert/strict"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRetrieval } from "../src/retrieval"

// Offline ablation: the same search with a new index versus an incrementally reused index.
// This measures local reads/payload/time, not model quality, token savings or competing harnesses.
const root = await mkdtemp(join(tmpdir(), "rlzx-retrieval-benchmark-"))
try {
  for (let batch = 0; batch < 256; batch += 16) {
    await Promise.all(
      Array.from({ length: 16 }, (_, offset) => {
        const index = batch + offset
        return writeFile(join(root, `unit-${index}.ts`), `export function symbol_${index}() { return ${index} }\n`)
      }),
    )
  }
  const incremental = createRetrieval(root)
  const initial = await incremental({ query: "symbol_17" })
  assert.equal(initial.stats.fileReads, 256)
  const samples = []
  for (let index = 0; index < 10; index++) {
    const input = { query: `symbol_${17 + index}`, budget: 4096 }
    const pair: Partial<Record<"cold" | "incremental", Awaited<ReturnType<typeof incremental>>>> = {}
    const elapsed: Partial<Record<"cold" | "incremental", number>> = {}
    for (const kind of index % 2 ? (["incremental", "cold"] as const) : (["cold", "incremental"] as const)) {
      const started = performance.now()
      pair[kind] = await (kind === "cold" ? createRetrieval(root)(input) : incremental(input))
      elapsed[kind] = performance.now() - started
    }
    assert.deepEqual(pair.cold?.results, pair.incremental?.results)
    assert.equal(pair.incremental?.stats.fileReads, 0)
    samples.push({
      query: input.query,
      identicalResults: true,
      coldReads: pair.cold?.stats.fileReads,
      incrementalReads: pair.incremental?.stats.fileReads,
      elapsedMs: elapsed,
      responseBytes: Buffer.byteLength(JSON.stringify(pair.incremental)),
    })
  }
  await writeFile(join(root, "unit-17.ts"), "export function symbol_17() { return 'changed' }\n")
  const edited = await incremental({ query: "symbol_17" })
  assert.equal(edited.stats.fileReads, 1)
  assert.notEqual(edited.results[0].hash, initial.results[0].hash)
  console.log(
    JSON.stringify(
      {
        kind: "offline-retrieval-cache-ablation",
        measuredAt: new Date().toISOString(),
        files: 256,
        warmupReads: initial.stats.fileReads,
        alternatingOrder: true,
        samples,
        afterOneEdit: { fileReads: edited.stats.fileReads, cacheHits: edited.stats.cacheHits, changedHash: true },
        measuredTokenSavings: null,
        liveModelBenchmark: "not run",
        upstreamComparison: "not run",
      },
      null,
      2,
    ),
  )
} finally {
  await rm(root, { recursive: true, force: true })
}
