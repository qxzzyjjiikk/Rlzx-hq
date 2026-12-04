import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test"
import { mkdtemp, mkdir, readFile, rm, symlink, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { Plugin } from "@opencode/plugin"
import type { Schema } from "effect"
import { checks } from "./checks"
import { createEvidence, namespace } from "./evidence"
import { impact } from "./impact"
import { createRelationshipIndex, relations } from "./relations"
import { digest, inspect, listPaths, scopedPath, snapshot } from "./repository"
import { createSymbolIndex } from "./symbols"

let root: string
const initial = "export const value = 1\n"
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "rlzx-harness-"))
  await writeFile(join(root, "package.json"), JSON.stringify({
    name: "fixture", packageManager: "bun@1.4.4",
    scripts: { "typecheck:tsc": "tsc --noEmit", typecheck: "tsc --noEmit", lint: "eslint .", test: "bun test", build: "bun build src.ts" },
  }))
  await writeFile(join(root, "src.ts"), initial)
  await writeFile(join(root, "AGENTS.md"), "Keep user edits. Run the project checks.\n")
  await writeFile(join(root, ".gitignore"), "node_modules/\n")
  for (const args of [["init", "-q"], ["add", "."], ["-c", "user.name=RLZX Tests", "-c", "user.email=tests@rlzx.invalid", "commit", "-qm", "fixture"]]) {
    const result = Bun.spawn(["git", "-C", root, ...args], { stdout: "pipe", stderr: "pipe" })
    expect(await result.exited).toBe(0)
  }
})
beforeEach(async () => {
  await writeFile(join(root, "src.ts"), initial)
  for (const path of ["new.ts", ".env.private", "link"]) await rm(join(root, path), { force: true })
})
afterAll(async () => { await rm(root, { recursive: true, force: true }) })

function memory(): Plugin.Context["storage"] {
  const values = new Map<string, Schema.Json>()
  return {
    async get(key) { return structuredClone(values.get(key)) },
    async set(key, value) { values.set(key, structuredClone(value)) },
    async remove(key) { values.delete(key) },
    async scan({ prefix, after, limit = 200 }) {
      const found = [...values].filter(([key]) => key.startsWith(prefix) && (!after || key > after)).sort(([a], [b]) => a.localeCompare(b))
      const entries = found.slice(0, limit).map(([key, value]) => ({ key, value: structuredClone(value) }))
      return { entries, ...(found.length > limit ? { next: entries.at(-1)!.key } : {}) }
    },
  }
}

test("inspection returns real scripts and paginated paths without source bodies", async () => {
  const first = await inspect(root, ".", 0, 2)
  const second = await inspect(root, ".", 2, 2)
  expect(first.indexedPaths).toBe(4)
  expect(first.instructions).toEqual(["AGENTS.md"])
  expect(first.nextOffset).toBe(2)
  expect(new Set([...first.paths, ...second.paths]).size).toBe(4)
  expect(first.packages[0].scripts).toContain("typecheck:tsc")
  expect(JSON.stringify(first)).not.toContain(initial.trim())
})

test("path-only page reuses current inventory without repeating the project summary", async () => {
  const full = await inspect(root, ".", 0, 2)
  const compact = await listPaths(root, ".", 0, 2)
  expect(compact.paths).toEqual(full.paths)
  expect(compact.indexedPaths).toBe(full.indexedPaths)
  expect(compact.nextOffset).toBe(2)
  expect(JSON.stringify(compact)).not.toContain("packages")
  expect(JSON.stringify(compact)).not.toContain("manifestErrors")
})

test("selected-file syntax index reports definitions and imports with bounded pagination", async () => {
  await writeFile(join(root, "src.ts"), 'import { ready as active } from "./dep"\nexport function run() { return active }\nclass Helper {}\nexport { active }\n')
  const index = createSymbolIndex(root)
  const first = await index("src.ts", 0, 1)
  expect(first.resolution).toBe("syntactic-only")
  expect(first.symbols).toEqual([{ name: "run", kind: "function", line: 2, exported: true }])
  expect(first.nextOffset).toBe(1)
  expect(first.imports).toEqual([{ module: "./dep", names: ["active"], line: 1 }])
  expect(first.exports).toEqual([{ names: ["active"], line: 4 }])
  const second = await index("src.ts", 1, 1)
  expect(second.cacheHit).toBe(true)
  expect(second.symbols[0]?.name).toBe("Helper")
  first.symbols[0]!.name = "poisoned"
  first.imports[0]!.names.push("poisoned")
  first.exports[0]!.names.push("poisoned")
  const reused = await index("src.ts", 0, 1)
  expect(reused.symbols[0]?.name).toBe("run")
  expect(reused.imports[0]?.names).toEqual(["active"])
  expect(reused.exports[0]?.names).toEqual(["active"])
})

