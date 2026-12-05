import { expect, test } from "bun:test"
import { attachLoopWarning, attachLoopWarningToError, createLoopDetector, loopWarning } from "./loop"

type Event = Parameters<ReturnType<typeof createLoopDetector>["observe"]>[0]
const call = (overrides: Partial<Event> & { id: string }): Event => ({
  session: "first",
  tool: "shell",
  input: { command: "echo sensitive" },
  status: "completed",
  output: "sensitive",
  ...overrides,
})

test("the third identical outcome signals once, without blocking and without leaking content", () => {
  const detector = createLoopDetector()
  expect(detector.observe(call({ id: "call-0" }))).toBe(false)
  expect(detector.observe(call({ id: "call-1" }))).toBe(false)
  expect(detector.observe(call({ id: "call-2" }))).toBe(true)
  // Not on every further identical call: the next notice comes three outcomes later, if the streak is still going.
  expect(detector.observe(call({ id: "call-3" }))).toBe(false)
  expect(detector.observe(call({ id: "call-4" }))).toBe(false)
  expect(detector.observe(call({ id: "call-5" }))).toBe(true)
  expect(detector.observe(call({ id: "call-6" }))).toBe(false)
  expect(detector.observe(call({ id: "call-7" }))).toBe(false)
  expect(detector.observe(call({ id: "call-8" }))).toBe(true)
  // A different outcome ends the streak, so the next one needs three again.
  expect(detector.observe(call({ id: "call-9", output: "changed" }))).toBe(false)
  expect(detector.observe(call({ id: "call-10", output: "changed" }))).toBe(false)
  expect(detector.observe(call({ id: "call-11", output: "changed" }))).toBe(true)
  expect(loopWarning).toContain("same result three times")
  expect(loopWarning).not.toContain("sensitive")
})

test("a changed outcome, a new user turn or another session resets the streak", () => {
  const detector = createLoopDetector()
  detector.observe(call({ id: "a" }))
  detector.observe(call({ id: "b" }))
  expect(detector.observe(call({ id: "c", output: "changed" }))).toBe(false)
  expect(detector.observe(call({ id: "d" }))).toBe(false)
  expect(detector.observe(call({ id: "e" }))).toBe(false)
  expect(detector.observe(call({ id: "f" }))).toBe(true)

  detector.begin("first", "user-1")
  detector.observe(call({ id: "g" }))
  detector.observe(call({ id: "h" }))
  detector.begin("first", "user-2")
  expect(detector.observe(call({ id: "i" }))).toBe(false)

  detector.observe(call({ id: "j", session: "other" }))
  detector.observe(call({ id: "k", session: "other" }))
  expect(detector.observe(call({ id: "l", session: "second", output: "sensitive" }))).toBe(false)
})

test("duplicate events do not advance loop count and cancellation remains isolated", () => {
  const detector = createLoopDetector()
  const event = call({ session: "one", id: "call-1", tool: "read", input: { path: "a.ts" }, output: "same" })
  expect(detector.observe(event)).toBe(false)
  expect(detector.observe(event)).toBe(false)
  expect(detector.observe({ ...event, id: "call-2" })).toBe(false)
  expect(detector.observe({ ...event, id: "call-3" })).toBe(true)
  expect(detector.observe({ ...event, session: "two", id: "other", output: "different" })).toBe(false)
})

test("a retried error does not look like a loop of successes", () => {
  const detector = createLoopDetector()
  detector.observe(call({ id: "1", status: "error", output: "boom" }))
  detector.observe(call({ id: "2", status: "error", output: "boom" }))
  expect(detector.observe(call({ id: "3", status: "completed", output: "boom" }))).toBe(false)
})

test("large results reset the streak and old sessions are evicted", () => {
  const detector = createLoopDetector()
  const same = (id: string, session = "old", output: unknown = "same") =>
    detector.observe(call({ session, id, tool: "read", input: { path: "a" }, output }))
  same("initial-0")
  same("initial-1")
  expect(same("initial-2")).toBe(true)
  expect(same("large", "old", "x".repeat(129 * 1024))).toBe(false)
  same("nested-0", "old", { text: "same" })
  same("nested-1", "old", { text: "same" })
  expect(same("nested-2", "old", { text: "same" })).toBe(true)
  expect(same("nested-large", "old", [{ text: "x".repeat(129 * 1024) }])).toBe(false)

  same("kept-0", "session-0", "ok")
  same("kept-1", "session-0", "ok")
  for (let index = 1; index < 257; index++) same(`call-${index}`, `session-${index}`, "ok")
  // session-0 was evicted by the 256-session bound, so its two earlier calls no longer count.
  expect(same("kept-2", "session-0", "ok")).toBe(false)
})

test("oversized structured outputs stop traversal before the unused tail", () => {
  const detector = createLoopDetector()
  const output = Array<number>(200_000).fill(1)
  let tailReads = 0
  Object.defineProperty(output, 199_999, { enumerable: true, get: () => { tailReads++; return 1 } })
  detector.observe(call({ session: "bounded", id: "first", tool: "read", input: {}, output: "small" }))
  expect(detector.observe(call({ session: "bounded", id: "large", tool: "read", input: {}, output }))).toBe(false)
  expect(tailReads).toBe(0)
})

test("the notice is appended to string and block content and leaves other fields alone", () => {
  const metadata = { exit: 1 }
  const text = attachLoopWarning({ content: "output", metadata })
  expect(text).toEqual({ content: `output\n\n${loopWarning}`, metadata })
  const blocks = attachLoopWarning({ content: [{ type: "text", text: "a" }, { type: "image", url: "x" }], output: 1 })
  expect(blocks.content).toEqual([{ type: "text", text: "a" }, { type: "image", url: "x" }, { type: "text", text: loopWarning }])
  expect(blocks.output).toBe(1)
  // No content: Core shows the stringified output, so that text stays visible and the notice follows it.
  const bare: { output: unknown; content?: string | ReadonlyArray<unknown> } = { output: { ok: true } }
  expect(attachLoopWarning(bare).content).toEqual([{ type: "text", text: '{"ok":true}' }, { type: "text", text: loopWarning }])
  // Nothing at all to show: unchanged.
  const empty: { output?: unknown; content?: string } = {}
  expect(attachLoopWarning(empty)).toBe(empty)
})

test("a failed call keeps its original message and kind, with the notice appended", () => {
  class ToolFailure extends Error {
    constructor(readonly fields: { message: string; metadata?: Record<string, unknown> }) {
      super(fields.message)
      this.metadata = fields.metadata
    }
    metadata?: Record<string, unknown>
  }
  const original = new ToolFailure({ message: "boom", metadata: { status: 500 } })
  const annotated = attachLoopWarningToError(original)
  expect(annotated).toBeInstanceOf(ToolFailure)
  expect(annotated.message).toBe(`boom\n\n${loopWarning}`)
  expect(annotated.metadata).toEqual({ status: 500 })
  // A value that cannot be rebuilt is returned untouched rather than turned into something else.
  const plain = Object.freeze({ message: "plain" })
  expect(attachLoopWarningToError(plain)).toBe(plain)
})
