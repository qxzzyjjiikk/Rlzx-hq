import type { Plugin } from "@opencode/plugin"
import { Schema } from "effect"
import { namespace } from "./evidence"
import { digest } from "./repository"
import { relative, resolve } from "node:path"
import { credential, readSource, sourceInfo } from "./source"

const Note = Schema.Struct({
  id: Schema.String,
  text: Schema.String,
  source: Schema.Literal("agent-note"),
  createdAt: Schema.Number,
  updatedAt: Schema.Number,
})
type Note = typeof Note.Type
const decode = Schema.decodeUnknownSync(Note)
const ProjectNote = Schema.Struct({
  ...Note.fields,
  originSession: Schema.String,
  kind: Schema.Literals(["note", "decision", "error"]),
  evidence: Schema.Struct({ path: Schema.String, hash: Schema.String }),
})
type ProjectNote = typeof ProjectNote.Type
const decodeProject = Schema.decodeUnknownSync(ProjectNote)
const maxNotes = 64
const maxBytes = 2 * 1024
type Storage = Plugin.Context["storage"]
type Authorize = (files: readonly string[]) => Promise<void>

/** Durable, current-session notes. The body is never injected into model context automatically. */
export function createMemory(root: string, storage: Storage) {
  const locks = new Map<string, Promise<void>>()
  const prefix = (session: string) => `${namespace(root, session)}/memory/`
  const projectPrefix = `workspace/${digest(root)}/project-memory/`
  const serialized = async <T>(session: string, run: () => Promise<T>) => {
    const previous = locks.get(session) ?? Promise.resolve()
    let release!: () => void
    const current = new Promise<void>((resolve) => {
      release = resolve
    })
    locks.set(session, current)
    await previous
    try {
      return await run()
    } finally {
      release()
      if (locks.get(session) === current) locks.delete(session)
    }
  }
  const notes = async (session: string) => {
    const listed = await storage.scan({ prefix: prefix(session), limit: maxNotes + 1 })
    if (listed.next || listed.entries.length > maxNotes) throw new Error("Session memory exceeds its storage limit")
    return listed.entries.map((entry) => decode(entry.value))
  }
  const projectNotes = async () => {
    const listed = await storage.scan({ prefix: projectPrefix, limit: maxNotes + 1 })
    if (listed.next || listed.entries.length > maxNotes) throw new Error("Project memory exceeds its storage limit")
    return listed.entries.map((entry) => decodeProject(entry.value))
  }
  return {
    async remember(session: string, text: string) {
      const value = text.trim()
      if (!value || Buffer.byteLength(value) > maxBytes) throw new Error("Memory note must be 1–2048 UTF-8 bytes")
      if (credential.test(value)) throw new Error("Memory note may contain a credential; remove it before saving")
      return serialized(session, async () => {
        const id = digest(value)
        const key = `${prefix(session)}${id}`
        const previous = await storage.get(key)
        if (!previous && (await notes(session)).length >= maxNotes)
          throw new Error("Session memory is full; forget an old note first")
        const now = Date.now()
        const note: Note = {
          id,
          text: value,
          source: "agent-note",
          createdAt: previous ? decode(previous).createdAt : now,
          updatedAt: now,
        }
        await storage.set(key, note)
        return {
          id,
          source: note.source,
          updatedAt: now,
          message: "Saved as an unverified agent note for this session only",
        }
      })
    },
    async recall(session: string, offset = 0, limit = 5, query = "") {
      if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 10)
        throw new Error("Memory recall requires offset >= 0 and limit 1–10")
      const needle = query.trim().toLowerCase()
      if (Buffer.byteLength(needle) > 120) throw new Error("Memory query must be at most 120 UTF-8 bytes")
      const all = (await notes(session))
        .filter((note) => !needle || note.text.toLowerCase().includes(needle))
        .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id))
      return {
        scope: "current-session-only",
        trust: "unverified agent notes; recheck facts against current sources",
        total: all.length,
        notes: all.slice(offset, offset + limit),
        nextOffset: offset + limit < all.length ? offset + limit : null,
      }
    },
    async forget(session: string, id: string) {
      if (!/^[a-f0-9]{64}$/.test(id)) throw new Error("Memory ID must be a SHA-256 hex digest")
      return serialized(session, async () => {
        const key = `${prefix(session)}${id}`
        const found = await storage.get(key)
        if (found) await storage.remove(key)
        return { removed: !!found }
      })
    },
    async clear(session: string) {
      return serialized(session, async () => {
        let removed = 0
        while (true) {
          const page = await storage.scan({ prefix: prefix(session), limit: 200 })
          for (const entry of page.entries) {
            await storage.remove(entry.key)
            removed++
          }
          if (!page.entries.length) return { removed }
        }
      })
    },
    async rememberProject(
      session: string,
      text: string,
      file: string,
      kind: ProjectNote["kind"] = "note",
      authorize?: Authorize,
      signal?: AbortSignal,
    ) {
      const value = text.trim()
      if (!value || Buffer.byteLength(value) > maxBytes) throw new Error("Memory note must be 1–2048 UTF-8 bytes")
      if (credential.test(value)) throw new Error("Memory note may contain a credential; remove it before saving")
      const info = await sourceInfo(root, file)
      await authorize?.([info.file])
      const source = await readSource(root, file, signal)
      const path = relative(root, source.file)
      return serialized("project", async () => {
        const id = digest(`${path}\0${value}`)
        const key = projectPrefix + id
        const previous = await storage.get(key)
        if (!previous && (await projectNotes()).length >= maxNotes)
          throw new Error("Project memory is full; forget an old note first")
        const now = Date.now()
        const note: ProjectNote = {
          id,
          text: value,
          source: "agent-note",
          kind,
          originSession: session,
          createdAt: previous ? decodeProject(previous).createdAt : now,
          updatedAt: now,
          evidence: { path, hash: source.hash },
        }
        await storage.set(key, note)
        return {
          id,
          scope: "current-project-only",
          evidence: note.evidence,
          trust: "unverified agent note; a source hash does not prove the claim",
          updatedAt: now,
        }
      })
    },
    async recallProject(offset = 0, limit = 5, query = "", budget = 6000, authorize?: Authorize, signal?: AbortSignal) {
      if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 10)
        throw new Error("Memory recall requires offset >= 0 and limit 1–10")
      if (!Number.isInteger(budget) || budget < 1024 || budget > 16_384)
        throw new Error("Memory budget must be 1024–16384 UTF-8 bytes")
      const needle = query.trim().toLowerCase()
      if (Buffer.byteLength(needle) > 120) throw new Error("Memory query must be at most 120 UTF-8 bytes")
      const all = (await projectNotes())
        .filter((note) => !needle || note.text.toLowerCase().includes(needle))
        .sort((a, b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id))
      const selected = all.slice(offset, offset + limit)
      const recalled = []
      for (const note of selected) {
        signal?.throwIfAborted()
        // Recheck permissions on the saved source before exposing a note linked to it.
        const info = await sourceInfo(root, note.evidence.path).catch(() => undefined)
        if (info) await authorize?.([info.file])
        else await authorize?.([resolve(root, note.evidence.path)])
        const source = info ? await readSource(root, note.evidence.path, signal).catch(() => undefined) : undefined
        signal?.throwIfAborted()
        recalled.push({
          ...note,
          stale: source?.hash !== note.evidence.hash,
          sourceState: !source ? "unavailable" : source.hash === note.evidence.hash ? "current" : "changed",
        })
      }
      const output = {
        scope: "current-project-only",
        trust: "unverified agent notes; source freshness is not semantic verification",
        total: all.length,
        notes: recalled,
        nextOffset: offset + recalled.length < all.length ? offset + recalled.length : null,
        budgetBytes: budget,
      }
      while (Buffer.byteLength(JSON.stringify(output)) > budget && recalled.length) {
        recalled.pop()
        output.nextOffset = offset + recalled.length
      }
      if (selected.length && !recalled.length)
        throw new Error("Memory budget is too small for the next whole note; increase the budget")
      return output
    },
    async forgetProject(id: string) {
      if (!/^[a-f0-9]{64}$/.test(id)) throw new Error("Memory ID must be a SHA-256 hex digest")
      return serialized("project", async () => {
        const found = await storage.get(projectPrefix + id)
        if (found) await storage.remove(projectPrefix + id)
        return { removed: !!found }
      })
    },
    async clearProject() {
      return serialized("project", async () => {
        const notes = await projectNotes()
        for (const note of notes) await storage.remove(projectPrefix + note.id)
        return { removed: notes.length }
      })
    },
  }
}