test("syntax index invalidates equal-sized edits with restored mtime and rejects outside files", async () => {
  const index = createSymbolIndex(root)
  const first = await index("src.ts")
  const time = new Date(1_700_000_000_000)
  await writeFile(join(root, "src.ts"), initial.replace("value", "other"))
  await utimes(join(root, "src.ts"), time, time)
  const changed = await index("src.ts")
  expect(changed.cacheHit).toBe(false)
  expect(changed.hash).not.toBe(first.hash)
  expect(changed.symbols[0]?.name).toBe("other")
  expect((await index("src.ts")).cacheHit).toBe(true)
  await expect(index("../../outside.ts")).rejects.toThrow()
  await expect(index("package.json")).rejects.toThrow("TypeScript and JavaScript")
})

test("relationships resolve explicit cross-file definitions and references, then observe fresh edits", async () => {
  const dependency = join(root, "related.ts")
  const consumer = join(root, "consumer.ts")
  try {
    await writeFile(dependency, "export const target = 1\n")
    await writeFile(consumer, 'import { target as local } from "./related"\nexport const result = local + local\n')
    const first = await relations(root, "consumer.ts", ["related.ts"], 0, 1)
    expect(first.resolution).toBe("selected-files-only")
    expect(first.imports).toHaveLength(1)
    expect(first.imports[0].definition).toEqual({ path: "related.ts", line: 1 })
    expect(first.imports[0].references).toEqual([
      { path: "consumer.ts", line: 2 }, { path: "consumer.ts", line: 2 },
    ])
    const time = new Date(1_700_000_000_000)
    await writeFile(dependency, "export const absent = 1\n")
    await utimes(dependency, time, time)
    const changed = await relations(root, "consumer.ts", ["related.ts"])
    expect(changed.fingerprint).not.toBe(first.fingerprint)
    expect(changed.imports[0].definition).toBeNull()
    expect((await relations(root, "consumer.ts", [])).imports[0].definition).toBeNull()
  } finally {
    await rm(dependency, { force: true })
    await rm(consumer, { force: true })
  }
})

test("relationship cache reuses unchanged results without retaining caller mutations or stale source", async () => {
  const dependency = join(root, "cache-dependency.ts")
  const consumer = join(root, "cache-consumer.ts")
  try {
    await writeFile(dependency, "export const target = 1\n")
    await writeFile(consumer, 'import { target } from "./cache-dependency"\nexport const result = target\n')
    const index = createRelationshipIndex(root)
    const first = await index("cache-consumer.ts", ["cache-dependency.ts"])
    expect(first.cacheHit).toBe(false)
    const second = await index("cache-consumer.ts", ["cache-dependency.ts"])
    expect(second.cacheHit).toBe(true)
    expect(second.imports).toEqual(first.imports)
    second.imports[0].references.push({ path: "forged.ts", line: 99 })
    expect((await index("cache-consumer.ts", ["cache-dependency.ts"])).imports[0].references).not.toContainEqual({ path: "forged.ts", line: 99 })
    expect((await createRelationshipIndex(root)("cache-consumer.ts", ["cache-dependency.ts"])).cacheHit).toBe(false)
    const time = new Date(1_700_000_000_000)
    await writeFile(dependency, "export const absent = 1\n")
    await utimes(dependency, time, time)
    const changed = await index("cache-consumer.ts", ["cache-dependency.ts"])
    expect(changed.cacheHit).toBe(false)
    expect(changed.imports[0].definition).toBeNull()
    expect(changed.fingerprint).not.toBe(first.fingerprint)
  } finally {
    await rm(dependency, { force: true })
    await rm(consumer, { force: true })
  }
})

