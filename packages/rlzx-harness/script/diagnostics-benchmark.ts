/**
 * Time of the type-error check behind `RLZX_EDIT_SEMANTIC`, on a real project.
 *
 * Usage: bun script/diagnostics-benchmark.ts <project root> [file inside it] [edits]
 *
 * The first check builds the project's program (cold). Later checks follow an edit to a scratch file that is created
 * next to the target and removed afterwards (warm). Prints milliseconds as JSON; nothing else in the project is touched.
 */
import { rm, utimes, writeFile } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { createSemantic, percentile } from "../src/diagnostics"

const root = resolve(process.argv[2] ?? process.cwd())
const target = process.argv[3] ?? "src/index.ts"
const edits = Number(process.argv[4] ?? 20)
const scratch = join(dirname(resolve(root, target)), "__rlzx_diagnostics_benchmark.ts")

const semantic = createSemantic(root, { timeoutMs: 120_000 })
const time = async (file: string) => {
  const started = performance.now()
  const found = await semantic.diagnostics(file)
  return { ms: performance.now() - started, errors: found?.length }
}

try {
  const cold = await time(target)
  const warm: number[] = []
  for (let index = 0; index < edits; index++) {
    await writeFile(scratch, `export const value${index % 2}: number = ${index}\n${index % 3 === 0 ? 'export const bad: string = 1\n' : ""}`)
    const at = new Date(Date.now() + index * 1000)
    await utimes(scratch, at, at)
    warm.push((await time(scratch.slice(root.length + 1))).ms)
  }
  const round = (value: number | undefined) => (value === undefined ? null : Math.round(value))
  console.log(
    JSON.stringify({
      root,
      target,
      coldMs: round(cold.ms),
      coldErrors: cold.errors ?? null,
      warm: { edits, p50Ms: round(percentile(warm, 0.5)), p95Ms: round(percentile(warm, 0.95)), maxMs: round(Math.max(...warm)) },
    }),
  )
} finally {
  await rm(scratch, { force: true })
  semantic.dispose()
}
