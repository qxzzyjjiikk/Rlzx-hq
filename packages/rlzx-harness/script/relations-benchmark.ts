import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRelationshipIndex, relations } from "../src/relations"

const root = await mkdtemp(join(tmpdir(), "rlzx-relations-bench-"))
try {
  const iterations = 100
  const warmups = 5
  await writeFile(join(root, "dependency.ts"), Array.from({ length: 120 }, (_, index) => `export const item${index} = ${index}\n`).join(""))
  await writeFile(join(root, "consumer.ts"), Array.from({ length: 60 }, (_, index) => `import { item${index} } from "./dependency"\nexport const result${index} = item${index}\n`).join(""))
  const measure = async (run: () => ReturnType<typeof relations>, expectedHit: boolean) => {
    const duration: number[] = []
    for (let index = 0; index < iterations + warmups; index++) {
      const start = performance.now()
      const result = await run()
      if (result.totalImports !== 60 || result.imports[0]?.definition?.path !== "dependency.ts") throw new Error("Benchmark fixture did not resolve")
      if (index >= warmups) {
        if (result.cacheHit !== expectedHit) throw new Error("Benchmark cache state is wrong")
        duration.push(performance.now() - start)
      }
    }
    const samplesMs = [...duration]
    duration.sort((a, b) => a - b)
    return { medianMs: duration[Math.floor((iterations - 1) / 2)], p95Ms: duration[Math.ceil(iterations * 0.95) - 1],
      minMs: duration[0], maxMs: duration.at(-1), samplesMs }
  }
  const cold = await measure(() => relations(root, "consumer.ts", ["dependency.ts"]), false)
  const index = createRelationshipIndex(root)
  const cached = await measure(() => index("consumer.ts", ["dependency.ts"]), true)
  console.log(JSON.stringify({ sample: "60 imports, 120 exports, two TS files", iterations, warmups, cold, cached }))
} finally { await rm(root, { recursive: true, force: true }) }
