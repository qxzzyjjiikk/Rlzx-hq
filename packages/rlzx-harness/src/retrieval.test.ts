import { expect, test } from "bun:test"
import { mkdtemp, mkdir, readFile, rename, rm, stat, symlink, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createRetrieval } from "./retrieval"
import { digest } from "./repository"

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "rlzx-retrieval-"))
  await writeFile(join(root, "auth.ts"), "export function refreshSession() { return 'renewed' }\n")
  await writeFile(join(root, "worker.py"), "def refresh_token():\n    return 'renewed'\n")
  await writeFile(join(root, "server.go"), 'func unrelated() string { return "ready" }\n')
  return {
    root,
    async [Symbol.asyncDispose]() {
      await rm(root, { recursive: true, force: true })
    },
  }
}

test("retrieval ranks real multilingual sources and reuses unchanged analysis within an output budget", async () => {
  await using tmp = await fixture()
  const retrieve = createRetrieval(tmp.root)
  const authorized: string[] = []
  const first = await retrieve({
    query: "refreshSession",
    budget: 2048,
    authorize: async (files) => {
      authorized.push(...files)
    },
  })
  expect(first.results[0]).toMatchObject({
    path: "auth.ts",
    line: 1,
    hash: digest(await readFile(join(tmp.root, "auth.ts"), "utf8")),
  })
  expect(first.results[0].excerpt).toContain("function refreshSession")
  expect(first.results.some((item) => item.path === "worker.py")).toBe(true)
  expect(first.stats.fileReads).toBe(3)
  const second = await retrieve({
    query: "refreshSession",
    budget: 2048,
    authorize: async (files) => {
      authorized.push(...files)
    },
  })
  expect(second.stats.fileReads).toBe(0)
  expect(second.stats.cacheHits).toBe(3)
  expect(authorized).toHaveLength(6)
  expect(Buffer.byteLength(JSON.stringify(second))).toBeLessThanOrEqual(2048)
  expect(second.complete).toBe(true)
})

test("incremental retrieval detects same-size edits with restored mtime, renames and deletions", async () => {
  await using tmp = await fixture()
  const retrieve = createRetrieval(tmp.root)
  const initial = await retrieve({ query: "refreshSession" })
  const time = await stat(join(tmp.root, "auth.ts"))
  await writeFile(join(tmp.root, "auth.ts"), "export function changedSession() { return 'renewed' }\n")
  await utimes(join(tmp.root, "auth.ts"), time.atime, time.mtime)
  const edited = await retrieve({ query: "changedSession" })
  expect(edited.stats.fileReads).toBe(1)
  expect(edited.results[0].hash).not.toBe(initial.results[0].hash)
  await rename(join(tmp.root, "auth.ts"), join(tmp.root, "renamed.ts"))
  const renamed = await retrieve({ query: "changedSession" })
  expect(renamed.results.some((item) => item.path === "auth.ts")).toBe(false)
  expect(renamed.results[0].path).toBe("renamed.ts")
  await rm(join(tmp.root, "renamed.ts"))
  expect((await retrieve({ query: "changedSession" })).results.some((item) => item.path === "renamed.ts")).toBe(false)
})

test("retrieval excludes credentials, generated sources and escapes and respects current permissions", async () => {
  await using tmp = await fixture()
  const outside = await mkdtemp(join(tmpdir(), "rlzx-retrieval-outside-"))
  try {
    await writeFile(join(tmp.root, ".env"), "api_key=ccsk-abcdefghijklmnopqrstuv")
    await writeFile(join(tmp.root, "secret.ts"), "const key = 'ccsk-abcdefghijklmnopqrstuv'")
    await writeFile(join(outside, "outside.ts"), "const forbidden = 'refreshSession'")
    await symlink(join(outside, "outside.ts"), join(tmp.root, "escape.ts"))
    await mkdir(join(tmp.root, "node_modules"))
    await writeFile(join(tmp.root, "node_modules", "generated.ts"), "const hidden = 'refreshSession'")
    const retrieve = createRetrieval(tmp.root)
    const result = await retrieve({ query: "refreshSession" })
    expect(result.results.map((item) => item.path)).not.toContain("escape.ts")
    expect(JSON.stringify(result)).not.toContain("ccsk-")
    expect(JSON.stringify(result)).not.toContain("generated.ts")
    expect(result.complete).toBe(false)
    await expect(
      retrieve({
        query: "refreshSession",
        authorize: async () => {
          throw new Error("read denied")
        },
      }),
    ).rejects.toThrow("read denied")
    await expect(retrieve({ query: "refreshSession", path: outside })).rejects.toThrow("outside")
    const controller = new AbortController()
    controller.abort()
    expect(() => retrieve({ query: "refreshSession", signal: controller.signal })).toThrow()
  } finally {
    await rm(outside, { recursive: true, force: true })
  }
})

test("retrieval deduplicates identical source and bounds UTF-8 output and individual file reads", async () => {
  await using tmp = await fixture()
  await writeFile(join(tmp.root, "copy.ts"), await readFile(join(tmp.root, "auth.ts")))
  await writeFile(join(tmp.root, "large.ts"), "target".repeat(50_000))
  await writeFile(join(tmp.root, "thai.ts"), "const target = 'ทดสอบ'.repeat(500);\n".repeat(50))
  const retrieve = createRetrieval(tmp.root)
  const result = await retrieve({ query: "target refresh", limit: 20, budget: 1024 })
  expect(Buffer.byteLength(JSON.stringify(result))).toBeLessThanOrEqual(1024)
  const full = await retrieve({ query: "refreshSession", budget: 16_384 })
  expect(full.results.filter((item) => item.path === "auth.ts" || item.path === "copy.ts")).toHaveLength(1)
  expect(full.results.some((item) => item.path === "large.ts")).toBe(false)
  await expect(retrieve({ query: "", budget: 1024 })).rejects.toThrow("query")
  await expect(retrieve({ query: "target", budget: 200 })).rejects.toThrow("budget")
})

test("retrieval respects ignore rules before the first Git commit", async () => {
  await using tmp = await fixture()
  const child = Bun.spawn(["git", "-C", tmp.root, "init", "-q"], { stdout: "pipe", stderr: "pipe" })
  expect(await child.exited).toBe(0)
  await writeFile(join(tmp.root, ".gitignore"), "ignored/\n")
  await mkdir(join(tmp.root, "ignored"))
  await writeFile(join(tmp.root, "ignored", "private.ts"), "const privateNeedle = 'must not index'")
  const result = await createRetrieval(tmp.root)({ query: "privateNeedle" })
  expect(result.results).toHaveLength(0)
  expect(result.coverage.eligiblePaths).toBe(3)
})

test("bounded excerpts keep the match visible after oversized neighboring lines and long prefixes", async () => {
  await using tmp = await fixture()
  await writeFile(join(tmp.root, "long.ts"), "//" + "x".repeat(5000) + "\nexport function needleProof() {}\n")
  await writeFile(join(tmp.root, "inline.ts"), "/*" + "x".repeat(5000) + "*/ export const needleProof = true\n")
  const result = await createRetrieval(tmp.root)({ query: "needleProof", budget: 6000 })
  expect(result.results).toHaveLength(2)
  expect(result.results.every((item) => item.excerpt.includes("needleProof"))).toBe(true)
})
