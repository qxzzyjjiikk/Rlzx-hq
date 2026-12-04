import { describe, expect, test } from "bun:test"
import { currentLook, lookSettings, lookSwatches, looks } from "./look"

type ThemeFile = {
  light: { v2Overrides: Record<string, string> }
  dark: { v2Overrides: Record<string, string> }
}

const theme = (id: string): Promise<ThemeFile> =>
  Bun.file(new URL(`../../../../ui/src/theme/themes/${id}.json`, import.meta.url)).json()

describe("currentLook", () => {
  test("each look maps back to itself", () => {
    for (const look of looks) expect(currentLook(lookSettings[look].theme, lookSettings[look].scheme)).toBe(look)
  })

  test("the RLZX theme is a look in either scheme", () => {
    expect(currentLook("rlzx-alien", "light")).toBe("rlzx")
    expect(currentLook("rlzx-alien", "system")).toBe("rlzx")
  })

  test("a system scheme, another theme or none matches no card", () => {
    expect(currentLook("rlzx-hq", "system")).toBeUndefined()
    expect(currentLook("dracula", "dark")).toBeUndefined()
    expect(currentLook(undefined, "dark")).toBeUndefined()
  })
})

describe("lookSwatches", () => {
  test.each(looks)("%s matches its theme file", async (look) => {
    const { theme: id, scheme } = lookSettings[look]
    const tokens = (await theme(id))[scheme === "light" ? "light" : "dark"].v2Overrides
    const swatch: Record<string, string> = lookSwatches[look]

    expect(swatch.background).toBe(tokens["v2-background-bg-base"])
    expect(swatch.surface).toBe(tokens["v2-background-bg-layer-02"]!)
    expect(swatch.accent).toBe(tokens["v2-background-bg-accent"]!)
    expect(swatch.text).toBe(tokens["v2-text-text-base"]!)
  })
})
