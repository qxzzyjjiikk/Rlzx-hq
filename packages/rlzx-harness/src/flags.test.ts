import { expect, test } from "bun:test"
import { readFlags } from "./flags"

test("flags use documented defaults and accept 1/0, true/false and on/off in any case", () => {
  const warnings: string[] = []
  const warn = (message: string) => warnings.push(message)
  expect(readFlags({}, warn)).toMatchObject({ RLZX_LOOP_WARNING: true, RLZX_SPLIT_TOOLS: true, RLZX_READ_DEDUP: false })
  expect(readFlags({ RLZX_LOOP_WARNING: "0", RLZX_READ_DEDUP: "1" }, warn)).toMatchObject({
    RLZX_LOOP_WARNING: false,
    RLZX_READ_DEDUP: true,
  })
  expect(warnings).toEqual([])
  // An invalid value disables that one feature, names it, and leaves the others alone.
  expect(readFlags({ RLZX_LOOP_WARNING: "yes", RLZX_SPLIT_TOOLS: "" }, warn)).toMatchObject({
    RLZX_LOOP_WARNING: false,
    RLZX_SPLIT_TOOLS: true,
  })
  expect(warnings).toHaveLength(1)
  expect(warnings[0]).toContain("RLZX_LOOP_WARNING")
})

test("true, false, on and off are understood so a natural spelling never silently disables a feature", () => {
  const warnings: string[] = []
  const warn = (message: string) => warnings.push(message)
  expect(readFlags({ RLZX_LOOP_WARNING: "TRUE", RLZX_READ_DEDUP: "On", RLZX_SPLIT_TOOLS: "false", RLZX_SHAPE_OUTPUT: "OFF" }, warn)).toMatchObject({
    RLZX_LOOP_WARNING: true,
    RLZX_READ_DEDUP: true,
    RLZX_SPLIT_TOOLS: false,
    RLZX_SHAPE_OUTPUT: false,
  })
  expect(warnings).toEqual([])
  expect(readFlags({ RLZX_READ_DEDUP: "yes" }, warn).RLZX_READ_DEDUP).toBe(false)
  expect(warnings[0]).toContain("RLZX_READ_DEDUP")
})
