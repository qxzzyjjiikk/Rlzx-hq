import { expect, test } from "bun:test"
import { createLoopDetector } from "./loop"

test("identical tool outcomes trigger a session-local warning without blocking calls", () => {
  const detector = createLoopDetector()
  for (let index = 0; index < 3; index++) detector.observe({
    session: "first", id: `call-${index}`, tool: "shell", input: { command: "echo sensitive" },
    status: "completed", output: "sensitive",
  })
  expect(detector.warning("first")).toContain("same result three times")
  expect(detector.warning("first")).not.toContain("sensitive")
  expect(detector.warning("second")).toBeUndefined()
  detector.begin("first", "user-1")
  expect(detector.warning("first")).toBeDefined()
  detector.begin("first", "user-2")
  expect(detector.warning("first")).toBeUndefined()
  detector.observe({ session: "first", id: "call-3", tool: "shell", input: { command: "echo sensitive" }, status: "completed", output: "changed" })
  expect(detector.warning("first")).toBeUndefined()
})

test("duplicate events do not advance loop count and cancellation remains isolated", () => {
  const detector = createLoopDetector()
  const event = { session: "one", id: "call-1", tool: "read", input: { path: "a.ts" }, status: "completed" as const, output: "same" }
  detector.observe(event)
  detector.observe(event)
  detector.observe({ ...event, id: "call-2" })
  expect(detector.warning("one")).toBeUndefined()
  detector.observe({ ...event, id: "call-3" })
  expect(detector.warning("one")).toBeDefined()
  detector.observe({ ...event, session: "two", id: "other", output: "different" })
  expect(detector.warning("two")).toBeUndefined()
})

test("large results reset the streak and old sessions are evicted", () => {
  const detector = createLoopDetector()
  for (let index = 0; index < 3; index++) detector.observe({
    session: "old", id: `initial-${index}`, tool: "read", input: { path: "a" }, status: "completed", output: "same",
  })
  expect(detector.warning("old")).toBeDefined()
  detector.observe({ session: "old", id: "large", tool: "read", input: { path: "a" }, status: "completed", output: "x".repeat(129 * 1024) })
  expect(detector.warning("old")).toBeUndefined()
  for (let index = 0; index < 3; index++) detector.observe({
    session: "old", id: `nested-${index}`, tool: "read", input: { path: "a" }, status: "completed", output: { text: "same" },
  })
  expect(detector.warning("old")).toBeDefined()
  detector.observe({ session: "old", id: "nested-large", tool: "read", input: {}, status: "completed", output: [{ text: "x".repeat(129 * 1024) }] })
  expect(detector.warning("old")).toBeUndefined()
  for (let index = 0; index < 3; index++) detector.observe({
    session: "session-0", id: `kept-${index}`, tool: "read", input: {}, status: "completed", output: "ok",
  })
  expect(detector.warning("session-0")).toBeDefined()
  for (let index = 1; index < 257; index++) detector.observe({
    session: `session-${index}`, id: `call-${index}`, tool: "read", input: {}, status: "completed", output: "ok",
  })
  expect(detector.warning("session-0")).toBeUndefined()
})

test("oversized structured outputs stop traversal before the unused tail", () => {
  const detector = createLoopDetector()
  const output = Array<number>(200_000).fill(1)
  let tailReads = 0
  Object.defineProperty(output, 199_999, { enumerable: true, get: () => { tailReads++; return 1 } })
  detector.observe({ session: "bounded", id: "first", tool: "read", input: {}, status: "completed", output: "small" })
  detector.observe({ session: "bounded", id: "large", tool: "read", input: {}, status: "completed", output })
  expect(tailReads).toBe(0)
  expect(detector.warning("bounded")).toBeUndefined()
})
