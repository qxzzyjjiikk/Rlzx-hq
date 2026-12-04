import { digest } from "./repository"

/**
 * Replaces a repeated, byte-identical `read` result with a pointer to the earlier call, but only while that earlier
 * result is verifiably still in the model's context.
 *
 * Safety rests on one rule: a source entry may be used only after the context hook has seen the exact result it
 * recorded among the messages about to be sent. Compaction, revert, pruning or another plugin rewriting that result
 * make the fingerprint disappear or change, so the entry is dropped before it can be used. Equal content is required
 * as well, so an edit, a rename or a changed file never matches.
 */

const maxSessions = 256
const maxEntries = 128
const minBytes = 2048

type Entry = { id: string; hash: string; verified: boolean }
type Part = { readonly type: string; readonly text?: string }
type Candidate = { readonly id: string; readonly result: unknown }

/** The model-visible text of an execute result, or undefined when any part is not plain text. */
export const resultTexts = (content: unknown): string[] | undefined => {
  if (typeof content === "string") return [content]
  if (!Array.isArray(content)) return undefined
  const parts = content as readonly Part[]
  return parts.every((part) => part.type === "text" && typeof part.text === "string")
    ? parts.map((part) => part.text!)
    : undefined
}

/** The same text as Core stores it in a request message: `text` for one part, `content` for several. */
const storedTexts = (result: unknown): string[] | undefined => {
  const value = result as { type?: string; value?: unknown } | undefined
  if (value?.type === "text" && typeof value.value === "string") return [value.value]
  if (value?.type === "content") return resultTexts(value.value)
  return undefined
}

const fingerprint = (texts: string[]) => digest(JSON.stringify(texts))

export const pointer = (id: string, path: string) =>
  `[RLZX: ${path} is unchanged since tool call ${id}; the full result is already above in this conversation.]`

export function createReadDedup() {
  const sessions = new Map<string, Map<string, Entry>>()
  const touch = (session: string) => {
    const known = sessions.get(session) ?? new Map<string, Entry>()
    sessions.delete(session)
    sessions.set(session, known)
    if (sessions.size > maxSessions) sessions.delete(sessions.keys().next().value!)
    return known
  }
  return {
    /**
     * Returns the pointer text when this read repeats a verified earlier one. Otherwise remembers it as a future
     * source (unverified until the next context hook) and returns undefined.
     */
    record(input: { session: string; id: string; path: string; offset?: unknown; limit?: unknown; content: unknown }) {
      const texts = resultTexts(input.content)
      if (!texts || texts.reduce((sum, text) => sum + Buffer.byteLength(text), 0) < minBytes) return undefined
      const entries = touch(input.session)
      const key = JSON.stringify([input.path, input.offset ?? null, input.limit ?? null])
      const hash = fingerprint(texts)
      const previous = entries.get(key)
      if (previous?.verified && previous.hash === hash && previous.id !== input.id) return pointer(previous.id, input.path)
      entries.delete(key)
      entries.set(key, { id: input.id, hash, verified: false })
      if (entries.size > maxEntries) entries.delete(entries.keys().next().value!)
      return undefined
    },
    /**
     * Keeps only entries whose recorded result is present, unchanged, in the messages about to be sent, and marks
     * those verified. Everything else (compacted away, pruned, rewritten) is dropped.
     */
    verify(session: string, messages: ReadonlyArray<{ readonly content?: unknown }>) {
      const entries = sessions.get(session)
      if (!entries || entries.size === 0) return
      const wanted = new Set(Array.from(entries.values(), (entry) => entry.id))
      const present = new Map<string, string>()
      for (const message of messages) {
        if (!Array.isArray(message.content)) continue
        for (const part of message.content as readonly (Candidate & { type?: string })[]) {
          if (part.type !== "tool-result" || !wanted.has(part.id)) continue
          const texts = storedTexts(part.result)
          if (texts) present.set(part.id, fingerprint(texts))
        }
      }
      entries.forEach((entry, key) => {
        if (present.get(entry.id) === entry.hash) entry.verified = true
        else entries.delete(key)
      })
    },
    clear(session: string) {
      sessions.delete(session)
    },
  }
}
