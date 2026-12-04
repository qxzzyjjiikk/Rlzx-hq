import { expect, test } from "bun:test"
import type { Plugin } from "@opencode/plugin"
import type { Schema } from "effect"
import { createMemory } from "./memory"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"

function storage(): Plugin.Context["storage"] {
  const values = new Map<string, Schema.Json>()
  return {
    async get(key) {
      return structuredClone(values.get(key))
    },
    async set(key, value) {
      values.set(key, structuredClone(value))
    },
    async remove(key) {
      values.delete(key)
    },
    async scan({ prefix, after, limit = 200 }) {
      const found = [...values]
        .filter(([key]) => key.startsWith(prefix) && (!after || key > after))
        .sort(([a], [b]) => a.localeCompare(b))
      const entries = found.slice(0, limit).map(([key, value]) => ({ key, value: structuredClone(value) }))
      return { entries, ...(found.length > limit ? { next: entries.at(-1)!.key } : {}) }
    },
  }
}

test("session notes survive a new memory instance and remain isolated by workspace and session", async () => {
  const saved = storage()
  const first = createMemory("/workspace/one", saved)
  const note = await first.remember("session-a", "Keep the acceptance criteria after compaction")
  expect(note.source).toBe("agent-note")
  expect((await createMemory("/workspace/one", saved).recall("session-a")).notes[0]?.text).toBe(
    "Keep the acceptance criteria after compaction",
  )
  expect((await first.recall("session-b")).total).toBe(0)
  expect((await createMemory("/workspace/two", saved).recall("session-a")).total).toBe(0)
  expect((await first.forget("session-b", note.id)).removed).toBe(false)
  expect((await first.forget("session-a", note.id)).removed).toBe(true)
  expect((await first.recall("session-a")).total).toBe(0)
  await first.remember("session-a", "temporary")
  expect((await first.clear("session-a")).removed).toBe(1)
  expect((await first.recall("session-a")).total).toBe(0)
})

test("notes are bounded, paginated, deduplicated and reject likely credentials", async () => {
  const memory = createMemory("/workspace/project", storage())
  await expect(memory.remember("s", "")).rejects.toThrow("1–2048")
  await expect(memory.remember("s", "x".repeat(2049))).rejects.toThrow("1–2048")
  await expect(memory.remember("s", "api_key=sk-abcdefghijklmnopqrstuvwxyz")).rejects.toThrow("credential")
  await expect(memory.forget("s", "bad-id")).rejects.toThrow("SHA-256")
  const first = await memory.remember("s", "stable note")
  expect((await memory.remember("s", " stable note ")).id).toBe(first.id)
  expect((await memory.recall("s")).total).toBe(1)
  const results = await Promise.all(Array.from({ length: 63 }, (_, index) => memory.remember("s", `note ${index}`)))
  expect(new Set(results.map((item) => item.id)).size).toBe(63)
  const page = await memory.recall("s", 0, 10)
  expect(page.scope).toBe("current-session-only")
  expect(page.total).toBe(64)
  expect(page.notes).toHaveLength(10)
  expect(page.nextOffset).toBe(10)
  expect((await memory.recall("s", 0, 5, "stable")).notes[0]?.text).toBe("stable note")
  await expect(memory.recall("s", 0, 11)).rejects.toThrow("1–10")
  await expect(memory.remember("s", "one note too many")).rejects.toThrow("full")
})

test("source-linked project notes survive sessions, stay workspace scoped and expose stale sources", async () => {
  const root = await mkdtemp(join(tmpdir(), "rlzx-project-memory-"))
  try {
    const saved = storage()
    const memory = createMemory(root, saved)
    await writeFile(join(root, "config.ts"), "export const runtime = 'bun'\n")
    const note = await memory.rememberProject("session-a", "Project uses Bun", "config.ts", "decision")
    expect(note.trust).toContain("unverified")
    const nextSession = createMemory(root, saved)
    const current = await nextSession.recallProject()
    expect(current.notes[0]).toMatchObject({
      originSession: "session-a",
      kind: "decision",
      stale: false,
      sourceState: "current",
    })
    expect((await nextSession.recall("session-b")).total).toBe(0)
    expect((await createMemory(root + "-other", saved).recallProject()).total).toBe(0)
    await writeFile(join(root, "config.ts"), "export const runtime = 'node'\n")
    expect((await nextSession.recallProject()).notes[0]).toMatchObject({ stale: true, sourceState: "changed" })
    await rm(join(root, "config.ts"))
    expect((await nextSession.recallProject()).notes[0]).toMatchObject({ stale: true, sourceState: "unavailable" })
    expect((await nextSession.forgetProject(note.id)).removed).toBe(true)
    expect((await nextSession.recallProject()).total).toBe(0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test("project notes enforce source permissions, credential exclusions and whole-note budgets", async () => {
  const root = await mkdtemp(join(tmpdir(), "rlzx-project-memory-budget-"))
  try {
    const memory = createMemory(root, storage())
    await writeFile(join(root, "source.ts"), "export const valid = true")
    await expect(memory.rememberProject("s", "ccsk-abcdefghijklmnopqrstuv", "source.ts")).rejects.toThrow("credential")
    await expect(
      memory.rememberProject("s", "fact", "source.ts", "note", async () => {
        throw new Error("denied")
      }),
    ).rejects.toThrow("denied")
    await memory.rememberProject("s", "Bounded note ".repeat(140), "source.ts")
    await expect(memory.recallProject(0, 5, "", 1024)).rejects.toThrow("whole note")
    const result = await memory.recallProject(0, 5, "Bounded", 4096)
    expect(Buffer.byteLength(JSON.stringify(result))).toBeLessThanOrEqual(4096)
    await expect(
      memory.recallProject(0, 5, "", 4096, async () => {
        throw new Error("denied")
      }),
    ).rejects.toThrow("denied")
    expect((await memory.clearProject()).removed).toBe(1)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
