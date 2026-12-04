import { mkdir, open } from "node:fs/promises"
import { join, resolve } from "node:path"

const root = resolve(import.meta.dirname, "..")
const directory = resolve(root, process.argv[2] ?? "docs/harness-evidence/current")
await mkdir(directory, { recursive: true, mode: 0o700 })
const baseline = "f25b09005e1b1559146e1bd164284c6ec8599959"
const head = (await Bun.$`git -C ${root} rev-parse HEAD`.quiet().text()).trim()
const ancestor = await Bun.$`git -C ${root} merge-base --is-ancestor ${baseline} ${head}`.quiet().nothrow()
if (ancestor.exitCode !== 0)
  throw new Error(
    "The recorded OpenCode baseline is not an ancestor of this checkout; review upstream compatibility before updating the baseline",
  )
const files = [
  "bun.lock",
  "packages/rlzx-harness/package.json",
  "packages/rlzx-harness/script/build.ts",
  "packages/core/src/file-write.ts",
  "packages/core/src/file-mutation.ts",
  "packages/core/src/session/to-session-error.ts",
  "packages/core/src/tool/plugin/edit.ts",
  "packages/core/src/tool/plugin/patch.ts",
  "packages/core/src/session/runner/llm.ts",
  "packages/core/src/session/runner/step.ts",
  "packages/core/src/session/runner/progress.ts",
  "packages/schema/src/config/flag.ts",
  "script/verify-harness-compatibility.ts",
  ...(await Array.fromAsync(new Bun.Glob("packages/core/test/**/*.ts").scan({ cwd: root }))),
  ...(await Array.fromAsync(new Bun.Glob("packages/rlzx-harness/src/**/*.ts").scan({ cwd: root }))),
  ...(await Array.fromAsync(new Bun.Glob("packages/rlzx-harness/resources/**/*").scan({ cwd: root }))),
]
const revisions = async () =>
  Object.fromEntries(
    await Promise.all(
      files
        .sort()
        .map(async (file) => [
          file,
          new Bun.CryptoHasher("sha256").update(await Bun.file(join(root, file)).arrayBuffer()).digest("hex"),
        ]),
    ),
  )
const before = await revisions()
const contracts = [
  "test/plugin/rlzx-harness.test.ts",
  "test/session-progress.test.ts",
  "test/session-runner.test.ts",
  "test/session-step.test.ts",
  "test/session-runner-retry.test.ts",
  "test/session-error.test.ts",
  "test/permission.test.ts",
  "test/tool-model-policy.test.ts",
  "test/session-compaction.test.ts",
  "test/tool-write.test.ts",
  "test/tool-edit.test.ts",
  "test/tool-patch.test.ts",
  "test/file-mutation.test.ts",
  "test/skill.test.ts",
  "test/tool-skill.test.ts",
  "test/skill/instructions.test.ts",
  "test/plugin/goal.test.ts",
  "test/plugin/goal-watchdog.test.ts",
  "test/job.test.ts",
  "test/filesystem/filesystem.test.ts",
]
const stages = [
  { id: "harness", cwd: "packages/rlzx-harness", command: ["bun", "run", "test"] },
  { id: "native-contracts", cwd: "packages/core", command: ["bun", "run", "test", ...contracts] },
  { id: "build-regression", cwd: "packages/server", command: ["bun", "test", "test/build.test.ts", "--only-failures"] },
  { id: "core-types", cwd: "packages/core", command: ["bun", "run", "typecheck:tsc"] },
  { id: "harness-types", cwd: "packages/rlzx-harness", command: ["bun", "run", "typecheck:tsc"] },
  { id: "workspace-check", cwd: ".", command: ["bun", "run", "check"] },
  { id: "plugin-bundle", cwd: "packages/rlzx-harness", command: ["bun", "run", "build"] },
]
const results = []
for (const stage of stages) {
  const started = performance.now()
  const log = await open(join(directory, `${stage.id}.txt`), "w", 0o600)
  const child = Bun.spawn(stage.command, { cwd: join(root, stage.cwd), stdout: "pipe", stderr: "pipe" })
  let bytes = 0
  let limit: string | undefined
  const timer = setTimeout(() => {
    limit = "15-minute stage timeout"
    child.kill("SIGKILL")
  }, 15 * 60_000)
  const capture = async (stream: ReadableStream<Uint8Array>) => {
    for await (const chunk of stream) {
      bytes += chunk.byteLength
      if (bytes > 8 * 1024 * 1024) {
        limit = "8 MiB evidence log limit"
        child.kill("SIGKILL")
        break
      }
      await log.write(chunk)
    }
  }
  const stdout = capture(child.stdout)
  const stderr = capture(child.stderr)
  const exitCode = await child.exited.finally(async () => {
    clearTimeout(timer)
    await Promise.all([stdout, stderr])
    await log.close()
  })
  const result = {
    ...stage,
    exitCode,
    durationMs: Math.round(performance.now() - started),
    bytes,
    limit: limit ?? null,
  }
  results.push(result)
  console.log(`${stage.id}: ${exitCode === 0 && !limit ? "passed" : "failed"}`)
  if (exitCode !== 0 || limit) break
}
const unchanged = JSON.stringify(before) === JSON.stringify(await revisions())
const passed =
  unchanged && results.length === stages.length && results.every((result) => result.exitCode === 0 && !result.limit)
await Bun.write(
  join(directory, "compatibility.json"),
  JSON.stringify(
    {
      status: passed ? "passed" : "failed",
      baseline,
      head,
      sourceUnchangedDuringVerification: unchanged,
      sourceRevisions: before,
      results,
      scope:
        "Offline native compatibility/regression checks on the recorded dirty-tree revisions. No live-model quality, platform certification or future upstream compatibility is inferred.",
    },
    null,
    2,
  ) + "\n",
)
if (!passed) process.exitCode = 1
