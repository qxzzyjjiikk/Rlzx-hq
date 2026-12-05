/** Ablation switches. Read once at plugin setup: `1` enables, `0` disables; anything else disables and is logged by name. */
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

export function readFlags(env: Record<string, string | undefined> = process.env, warn: (message: string) => void = console.warn) {
  const value = {} as Record<keyof typeof defaults, boolean>
  for (const [name, fallback] of Object.entries(defaults) as [keyof typeof defaults, boolean][]) {
    const raw = env[name]
    if (raw === undefined || raw === "") value[name] = fallback
    else if (raw === "1") value[name] = true
    else if (raw === "0") value[name] = false
    else {
      value[name] = false
      warn(`[RLZX] ${name}=${JSON.stringify(raw)} is not 0 or 1; feature disabled`)
    }
  }
  return value
}
