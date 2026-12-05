import { attachText } from "./attach"
import { digest } from "./repository"

type Observation = {
  session: string
  id: string
  tool: string
  input: unknown
  status: "completed" | "error"
  output: unknown
}

const maxSessions = 256
const maxResultBytes = 128 * 1024
export const loopWarning = "The last tool call returned the same result three times. Reinspect the evidence and change approach or explain the blocker before repeating it. Keep the current permissions and user constraints."

/**
 * Session-local, bounded no-progress signal. Only hashes are retained; native tools are never blocked.
 * `observe` returns true on the call that makes the third identical outcome in a row, and again on every third one after
 * that (sixth, ninth, ...) while the streak continues; a changed outcome or a new user turn starts it over.
 * The caller attaches the warning to that call's result, never to the system prompt, which must stay byte-stable
 * so the provider's prompt cache keeps matching.
 */
export function createLoopDetector() {
  const sessions = new Map<string, { signature: string; count: number; id: string }>()
  const users = new Map<string, string>()
  return {
    begin(session: string, userMessage?: string) {
      if (!userMessage) return
      const previous = users.get(session)
      if (previous && previous !== userMessage) sessions.delete(session)
      users.delete(session)
      if (users.size >= maxSessions) users.delete(users.keys().next().value!)
      users.set(session, userMessage)
    },
    observe(event: Observation): boolean {
      const prior = sessions.get(event.session)
      if (prior?.id === event.id) return false
      // Avoid turning large tool output into another large allocation just for this diagnostic.
      if (typeof event.output === "string" && event.output.length > maxResultBytes) {
        sessions.delete(event.session)
        return false
      }
      let serialized: string | undefined
      try {
        // JSON.stringify otherwise visits an entire huge object before the final size check.
        // This estimate is intentionally conservative; a skipped diagnostic never blocks the tool.
        let remaining = maxResultBytes
        serialized = JSON.stringify([event.tool, event.input, event.status, event.output], (_key, value: unknown) => {
          remaining -= Buffer.byteLength(_key) + 6
          if (typeof value === "string") remaining -= Buffer.byteLength(value)
          else if (typeof value === "number" || typeof value === "boolean") remaining -= String(value).length
          if (remaining < 0) throw new Error("Tool result exceeds loop diagnostic budget")
          return value
        })
      }
      catch { sessions.delete(event.session); return false }
      if (!serialized || Buffer.byteLength(serialized) > maxResultBytes) {
        sessions.delete(event.session)
        return false
      }
      const signature = digest(serialized)
      const count = prior?.signature === signature ? prior.count + 1 : 1
      sessions.delete(event.session)
      if (sessions.size >= maxSessions) sessions.delete(sessions.keys().next().value!)
      sessions.set(event.session, { signature, count, id: event.id })
      // Third identical outcome, then again every third one, so a model that ignored the notice is told again.
      return count % 3 === 0 && prior?.signature === signature
    },
  }
}

/** Append the loop notice to a completed result, leaving its other fields untouched. Never used on the system prompt. */
export const attachLoopWarning = <
  Result extends { readonly content?: string | ReadonlyArray<unknown>; readonly output?: unknown },
>(
  result: Result,
): Result => attachText(result, loopWarning)

/**
 * Append the loop notice to a failed call's message. The original message stays intact as the prefix; the error
 * is rebuilt through its own constructor so it remains the same kind of error. Returns the input unchanged if that
 * is not possible.
 */
export const attachLoopWarningToError = <E extends { readonly message: string }>(error: E): E => {
  // Only real errors are rebuilt; anything else is returned as it came.
  if (!(error instanceof Error)) return error
  try {
    const Constructor = (error as unknown as { constructor: new (fields: Record<string, unknown>) => E }).constructor
    const fields = { ...(error as object), message: `${error.message}\n\n${loopWarning}` }
    const rebuilt = new Constructor(fields)
    return rebuilt.message.startsWith(error.message) ? rebuilt : error
  } catch {
    return error
  }
}
