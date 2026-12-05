import { describe, expect, test } from "bun:test"
import { createReadDedup, orphaned, pointer, resultTexts } from "./dedup"

const text = (label: string) => `${label}\n`.repeat(2000)
const stored = (id: string, value: string) => ({
  role: "tool",
  content: [{ type: "tool-result", id, name: "read", result: { type: "text", value } }],
})
const read = (dedup: ReturnType<typeof createReadDedup>, id: string, content: unknown, path = "a.ts", session = "s") =>
  dedup.record({ session, id, path, content })

describe("resultTexts", () => {
  test("accepts a string or all-text parts and rejects anything else", () => {
    expect(resultTexts("x")).toEqual(["x"])
    expect(resultTexts([{ type: "text", text: "x" }, { type: "text", text: "y" }])).toEqual(["x", "y"])
    expect(resultTexts([{ type: "text", text: "x" }, { type: "file" }])).toBeUndefined()
    expect(resultTexts(undefined)).toBeUndefined()
  })
})

describe("createReadDedup", () => {
  test("a string result and its stored single-part form are the same result", () => {
    const dedup = createReadDedup()
    const body = text("same")
    expect(read(dedup, "a", body)).toBeUndefined()
    dedup.verify("s", [stored("a", body)])
    expect(read(dedup, "b", [{ type: "text", text: body }])).toBe(pointer("a", "a.ts"))
  })

  test("multi-part results are matched through the stored `content` form", () => {
    const dedup = createReadDedup()
    const parts = [{ type: "text", text: text("one") }, { type: "text", text: text("two") }]
    read(dedup, "a", parts)
    dedup.verify("s", [
      { content: [{ type: "tool-result", id: "a", name: "read", result: { type: "content", value: parts } }] },
    ])
    expect(read(dedup, "b", parts)).toBeDefined()
  })

  test("an unverified entry is never used, and a repeat of the same call id is ignored", () => {
    const dedup = createReadDedup()
    const body = text("x")
    read(dedup, "a", body)
    expect(read(dedup, "b", body)).toBeUndefined()
    dedup.verify("s", [stored("b", body)])
    expect(read(dedup, "b", body)).toBeUndefined()
  })

  test("verification drops sources that are missing or changed, per session", () => {
    const dedup = createReadDedup()
    const body = text("x")
    read(dedup, "a", body)
    read(dedup, "other", body, "a.ts", "t")
    dedup.verify("s", [stored("a", `${body}!`)])
    expect(read(dedup, "b", body)).toBeUndefined()
    dedup.verify("t", [stored("other", body)])
    expect(read(dedup, "c", body, "a.ts", "t")).toBeDefined()
    expect(read(dedup, "d", body, "a.ts", "s")).toBeUndefined()
  })

  test("ignores results that are small, empty or not plain text", () => {
    const dedup = createReadDedup()
    for (const content of ["tiny", "", [], [{ type: "file" }]]) {
      read(dedup, "a", content)
      dedup.verify("s", [stored("a", typeof content === "string" ? content : "")])
      expect(read(dedup, "b", content)).toBeUndefined()
    }
  })

  test("path, offset and limit are part of the key", () => {
    const dedup = createReadDedup()
    const body = text("x")
    dedup.record({ session: "s", id: "a", path: "a.ts", offset: 1, limit: 10, content: body })
    dedup.verify("s", [stored("a", body)])
    expect(dedup.record({ session: "s", id: "b", path: "a.ts", offset: 2, limit: 10, content: body })).toBeUndefined()
    expect(dedup.record({ session: "s", id: "c", path: "b.ts", offset: 1, limit: 10, content: body })).toBeUndefined()
    expect(dedup.record({ session: "s", id: "d", path: "a.ts", offset: 1, limit: 10, content: body })).toBeDefined()
  })

  test("clear forgets a session", () => {
    const dedup = createReadDedup()
    const body = text("x")
    read(dedup, "a", body)
    dedup.verify("s", [stored("a", body)])
    dedup.clear("s")
    expect(read(dedup, "b", body)).toBeUndefined()
  })

  test("bounds entries per session and sessions overall", () => {
    const dedup = createReadDedup()
    const body = text("x")
    for (let index = 0; index < 200; index++) read(dedup, `id${index}`, body, `f${index}.ts`)
    dedup.verify("s", Array.from({ length: 200 }, (_, index) => stored(`id${index}`, body)))
    expect(read(dedup, "again0", body, "f0.ts")).toBeUndefined()
    expect(read(dedup, "again199", body, "f199.ts")).toBeDefined()
    for (let index = 0; index < 300; index++) read(dedup, "x", body, "a.ts", `session${index}`)
    dedup.verify("session0", [stored("x", body)])
    expect(read(dedup, "y", body, "a.ts", "session0")).toBeUndefined()
  })

  test("a pointer whose source is gone is rewritten on every request until the pointer leaves the history", () => {
    const dedup = createReadDedup()
    const body = text("x")
    read(dedup, "src", body)
    dedup.verify("s", [stored("src", body)])
    expect(read(dedup, "ptr", body)).toBe(pointer("src", "a.ts"))
    const pointerMessage = stored("ptr", pointer("src", "a.ts"))

    // Source still present: the pointer is left as it is.
    const intact = [stored("src", body), pointerMessage]
    dedup.verify("s", intact)
    expect(intact[1]).toBe(pointerMessage)

    // Source pruned or compacted away while the newer pointer stays: the pointer now says so.
    for (const history of [[stored("ptr", pointer("src", "a.ts"))], [stored("src", "[pruned]"), stored("ptr", pointer("src", "a.ts"))]]) {
      dedup.verify("s", history)
      const repaired = history.at(-1)!.content[0]!.result
      expect(repaired).toEqual({ type: "text", value: orphaned("src", "a.ts") })
    }

    // Later requests still carry the stored pointer, so the repair repeats; once the pointer is gone nothing is left to fix.
    const again = [stored("ptr", pointer("src", "a.ts"))]
    dedup.verify("s", again)
    expect(again[0]!.content[0]!.result).toEqual({ type: "text", value: orphaned("src", "a.ts") })
    expect(() => dedup.verify("s", [])).not.toThrow()
    const gone = [stored("other", "x")]
    dedup.verify("s", gone)
    expect(gone).toEqual([stored("other", "x")])
  })

  test("stops issuing pointers at the bound instead of issuing ones that could not be repaired", () => {
    const dedup = createReadDedup()
    const body = text("x")
    let pointers = 0
    const history: ReturnType<typeof stored>[] = []
    for (let index = 0; index < 160; index++) {
      read(dedup, `src${index}`, body, `f${index}.ts`)
      history.push(stored(`src${index}`, body))
      dedup.verify("s", history)
      const text = read(dedup, `ptr${index}`, body, `f${index}.ts`)
      if (text) pointers++
      history.push(stored(`ptr${index}`, text ?? body))
    }
    expect(pointers).toBeLessThanOrEqual(128)
  })
})
