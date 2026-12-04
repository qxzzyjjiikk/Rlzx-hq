import type { Plugin } from "@opencode/plugin"
import type { Schema } from "effect"

/** JSON-copying test/measurement adapter, never used by the production plugin. */
export function memoryStorage(): Plugin.Context["storage"] {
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
    async scan({ prefix, after, limit = 100 }) {
      const found = [...values]
        .filter(([key]) => key.startsWith(prefix) && (!after || key > after))
        .sort(([a], [b]) => a.localeCompare(b))
      const entries = found.slice(0, limit).map(([key, value]) => ({ key, value: structuredClone(value) }))
      return { entries, ...(found.length > limit ? { next: entries.at(-1)!.key } : {}) }
    },
  }
}
