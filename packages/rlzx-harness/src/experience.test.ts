import { expect, test } from "bun:test"
import type { Plugin } from "@opencode/plugin"
import type { Schema } from "effect"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createEvidence } from "./evidence"
import { createExperience } from "./experience"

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

test("experience requires real observed evidence, persists a review-only proposal and detects stale revisions", async () => {
  const root = await mkdtemp(join(tmpdir(), "rlzx-experience-"))
  try {
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({ scripts: { check: "bun --version" }, packageManager: "bun@1.4.4" }),
    )
    await writeFile(join(root, "runtime.ts"), "export const result = 1\n")
    const saved = storage()
    const evidence = createEvidence(root, saved)
    const experience = createExperience(root, saved)
    const report = () => evidence.report("s", true)
    const read = async () => undefined
    await expect(
      experience.propose("s", "Check native results before retrying", "runtime.ts", report, read),
    ).rejects.toThrow("observed")
    await evidence.prepare("s", ".")
    await evidence.before("s", "check", { command: "bun run check" })
    await expect(experience.propose("s", "Wait for pending checks", "runtime.ts", report, read)).rejects.toThrow(
      "settled",
    )
    await evidence.after("s", "check", { status: "completed", metadata: { exit: 1 }, content: "Test failure" })
    const result = await experience.propose("s", "Inspect failed checks before retrying", "runtime.ts", report, read)
    expect(result.proposal).toMatchObject({
      state: "pending-review",
      evidence: { outcome: "failed", checks: [{ status: "failed", attempts: 1 }] },
    })
    const duplicate = await experience.propose("s", "Inspect failed checks before retrying", "runtime.ts", report, read)
    expect(duplicate.proposal).toEqual(result.proposal)
    const restored = createExperience(root, saved)
    expect((await restored.list("s")).proposals[0]).toMatchObject({ stale: false, state: "pending-review" })
    expect((await restored.list("other")).total).toBe(0)
    expect((await createExperience(root + "-other", saved).forget("s", result.proposal.id)).removed).toBe(false)
    expect(restored).not.toHaveProperty("approve")
    expect(restored).not.toHaveProperty("activate")
    await writeFile(join(root, "other.ts"), "export const changed = true\n")
    expect((await restored.list("s")).proposals[0].stale).toBe(true)
    await expect(experience.propose("s", "Old outcome", "runtime.ts", report, read)).rejects.toThrow("fresh")
    expect((await restored.forget("s", result.proposal.id)).removed).toBe(true)
    expect((await restored.list("s")).total).toBe(0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test("experience enforces credential, permission, cancellation, response and evidence-change boundaries", async () => {
  const root = await mkdtemp(join(tmpdir(), "rlzx-experience-bounds-"))
  try {
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({ scripts: { check: "bun --version" }, packageManager: "bun@1.4.4" }),
    )
    const saved = storage()
    const evidence = createEvidence(root, saved)
    const experience = createExperience(root, saved)
    await evidence.prepare("s", ".")
    await evidence.before("s", "check", { command: "bun run check" })
    await evidence.after("s", "check", { status: "completed", metadata: { exit: 0 } })
    const report = () => evidence.report("s", true)
    const read = async () => undefined
    await expect(experience.propose("s", "password=exampleSecret", "package.json", report, read)).rejects.toThrow(
      "credential",
    )
    await expect(experience.propose("s", "x".repeat(2049), "package.json", report, read)).rejects.toThrow("2048")
    await expect(experience.propose("s", "Useful insight", "../outside.ts", report, read)).rejects.toThrow()
    await expect(
      experience.propose("s", "Useful insight", "package.json", report, async () => {
        throw new Error("denied")
      }),
    ).rejects.toThrow("denied")
    const stopped = AbortSignal.abort()
    await expect(experience.propose("s", "Useful insight", "package.json", report, read, stopped)).rejects.toThrow()
    await experience.propose("s", "Useful insight ".repeat(100), "package.json", report, read)
    await expect(experience.list("s", 1024)).rejects.toThrow("whole proposal")
    expect(Buffer.byteLength(JSON.stringify(await experience.list("s", 4000)))).toBeLessThanOrEqual(4000)
    await expect(
      experience.list("s", 4000, 0, async () => {
        throw new Error("denied")
      }),
    ).rejects.toThrow("denied")
    await expect(
      experience.propose("s", "Change during observation", "package.json", report, async () => {
        await writeFile(join(root, "changed.ts"), "export {}\n")
      }),
    ).rejects.toThrow("changed")
    expect((await experience.clear("s")).removed).toBe(1)
    expect((await experience.list("s")).total).toBe(0)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
