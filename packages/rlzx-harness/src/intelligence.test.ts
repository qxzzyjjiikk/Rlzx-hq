import { expect, test } from "bun:test"
import { failureCategory, rankSkills } from "./intelligence"

test("skill search ranks native metadata, flags duplicate bodies/name conflicts and never returns bodies", () => {
  const catalog = [
    { id: "one", name: "debugging", description: "Debug failing code", content: "private skill body" },
    { id: "two", name: "debugging-copy", description: "Debug failing code", content: "private skill body" },
    { id: "three", name: "debugging", description: "Debug failing code", content: "different workflow body" },
    { id: "design", name: "design", description: "Design visual layouts", content: "design instructions" },
  ]
  const result = rankSkills(catalog, "debug", 2048)
  expect(result.results[0].id).toBe("one")
  expect(result.results[0].version).toHaveLength(64)
  expect(result.results[0].bodyUtf8Bytes).toBe(Buffer.byteLength(catalog[0].content))
  expect(result.results[0].nameConflict).toBe(true)
  expect(result.duplicates).toEqual([{ id: "two", duplicateOf: "one" }])
  expect(JSON.stringify(result)).not.toContain("private skill body")
  expect(Buffer.byteLength(JSON.stringify(rankSkills(catalog, "debug", 1024)))).toBeLessThanOrEqual(1024)
  expect(() => rankSkills(catalog, "")).toThrow("query")
})

test("failure categories use subsystem codes without inventing a root cause", () => {
  expect(failureCategory("harness.no-progress")).toBe("runtime")
  expect(failureCategory("provider.context-overflow")).toBe("context")
  expect(failureCategory("provider.rate-limit")).toBe("provider")
  expect(failureCategory("tool.permission-denied")).toBe("permission")
  expect(failureCategory("tool.input-invalid")).toBe("tool")
  expect(failureCategory("unrecognized")).toBe("unknown")
})
