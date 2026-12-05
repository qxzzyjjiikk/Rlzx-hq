import { describe, expect, test } from "bun:test"
import type { DesktopTheme, HexColor } from "./types"
import { contrastRatio } from "./color"
import { resolveThemeV2 } from "./v2/resolve"

const theme: DesktopTheme = await Bun.file(new URL("./themes/rlzx-alien.json", import.meta.url)).json()

describe("RLZX Alien theme accessibility", () => {
  test.each(["light", "dark"] as const)("%s has readable primary, secondary, faint and accent text", (mode) => {
    const tokens = resolveThemeV2(theme)[mode]
    const background = tokens["v2-background-bg-base"] as HexColor

    for (const name of [
      "v2-text-text-base",
      "v2-text-text-muted",
      "v2-text-text-faint",
      "v2-text-text-accent",
    ] as const) {
      const foreground = tokens[name] as HexColor
      expect(foreground).toMatch(/^#[0-9a-f]{6}$/i)
      expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5)
    }
  })

  test("text on the primary action is readable in both modes", () => {
    const tokens = resolveThemeV2(theme)

    for (const mode of ["light", "dark"] as const) {
      const accent = tokens[mode]["v2-background-bg-accent"] as HexColor
      const text = tokens[mode]["v2-text-text-contrast"] as HexColor

      expect(contrastRatio(text, accent)).toBeGreaterThanOrEqual(4.5)
    }
  })

  test("red stays reserved for errors", () => {
    for (const mode of ["light", "dark"] as const) {
      const palette = theme[mode]?.palette

      expect(palette?.error).toBe("#fc533a")
      expect(palette?.accent).not.toBe(palette?.error)
    }
  })
})
