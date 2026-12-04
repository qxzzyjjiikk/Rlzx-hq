import { inspect, listPaths } from "../src/repository"

const root = process.argv[2] ?? process.cwd()
const offset = 60
const limit = 60
const samples = { full: [] as number[], pathsOnly: [] as number[] }
let fullBytes = 0
let pathBytes = 0
let indexedPaths = 0
for (let index = 0; index < 22; index++) {
  const order = index % 2 ? ["pathsOnly", "full"] as const : ["full", "pathsOnly"] as const
  const results: { full?: Awaited<ReturnType<typeof inspect>>; pathsOnly?: Awaited<ReturnType<typeof listPaths>> } = {}
  for (const kind of order) {
    const start = performance.now()
    if (kind === "full") {
      results.full = await inspect(root, ".", offset, limit)
      if (index >= 2) samples.full.push(performance.now() - start)
    } else {
      results.pathsOnly = await listPaths(root, ".", offset, limit)
      if (index >= 2) samples.pathsOnly.push(performance.now() - start)
    }
  }
  if (JSON.stringify(results.full?.paths) !== JSON.stringify(results.pathsOnly?.paths)) throw new Error("Path pages differ")
  if (results.full?.indexedPaths !== results.pathsOnly?.indexedPaths) throw new Error("Path totals differ")
  fullBytes = Buffer.byteLength(JSON.stringify(results.full))
  pathBytes = Buffer.byteLength(JSON.stringify(results.pathsOnly))
  indexedPaths = results.full!.indexedPaths
}
const summary = (items: number[]) => {
  const ordered = [...items].sort((a, b) => a - b)
  return { medianMs: ordered[9], p95Ms: ordered[18], samplesMs: items }
}
console.log(JSON.stringify({ fixture: "current repository", indexedPaths, offset, limit, iterations: 20,
  full: { ...summary(samples.full), outputBytes: fullBytes },
  pathsOnly: { ...summary(samples.pathsOnly), outputBytes: pathBytes } }))
