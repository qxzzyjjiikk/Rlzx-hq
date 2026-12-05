import type { ColorScheme } from "@opencode/ui/theme/context"

/** The three looks the appearance page offers first: each is a theme plus a color scheme. */
export type Look = "dark" | "light" | "rlzx"

export const looks = ["dark", "light", "rlzx"] as const satisfies readonly Look[]

export const lookSettings = {
  dark: { theme: "rlzx-hq", scheme: "dark" },
  light: { theme: "rlzx-hq", scheme: "light" },
  rlzx: { theme: "rlzx-alien", scheme: "dark" },
} as const satisfies Record<Look, { theme: string; scheme: ColorScheme }>

/**
 * Colors of each look's preview card, copied from the theme files (a test keeps them equal): the page background, a
 * raised surface, the accent and the text.
 */
export const lookSwatches = {
  dark: { background: "#151517", surface: "#222226", accent: "#7c3aed", text: "#f3f3f5" },
  light: { background: "#f7f6f2", surface: "#ffffff", accent: "#7c3aed", text: "#1f1e1c" },
  rlzx: { background: "#050b12", surface: "#0b1d1d", accent: "#7ed321", text: "#eafff5" },
} as const satisfies Record<Look, { background: string; surface: string; accent: string; text: string }>

/**
 * The look the current theme and color scheme add up to, if any. The RLZX theme is a look in either scheme. The RLZX
 * HQ theme follows the scheme; `system` matches neither card, since which one it shows depends on the device.
 */
export function currentLook(themeID: string | undefined, scheme: ColorScheme): Look | undefined {
  if (themeID === lookSettings.rlzx.theme) return "rlzx"
  if (themeID !== lookSettings.dark.theme) return undefined
  if (scheme === "dark") return "dark"
  if (scheme === "light") return "light"

  return undefined
}
