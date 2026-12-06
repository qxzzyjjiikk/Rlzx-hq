import { expect, test } from "bun:test"
import { slugify } from "../src/slug"

test("strips accents and collapses separators", () => {
  expect(slugify("Héllo   Wörld!")).toBe("hello-world")
  expect(slugify("  --Already--Slugged--  ")).toBe("already-slugged")
  expect(slugify("Crème brûlée & café 2")).toBe("creme-brulee-cafe-2")
  expect(slugify("")).toBe("")
})
