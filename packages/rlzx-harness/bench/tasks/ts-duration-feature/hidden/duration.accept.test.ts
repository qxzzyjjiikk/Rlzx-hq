import { expect, test } from "bun:test"
import { parseDuration } from "../src/duration"

test("parses each unit and combinations", () => {
  expect(parseDuration("45s")).toBe(45_000)
  expect(parseDuration("2h")).toBe(7_200_000)
  expect(parseDuration("90m")).toBe(5_400_000)
  expect(parseDuration("1h30m")).toBe(5_400_000)
  expect(parseDuration("1h 5m 10s")).toBe(3_910_000)
  expect(parseDuration("250ms")).toBe(250)
  expect(parseDuration("10s 1m")).toBe(70_000)
})

test("rejects malformed input", () => {
  for (const bad of ["", "5", "3d", "1h1h", "-5s", "1.5h", "h", "5 s x"]) expect(() => parseDuration(bad)).toThrow()
})