test("relationship cache evicts the least recently used file scope", async () => {
  const dependency = join(root, "eviction-dependency.ts")
  const consumers = Array.from({ length: 9 }, (_, index) => join(root, `eviction-${index}.ts`))
  try {
    await writeFile(dependency, "export const target = 1\n")
    await Promise.all(consumers.map((file) => writeFile(file, 'import { target } from "./eviction-dependency"\nexport const value = target\n')))
    const index = createRelationshipIndex(root)
    for (let offset = 0; offset < consumers.length; offset++) {
      const result = await index(`eviction-${offset}.ts`, ["eviction-dependency.ts"])
      expect(result.cacheHit).toBe(false)
    }
    expect((await index("eviction-1.ts", ["eviction-dependency.ts"])).cacheHit).toBe(true)
    expect((await index("eviction-0.ts", ["eviction-dependency.ts"])).cacheHit).toBe(false)
  } finally {
    await rm(dependency, { force: true })
    await Promise.all(consumers.map((file) => rm(file, { force: true })))
  }
})

test("parallel relationship reads share the completed result without coupling cancellation", async () => {
  const index = createRelationshipIndex(root)
  const [first, second] = await Promise.all([index("src.ts", []), index("src.ts", [])])
  expect([first.cacheHit, second.cacheHit].sort()).toEqual([false, true])
  const controller = new AbortController()
  controller.abort()
  const [aborted, healthy] = await Promise.allSettled([
    index("src.ts", [], 0, 60, controller.signal), index("src.ts", []),
  ])
  expect(aborted.status).toBe("rejected")
  expect(healthy.status).toBe("fulfilled")
})

test("relationships enforce selected workspace paths, size and cancellation", async () => {
  const file = join(root, "large.ts")
  const outside = await mkdtemp(join(tmpdir(), "rlzx-relations-outside-"))
  const link = join(root, "escape.ts")
  try {
    await writeFile(file, "a".repeat(256 * 1024 + 1))
    await writeFile(join(outside, "secret.ts"), "export const secret = 1\n")
    await symlink(join(outside, "secret.ts"), link)
    await expect(relations(root, "src.ts", ["large.ts"])).rejects.toThrow("256 KiB")
    await expect(relations(root, "src.ts", ["escape.ts"])).rejects.toThrow("outside")
    await expect(relations(root, "src.ts", Array(17).fill("src.ts"))).rejects.toThrow("at most 16")
    const controller = new AbortController()
    controller.abort()
    await expect(relations(root, "src.ts", [], 0, 60, controller.signal)).rejects.toThrow()
  } finally {
    await rm(file, { force: true })
    await rm(link, { force: true })
    await rm(outside, { recursive: true, force: true })
  }
})

test("scoped maps observe fresh manifests and changes relative to a nested Git workspace", async () => {
  const selected = join(root, "nested-project")
  await mkdir(join(selected, "src"), { recursive: true })
  const file = join(selected, "package.json")
  try {
    await writeFile(file, JSON.stringify({ name: "first", scripts: { test: "bun test" } }))
    await writeFile(join(selected, "src", "code.ts"), initial)
    const first = await inspect(selected, "src", 0, 10)
    expect(first.paths).toEqual(["code.ts"])
    expect(first.packages[0].name).toBe("first")
    expect(first.changes.map((change) => change.path)).toContain("src/code.ts")
    expect(first.changes.every((change) => !change.path.startsWith("nested-project/"))).toBe(true)
    const info = await Bun.file(file).stat()
    await writeFile(file, JSON.stringify({ name: "other", scripts: { lint: "bun lint" } }))
    await utimes(file, info.atime, info.mtime)
    const second = await inspect(selected, "src", 0, 10)
    expect(second.packages[0]).toEqual({ path: "package.json", name: "other", scripts: ["lint"] })
    expect(second.paths).toEqual(first.paths)
    await rm(join(selected, "src", "code.ts"))
    expect((await inspect(selected, "src", 0, 10)).paths).toEqual([])
  } finally { await rm(selected, { recursive: true, force: true }) }
})

