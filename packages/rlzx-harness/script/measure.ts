import { realpath } from "node:fs/promises"
import { resolve } from "node:path"
import { inspect, inventory } from "../src/repository"
import { guidance } from "../src/index"

// Local instrumentation only. These byte counts are not tokenizer counts or an AI performance benchmark.
const root = await realpath(resolve(process.argv[2] ?? "."))
const before = performance.now()
const result = await inspect(root, ".", 0, 60)
const listed = await inventory(root)
const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value))
console.log(JSON.stringify({
  kind: "offline-inspection-instrumentation", measuredAt: new Date().toISOString(),
  workspace: root, head: result.head,
  indexedPaths: result.indexedPaths, returnedPaths: result.paths.length, nextOffset: result.nextOffset,
  completePathInventory: result.complete, packageSummaries: result.packages.length,
  inspectPayloadBytes: bytes(result), allPathNamesBytes: bytes(listed.files), guidanceUtf8Bytes: Buffer.byteLength(guidance),
  declaredImpact: result.impact, elapsedMs: Math.round((performance.now() - before) * 100) / 100,
  sourceBodiesReturned: false, providerPromptsSent: 0, measuredTokenSavings: null, upstreamComparison: null,
}, null, 2))
