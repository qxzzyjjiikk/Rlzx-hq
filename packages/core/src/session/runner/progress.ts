export * as SessionProgress from "./progress.js"

import { createHash } from "node:crypto"
import type { SessionMessage } from "../message.js"

const rounds = 3
const maxPeriod = 3
const maxBytes = 128 * 1024

/** Derive the guard from durable history, so restarting the runner does not reset its evidence. */
export function repeatedCycle(messages: readonly SessionMessage.Info[]) {
  const recent: string[] = []
  for (let index = messages.length - 1; index >= 0 && recent.length < rounds * maxPeriod; index--) {
    const message = messages[index]
    // User steering, context updates and compaction establish a new analysis boundary.
    if (message.type !== "assistant") break
    if (message.snapshot?.files?.length || !message.time.completed) break
    const signature = roundSignature(message)
    if (!signature) break
    recent.push(signature)
  }
  for (let period = 1; period <= maxPeriod; period++) {
    if (recent.length < rounds * period) continue
    if (recent.slice(0, rounds * period).every((value, index) => value === recent[index % period]))
      return { period, rounds, steps: rounds * period }
  }
}

function roundSignature(message: SessionMessage.Assistant) {
  const tools = message.content.filter((part) => part.type === "tool")
  if (!tools.length) return
  const values: unknown[] = []
  for (const tool of tools) {
    const state = tool.state
    if (state.status !== "completed" && state.status !== "error") return
    // Polling a live shell/job is waiting, not evidence of a completed no-progress cycle.
    if (state.metadata?.status === "running" || state.metadata?.status === "pending") return
    if (state.content?.some((part) => part.type !== "text")) return
    values.push([
      tool.name,
      state.input,
      state.status,
      state.status === "error" ? state.error : state.content,
      state.metadata?.status,
      state.metadata?.exit,
      state.metadata?.signal,
      state.metadata?.killed,
      state.metadata?.timeout,
    ])
  }
  let budget = maxBytes
  try {
    const text = JSON.stringify(values, (key, value: unknown) => {
      budget -= Buffer.byteLength(key) + 6
      if (typeof value === "string") budget -= Buffer.byteLength(value)
      if (budget < 0) throw new Error("Progress comparison budget exceeded")
      if (value && typeof value === "object" && !Array.isArray(value)) {
        const keys = Object.keys(value).sort()
        budget -= keys.length * 6
        if (budget < 0) throw new Error("Progress comparison budget exceeded")
        return Object.fromEntries(
          keys.map((key) => {
            const property = Object.getOwnPropertyDescriptor(value, key)
            if (!property || !("value" in property)) throw new Error("Non-data tool value cannot prove a cycle")
            return [key, property.value]
          }),
        )
      }
      return value
    })
    if (Buffer.byteLength(text) > maxBytes) return
    return createHash("sha256").update(text).digest("hex")
  } catch {
    // Unknown/oversized outcomes are never treated as proof of repeated work.
    return
  }
}