test("verification discovers exact package commands and avoids duplicate type checks", async () => {
  const plan = await checks(root)
  expect(plan.checks.map((check) => check.command)).toEqual(["bun run typecheck:tsc", "bun run lint", "bun run test", "bun run build"])
  expect(plan.checks.every((check) => check.workdir === root)).toBe(true)
})

test("source state changes on equal-length edits even when mtime is restored", async () => {
  const before = await snapshot(root)
  const info = await Bun.file(join(root, "src.ts")).stat()
  await writeFile(join(root, "src.ts"), initial.replace("1", "2"))
  await utimes(join(root, "src.ts"), info.atime, info.mtime)
  expect((await snapshot(root)).fingerprint).not.toBe(before.fingerprint)
})

test("untracked source participates in freshness and secret files make it explicitly incomplete", async () => {
  const before = await snapshot(root)
  await writeFile(join(root, "new.ts"), "new code\n")
  expect((await snapshot(root)).fingerprint).not.toBe(before.fingerprint)
  await writeFile(join(root, ".env.private"), "TOKEN=not-for-model-context")
  const result = await snapshot(root)
  expect(result.complete).toBe(false)
  expect(result.unavailable).toContain(".env.private")
  expect(JSON.stringify(result)).not.toContain("not-for-model-context")
})

test("inspection rejects outside paths and symlink escapes", async () => {
  const outside = await mkdtemp(join(tmpdir(), "rlzx-outside-"))
  try {
    await expect(scopedPath(root, outside)).rejects.toThrow("outside")
    await symlink(outside, join(root, "link"), process.platform === "win32" ? "junction" : "dir")
    await expect(inspect(root, "link", 0, 2)).rejects.toThrow("outside")
    await expect(listPaths(root, "link", 0, 2)).rejects.toThrow("outside")
  } finally { await rm(outside, { recursive: true, force: true }) }
})

test("aborted inspection exits cooperatively", async () => {
  const controller = new AbortController()
  controller.abort()
  await expect(inspect(root, ".", 0, 2, controller.signal)).rejects.toThrow()
})

