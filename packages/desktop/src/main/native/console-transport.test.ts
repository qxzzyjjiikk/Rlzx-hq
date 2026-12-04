import { expect, test } from "bun:test"
import { protectConsoleTransport } from "./console-transport"

type TestConsoleTransport = { level: string | false; writeFn(message: string): void }

test.each(["EPIPE", "EIO"])("closed terminal %s cannot crash a packaged app", (code) => {
  const transport: TestConsoleTransport = {
    level: "silly",
    writeFn: (_message: string) => { throw Object.assign(new Error("terminal closed"), { code }) },
  }

  protectConsoleTransport(transport, true)
  expect(transport.level).toBe(false)
  expect(() => transport.writeFn("internal electron-log error")).not.toThrow()
})

test("an unrelated console failure still surfaces", () => {
  const failure = new Error("formatter failed")

  const transport: TestConsoleTransport = {
    level: "silly",
    writeFn: (_message: string) => { throw failure },
  }

  protectConsoleTransport(transport, false)
  expect(() => transport.writeFn("message")).toThrow(failure)
})

test("installing the guard twice does not stack wrappers", () => {
  let calls = 0

  const transport: TestConsoleTransport = {
    level: "silly",
    writeFn: () => { calls++ },
  }

  protectConsoleTransport(transport, false)
  const guarded = transport.writeFn

  protectConsoleTransport(transport, true)

  expect(transport.writeFn).toBe(guarded)
  expect(transport.level).toBe(false)
  transport.writeFn("message")
  expect(calls).toBe(1)
})
