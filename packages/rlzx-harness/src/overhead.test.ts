import { afterAll, beforeAll, expect, test } from "bun:test"
import { measure } from "../script/overhead"
import { guidance } from "./guidance"

// The plugin reads its switches from the environment; pin the defaults so ambient RLZX_* values cannot skew the checks.
const ambient = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.startsWith("RLZX_")))
beforeAll(() => {
  for (const key of Object.keys(ambient)) delete process.env[key]
})
afterAll(() => {
  Object.assign(process.env, ambient)
})

test("overhead is measured from the registered tool definitions and sums consistently", async () => {
  const result = await measure()
  expect(result.tools.length).toBeGreaterThan(0)
  expect(result.guidanceBytes).toBe(Buffer.byteLength(guidance))
  expect(result.subtotal.descriptionBytes).toBe(result.tools.reduce((sum, tool) => sum + tool.descriptionBytes, 0))
  expect(result.subtotal.schemaBytes).toBe(result.tools.reduce((sum, tool) => sum + tool.schemaBytes, 0))
  expect(result.totalBytes).toBe(result.guidanceBytes + result.subtotal.descriptionBytes + result.subtotal.schemaBytes)
  expect(result.totalWithWrapperBytes).toBe(result.guidanceBytes + result.definitionBytes)
  // A definition carries its wrapper keys on top of the schema and description it wraps.
  for (const tool of result.tools) expect(tool.definitionBytes).toBeGreaterThan(tool.schemaBytes + tool.descriptionBytes)
})

test("overhead measurement is deterministic", async () => {
  const first = await measure()
  const second = await measure()
  expect(second).toEqual(first)
})
