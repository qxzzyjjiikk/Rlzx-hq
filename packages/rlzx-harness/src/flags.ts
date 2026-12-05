/** Ablation switches. Read once at plugin setup: `1`, `true` or `on` enables; `0`, `false` or `off` disables; anything else disables and is logged by name. */
export type Flags = ReturnType<typeof readFlags>

const defaults = {
  RLZX_LOOP_WARNING: true,
  RLZX_SPLIT_TOOLS: true,
  RLZX_COMPACT_GUIDANCE: true,
  RLZX_SHAPE_OUTPUT: true,
  RLZX_READ_DEDUP: false,
  RLZX_THINK_LANGUAGE: true,
  RLZX_STEP_DESCRIPTIONS: true,
  RLZX_VERIFY_GATE: true,
  RLZX_EDIT_DIAGNOSTICS: true,
  RLZX_EDIT_SEMANTIC: false,
} as const

const on = new Set(["1", "true", "on"])
const off = new Set(["0", "false", "off"])

export function readFlags(env: Record<string, string | undefined> = process.env, warn: (message: string) => void = console.warn) {
  const value = {} as Record<keyof typeof defaults, boolean>
  for (const [name, fallback] of Object.entries(defaults) as [keyof typeof defaults, boolean][]) {
    const raw = env[name]
    if (raw === undefined || raw === "") value[name] = fallback
    else if (on.has(raw.toLowerCase())) value[name] = true
    else if (off.has(raw.toLowerCase())) value[name] = false
    else {
      value[name] = false
      warn(`[RLZX] ${name}=${JSON.stringify(raw)} is not 1/0, true/false or on/off; feature disabled`)
    }
  }
  return value
}
