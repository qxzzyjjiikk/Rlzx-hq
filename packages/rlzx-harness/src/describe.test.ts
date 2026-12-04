import { expect, test } from "bun:test"
import { addShellDescription } from "./describe"

type Schema = { properties: Record<string, { type: string; description?: string }>; required: string[] }

const shell = () => ({
  description: "Execute a shell command.",
  input: {
    type: "object",
    properties: { command: { type: "string" }, workdir: { type: "string" } },
    required: ["command"],
    additionalProperties: false,
  } as Schema,
})

test("adds an optional description argument to the shell tool", () => {
  const tools = { shell: shell() }

  expect(addShellDescription(tools, false)).toBe(true)

  const input = tools.shell.input
  expect(input.properties.description?.type).toBe("string")
  expect(input.properties.description?.description).not.toContain("Thai")
  expect(input.required).toEqual(["command"])
  expect(Object.keys(input.properties)).toEqual(["command", "workdir", "description"])
})

test("asks for Thai when the thinking language is Thai", () => {
  const tools = { shell: shell() }

  addShellDescription(tools, true)

  expect(tools.shell.input.properties.description?.description).toContain("Write it in Thai")
})

test("leaves other tools, missing shells and an existing description alone", () => {
  const other = { read: shell() }
  expect(addShellDescription(other, false)).toBe(false)
  expect(Object.keys(other.read.input.properties)).toEqual(["command", "workdir"])

  expect(addShellDescription({}, false)).toBe(false)

  const has = shell()
  Object.assign(has.input.properties, { description: { type: "string" } })
  const before = JSON.stringify(has)
  expect(addShellDescription({ shell: has }, false)).toBe(false)
  expect(JSON.stringify(has)).toBe(before)

  expect(addShellDescription({ shell: { description: "x", input: { type: "object" } } }, false)).toBe(false)
  expect(addShellDescription({ shell: { description: "x", input: null } }, false)).toBe(false)
})

test("the same schema is produced each step so the prompt cache holds", () => {
  const a = { shell: shell() }
  const b = { shell: shell() }

  addShellDescription(a, true)
  addShellDescription(b, true)

  expect(JSON.stringify(a)).toBe(JSON.stringify(b))
})