test("non-Git projects remain inspectable without traversing generated trees", async () => {
  const directory = await mkdtemp(join(tmpdir(), "rlzx-nongit-"))
  try {
    await mkdir(join(directory, "node_modules"))
    await writeFile(join(directory, "node_modules/ignored.js"), "dependency")
    await writeFile(join(directory, "app.py"), "print('hello')")
    const result = await inspect(directory, ".", 0, 10)
    expect(result.paths).toEqual(["app.py"])
    expect(result.head).toBeNull()
    expect((await checks(directory)).checks).toEqual([])
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test("no prepared evidence never implies a pass", async () => {
  expect((await createEvidence(root, memory()).report("s", true)).status).toBe("unprepared")
})

test("only exact prepared commands with actual zero exit results count as passed", async () => {
  const ledger = createEvidence(root, memory())
  const plan = await ledger.prepare("s", ".")
  for (const check of plan.checks) {
    await ledger.before("s", check.id, { command: check.command, workdir: root })
    await ledger.after("s", check.id, { status: "completed", metadata: { exit: 0, status: "exited" } })
  }
  expect((await ledger.report("s", true)).status).toBe("passed")
  expect((await ledger.report("s", false)).status).toBe("unknown")
  await writeFile(join(root, "src.ts"), initial.replace("1", "2"))
  expect((await ledger.report("s", true)).status).toBe("stale")
})

test("success masking and unexecuted commands do not create evidence", async () => {
  const ledger = createEvidence(root, memory())
  const plan = await ledger.prepare("s", ".")
  const check = plan.checks[0]
  await ledger.before("s", "masked", { command: `${check.command} || true`, workdir: root })
  await ledger.after("s", "masked", { status: "completed", metadata: { exit: 0 } })
  expect((await ledger.report("s", true)).status).toBe("not_run")
})

test("a check started on different source cannot verify the prepared source after restoration", async () => {
  const ledger = createEvidence(root, memory())
  const plan = await ledger.prepare("s", ".")
  const check = plan.checks[0]
  await writeFile(join(root, "src.ts"), initial.replace("1", "2"))
  await ledger.before("s", "different-source", { command: check.command, workdir: root })
  await writeFile(join(root, "src.ts"), initial)
  await ledger.after("s", "different-source", { status: "completed", metadata: { exit: 0 } })
  expect((await ledger.report("s", true)).checks[0].status).toBe("unknown")
})

test("a check completed on different source remains unverified after restoration", async () => {
  const ledger = createEvidence(root, memory())
  const plan = await ledger.prepare("s", ".")
  const check = plan.checks[0]
  await ledger.before("s", "changed-during-check", { command: check.command, workdir: root })
  await writeFile(join(root, "src.ts"), initial.replace("1", "2"))
  await ledger.after("s", "changed-during-check", { status: "completed", metadata: { exit: 0 } })
  await writeFile(join(root, "src.ts"), initial)
  expect((await ledger.report("s", true)).checks[0].status).toBe("unknown")
})

test("background completion checks source freshness before accepting a zero exit", async () => {
  const ledger = createEvidence(root, memory())
  const plan = await ledger.prepare("s", ".")
  const check = plan.checks[0]
  await ledger.before("s", "changed-background", { command: check.command, workdir: root })
  await ledger.after("s", "changed-background", { status: "completed", metadata: { status: "running", shellID: "changed-shell" } })
  await writeFile(join(root, "src.ts"), initial.replace("1", "2"))
  await ledger.exited("changed-shell", 0, "exited")
  await writeFile(join(root, "src.ts"), initial)
  await ledger.exited("changed-shell", 0, "exited")
  expect((await ledger.report("s", true)).checks[0].status).toBe("unknown")
})

test("legacy verification generations require new checks", async () => {
  const store = memory()
  const ledger = createEvidence(root, store)
  const plan = await ledger.prepare("s", ".")
  const generation = digest(`rlzx-evidence-v1\0${plan.fingerprint}`)
  await store.set(`${namespace(root, "s")}/plan`, { ...plan, generation })
  await store.set(`${namespace(root, "s")}/calls/${generation}/old`, {
    checkId: plan.checks[0].id, command: plan.checks[0].command, workdir: root,
    status: "passed", startedAt: 1, updatedAt: 2, exit: 0,
  })
  expect((await ledger.report("s", true)).status).toBe("unknown")
  expect((await ledger.prepare("s", ".")).generation).not.toBe(generation)
  expect((await ledger.report("s", true)).checks[0].status).toBe("not_run")
})

test("background shell evidence settles only on the real exit event", async () => {
  const ledger = createEvidence(root, memory())
  const plan = await ledger.prepare("s", ".")
  const check = plan.checks[0]
  await ledger.before("s", "bg", { command: check.command, workdir: root })
  await ledger.after("s", "bg", { status: "completed", metadata: { status: "running", shellID: "shell_1" } })
  expect((await ledger.report("s", true)).status).toBe("running")
  await ledger.exited("shell_1", 0, "exited")
  const report = await ledger.report("s", true)
  expect(report.checks[0].status).toBe("passed")
  expect(report.status).toBe("partial")
})

test.each([
  { status: "exited", exit: 1 }, { status: "timeout", exit: 0, timeout: true },
  { status: "killed", exit: 0, killed: true }, { status: "exited", exit: 0, signal: "SIGTERM" },
  { status: "timeout", exit: 0 }, { status: "killed", exit: 0 },
])("failed or interrupted process is not a success: $status", async (metadata) => {
  const ledger = createEvidence(root, memory())
  const plan = await ledger.prepare("s", ".")
  await ledger.before("s", "failed", { command: plan.checks[0].command, workdir: root })
  await ledger.after("s", "failed", { status: "completed", metadata })
  expect((await ledger.report("s", true)).status).toBe("failed")
})

test("durable records survive service reconstruction but stay workspace/session scoped", async () => {
  const store = memory()
  const ledger = createEvidence(root, store)
  const plan = await ledger.prepare("s", ".")
  await ledger.before("s", "call", { command: plan.checks[0].command, workdir: root })
  await ledger.after("s", "call", { status: "completed", metadata: { exit: 0 } })
  expect((await createEvidence(root, store).report("s", true)).checks[0].status).toBe("passed")
  expect((await createEvidence(root, store).report("another-session", true)).status).toBe("unprepared")
  expect((await createEvidence(root + "-other", store).report("s", true)).status).toBe("unprepared")
  expect(namespace(root, "s")).not.toBe(namespace(root + "-other", "s"))
})

test("identical preparation reuses evidence and keeps earlier failures visible", async () => {
  const ledger = createEvidence(root, memory())
  const plan = await ledger.prepare("s", ".")
  const check = plan.checks[0]
  for (const id of ["first-failure", "second-failure"]) {
    await ledger.before("s", id, { command: check.command, workdir: root })
    await ledger.after("s", id, { status: "completed", metadata: { exit: 1 }, content: "same actual error" })
  }
  for (const check of plan.checks) {
    await ledger.before("s", `pass-${check.id}`, { command: check.command, workdir: root })
    await ledger.after("s", `pass-${check.id}`, { status: "completed", metadata: { exit: 0 } })
  }
  expect((await ledger.prepare("s", ".")).generation).toBe(plan.generation)
  const report = await ledger.report("s", true)
  expect(report.status).toBe("inconsistent")
  expect(report.checks[0].repeatedFailure).toBe(true)
  expect(await readFile(join(root, "src.ts"), "utf8")).toBe(initial)
})

test("preparing another package retains results for the same source state", async () => {
  const directory = await mkdtemp(join(tmpdir(), "rlzx-multi-"))
  try {
    for (const path of ["a", "b"]) {
      await mkdir(join(directory, path))
      await writeFile(join(directory, path, "package.json"), JSON.stringify({ name: path, scripts: { test: "bun test" } }))
    }
    const ledger = createEvidence(directory, memory())
    const first = await ledger.prepare("s", "a")
    await ledger.before("s", "a-pass", { command: first.checks[0].command, workdir: first.checks[0].workdir })
    await ledger.after("s", "a-pass", { status: "completed", metadata: { exit: 0 } })
    const second = await ledger.prepare("s", "b")
    expect(second.generation).toBe(first.generation)
    expect(second.checks.length).toBe(2)
    const report = await ledger.report("s", true)
    expect(report.status).toBe("partial")
    expect(report.checks.map((check) => check.status)).toEqual(["passed", "not_run"])
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test("a selected ignored folder inside Git is inspected and fingerprinted", async () => {
  const directory = join(root, "node_modules")
  const selected = join(directory, "selected")
  try {
    await mkdir(selected, { recursive: true })
    await writeFile(join(selected, "code.ts"), initial)
    expect((await inspect(selected, ".", 0, 10)).paths).toEqual(["code.ts"])
    const before = await snapshot(selected)
    await writeFile(join(selected, "code.ts"), initial.replace("1", "2"))
    expect((await snapshot(selected)).fingerprint).not.toBe(before.fingerprint)
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test("malformed manifests report an explicit error while retaining the source map", async () => {
  const directory = await mkdtemp(join(tmpdir(), "rlzx-malformed-"))
  try {
    await writeFile(join(directory, "package.json"), "{broken")
    await writeFile(join(directory, "app.py"), "pass")
    const result = await inspect(directory, ".", 0, 10)
    expect(result.paths).toContain("app.py")
    expect(result.manifestErrors[0].path).toBe("package.json")
    expect(result.impact.complete).toBe(false)
  } finally { await rm(directory, { recursive: true, force: true }) }
})

test("declared dependency impact traverses cycles and reports conservative global impact", () => {
  const packages = [
    { path: "package.json", name: "root", dependencies: [] },
    { path: "packages/a/package.json", name: "a", dependencies: ["b"] },
    { path: "packages/b/package.json", name: "b", dependencies: ["a"] },
    { path: "packages/app/package.json", name: "app", dependencies: ["a"] },
    { path: "packages/other/package.json", name: "other", dependencies: [] },
  ]
  const result = impact(packages, [{ path: "packages/a/src.ts" }], true)
  expect(result.direct).toEqual(["packages/a/package.json"])
  expect(result.affected).toEqual(["packages/a/package.json", "packages/app/package.json", "packages/b/package.json"])
  expect(result.complete).toBe(true)
  expect(impact(packages, [{ path: "bun.lock" }], true).affected.length).toBe(packages.length)
  expect(impact([...packages, { path: "duplicate/package.json", name: "a", dependencies: [] }], [], true).complete).toBe(false)
  expect(impact(packages, [], false).complete).toBe(false)
})
