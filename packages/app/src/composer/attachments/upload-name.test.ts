import { describe, expect, test } from "bun:test"
import { uploadFileName } from "./upload-name"

const bytes = (text: string) => new TextEncoder().encode(text).length

describe("uploadFileName", () => {
  test("leaves a name that fits untouched", () => {
    expect(uploadFileName("IMG_2014.jpeg")).toBe("IMG_2014.jpeg")
    expect(uploadFileName(`${"ก".repeat(60)}.pdf`)).toBe(`${"ก".repeat(60)}.pdf`)
  })

  test.each([
    ["a Thai name", `${"ก".repeat(120)}.png`, ".png"],
    ["an English name", `${"a".repeat(400)}.test.ts`, ".ts"],
    ["a name with no extension", "ข".repeat(300), ""],
    ["a name whose last dot starts a long tail", `${"a".repeat(300)}.${"b".repeat(40)}`, ""],
  ])("shortens %s to what the server accepts, keeping its extension and whole letters", (_, name, extension) => {
    const result = uploadFileName(name)

    expect(bytes(result)).toBeLessThanOrEqual(200)
    expect(bytes(result)).toBeGreaterThan(190)
    expect(name.startsWith(result.slice(0, result.length - extension.length))).toBe(true)
    expect(result.endsWith(extension)).toBe(true)
    expect(result).not.toContain("�")
  })
})
