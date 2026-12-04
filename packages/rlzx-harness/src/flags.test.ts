import { expect, test } from "bun:test"
import { readFlags } from "./flags"

test("flags use documented defaults and accept only 0 or 1", () => {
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
