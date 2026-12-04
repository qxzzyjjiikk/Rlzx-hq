import assert from "node:assert/strict"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createSymbolIndex } from "../src/symbols"

// Local parser cost only; no model calls, token accounting or semantic-resolution claims.
const root = await mkdtemp(join(tmpdir(), "rlzx-symbol-benchmark-"))
const file = join(root, "source.ts")
const source = Array.from({ length: 1_000 }, (_, index) => `export const value${index} = ${index}\n`).join("")
const samples = { cold: [] as number[], cached: [] as number[], invalidated: [] as number[] }
try {
  await writeFile(file, source)
  for (let iteration = 0; iteration < 20; iteration++) {
    const index = createSymbolIndex(root)
    const start = performance.now()
    const first = await index("source.ts")
    samples.cold.push(performance.now() - start)
    const warm = performance.now()
    const second = await index("source.ts")
    samples.cached.push(performance.now() - warm)
    assert.equal(first.cacheHit, false)
    assert.equal(second.cacheHit, true)
    assert.equal(first.totalSymbols, 1_000)
    await writeFile(file, source.replace("value0", "other0"))
    const changed = performance.now()
    const third = await index("source.ts")
    samples.invalidated.push(performance.now() - changed)
    assert.equal(third.cacheHit, false)
    assert.equal(third.symbols[0]?.name, "other0")
    await writeFile(file, source)
  }
  const percentile = (values: number[], fraction: number) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1]
  console.log(JSON.stringify({ kind: "offline-selected-file-symbol-cost", measuredAt: new Date().toISOString(),
    fixture: { declarations: 1_000, bytes: Buffer.byteLength(source), iterations: 20 },
    summary: Object.fromEntries(Object.entries(samples).map(([name, values]) => [name, {
      medianMs: percentile(values, 0.5), p95Ms: percentile(values, 0.95),
    }])), samples, providerCalls: 0, tokenSavings: null }, null, 2))
} finally {
  await rm(root, { recursive: true, force: true })
}
