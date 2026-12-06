import { expect, test } from "bun:test"
import { slugify } from "../src/slug"

test("lowercases plain words", () => {
  expect(slugify("Hello")).toBe("hello")
})
