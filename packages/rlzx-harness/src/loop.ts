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
const message = "The last tool call returned the same result three times. Reinspect the evidence and change approach or explain the blocker before repeating it. Keep the current permissions and user constraints."

/** Session-local, bounded no-progress signal. Only hashes are retained; native tools are never blocked. */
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
    observe(event: Observation) {
      const prior = sessions.get(event.session)
      if (prior?.id === event.id) return
      // Avoid turning large tool output into another large allocation just for this diagnostic.
      if (typeof event.output === "string" && event.output.length > maxResultBytes) {
        sessions.delete(event.session)
        return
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
      catch { sessions.delete(event.session); return }
      if (!serialized || Buffer.byteLength(serialized) > maxResultBytes) {
        sessions.delete(event.session)
        return
      }
      const signature = digest(serialized)
      const count = prior?.signature === signature ? Math.min(prior.count + 1, 3) : 1
      sessions.delete(event.session)
      if (sessions.size >= maxSessions) sessions.delete(sessions.keys().next().value!)
      sessions.set(event.session, { signature, count, id: event.id })
    },
    warning(session: string) { return sessions.get(session)?.count === 3 ? message : undefined },
  }
}
