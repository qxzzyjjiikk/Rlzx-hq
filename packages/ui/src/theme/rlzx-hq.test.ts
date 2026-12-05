import { describe, expect, test } from "bun:test"
import type { DesktopTheme, HexColor } from "./types"
import { contrastRatio } from "./color"
import { resolveThemeV2 } from "./v2/resolve"

const theme: DesktopTheme = await Bun.file(new URL("./themes/rlzx-hq.json", import.meta.url)).json()

describe("RLZX HQ theme accessibility", () => {
  test.each(["light", "dark"] as const)("%s has readable primary, secondary and accent text", (mode) => {
    const tokens = resolveThemeV2(theme)[mode]
    const background = tokens["v2-background-bg-base"] as HexColor

    for (const name of ["v2-text-text-base", "v2-text-text-muted", "v2-text-text-accent"] as const) {
      const foreground = tokens[name] as HexColor
      expect(foreground).toMatch(/^#[0-9a-f]{6}$/i)
      expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5)
    }
  })

  test("the primary action supports white text at AA contrast", () => {
    const tokens = resolveThemeV2(theme)

    expect(contrastRatio("#ffffff", tokens.dark["v2-background-bg-accent"] as HexColor)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio("#ffffff", tokens.light["v2-background-bg-accent"] as HexColor)).toBeGreaterThanOrEqual(4.5)
  })

  test("red is only for errors: the accent is not the old red", () => {
    for (const mode of ["light", "dark"] as const) {
      const palette = theme[mode]?.palette

      expect(palette?.accent).toBe("#7c3aed")
      expect(palette?.primary).toBe("#7c3aed")
      expect(palette?.error).toBe("#fc533a")
    }
  })
})
