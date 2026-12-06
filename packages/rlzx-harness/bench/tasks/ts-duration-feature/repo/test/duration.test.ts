import { expect, test } from "bun:test"
import { formatDuration } from "../src/duration"

test("formats minutes and seconds", () => {
  expect(formatDuration(90_000)).toBe("1m30s")
})
