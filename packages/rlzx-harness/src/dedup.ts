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
/** A pointer already sent to the model: it is only as good as the result it points at. */
type Issued = { source: string; hash: string; path: string }
type Session = { entries: Map<string, Entry>; issued: Map<string, Issued> }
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

export const orphaned = (id: string, path: string) =>
  `[RLZX: ${path} was read earlier by tool call ${id}, but that result is no longer in this conversation. Read it again if you need its content.]`

export function createReadDedup() {
  const sessions = new Map<string, Session>()
  const touch = (session: string) => {
    const known = sessions.get(session) ?? { entries: new Map<string, Entry>(), issued: new Map<string, Issued>() }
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
      const state = touch(input.session)
      const key = JSON.stringify([input.path, input.offset ?? null, input.limit ?? null])
      const hash = fingerprint(texts)
      const previous = state.entries.get(key)
      // A pointer that could not be repaired later is worse than the full result, so stop issuing them at the bound.
      if (previous?.verified && previous.hash === hash && previous.id !== input.id && state.issued.size < maxEntries) {
        state.issued.set(input.id, { source: previous.id, hash, path: input.path })
        return pointer(previous.id, input.path)
      }
      state.entries.delete(key)
      state.entries.set(key, { id: input.id, hash, verified: false })
      if (state.entries.size > maxEntries) state.entries.delete(state.entries.keys().next().value!)
      return undefined
    },
    /**
     * Keeps only entries whose recorded result is present, unchanged, in the messages about to be sent, and marks
     * those verified. Everything else (compacted away, pruned, rewritten) is dropped. A pointer already in the
     * history whose source is gone is rewritten in the outgoing messages to say so (on every request until the pointer
     * itself leaves the history), so the model is told to read the file again
     * instead of being sent to content it can no longer see.
     */
    verify(session: string, messages: Array<{ content?: unknown }>) {
      const state = sessions.get(session)
      if (!state || (state.entries.size === 0 && state.issued.size === 0)) return
      const wanted = new Set([
        ...Array.from(state.entries.values(), (entry) => entry.id),
        ...Array.from(state.issued, ([id, issued]) => [id, issued.source]).flat(),
      ])
      const present = new Map<string, string | undefined>()
      const parts = new Map<string, { message: number; part: number }>()
      messages.forEach((message, messageIndex) => {
        if (!Array.isArray(message.content)) return
        ;(message.content as readonly (Candidate & { type?: string })[]).forEach((part, partIndex) => {
          if (part.type !== "tool-result" || !wanted.has(part.id)) return
          const texts = storedTexts(part.result)
          present.set(part.id, texts && fingerprint(texts))
          parts.set(part.id, { message: messageIndex, part: partIndex })
        })
      })
      state.entries.forEach((entry, key) => {
        if (present.get(entry.id) === entry.hash) entry.verified = true
        else state.entries.delete(key)
      })
      state.issued.forEach((issued, id) => {
        const at = parts.get(id)
        // The pointer itself is gone from the history: nothing left to repair.
        if (!at) return void state.issued.delete(id)
        if (present.get(issued.source) === issued.hash) return
        const message = messages[at.message]!
        const content = (message.content as Array<Candidate & { type?: string }>).slice()
        content[at.part] = { ...content[at.part]!, result: { type: "text", value: orphaned(issued.source, issued.path) } }
        messages[at.message] = { ...message, content }
        // Kept: the stored history still holds the pointer, so every later request needs the same repair.
      })
    },
    clear(session: string) {
      sessions.delete(session)
    },
  }
}
