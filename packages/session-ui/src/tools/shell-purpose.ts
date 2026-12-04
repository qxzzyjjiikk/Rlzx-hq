/** A short, truthful activity label derived from a shell command when the agent supplied no prose description. */
export function shellPurpose(command: string) {
  const value = command.trim()
  if (/^(?:(?:bun|npm|pnpm|yarn)\s+(?:run\s+)?)?check\b/i.test(value)) return "checks" as const
  if (/^(?:(?:bun|npm|pnpm|yarn)\s+(?:run\s+)?)?typecheck\b|^(?:npx\s+)?tsc\b/i.test(value)) return "types" as const
  if (/^(?:(?:bun|npm|pnpm|yarn)\s+(?:run\s+)?)?lint\b|^eslint\b/i.test(value)) return "lint" as const
  if (/^(?:(?:bun|npm|pnpm|yarn|cargo|go)\s+(?:run\s+)?)?test\b|^(?:pytest|vitest|jest)\b/i.test(value)) return "test" as const
  if (/^(?:(?:bun|npm|pnpm|yarn|cargo|go)\s+(?:run\s+)?)?build\b/i.test(value)) return "build" as const
  if (/^git\s+(?:status|diff|show|log)\b/i.test(value)) return "changes" as const
  if (/^(?:rg|grep|find|fd)\s+/i.test(value)) return "search" as const
  if (/^(?:python\d*|node|bun|cargo\s+run|go\s+run)\b/i.test(value)) return "program" as const
  return "terminal" as const
}

export function shellPurposeKey(command: string) {
  return `ui.tool.shell.purpose.${shellPurpose(command)}` as const
}

/** Tool descriptions are optional agent prose. A command-looking description should never become the collapsed label. */
export function shellDescription(description: string | undefined) {
  const value = description?.trim().replace(/\s+/g, " ")
  if (!value || value.length > 140 || /[;&|<>`$]/.test(value)) return undefined
  if (/^(?:bun|npm|pnpm|yarn|python\d*|node|cargo|go|git|rg|grep|find|fd|npx|\.\/|\/)/i.test(value)) return undefined
  if (/\b(?:bun|npm|pnpm|yarn|npx|pytest|vitest|jest|eslint|tsc|rg|grep)\b|\bgit\s+(?:status|diff|show|log|add|commit|pull|push|checkout)\b/i.test(value)) return undefined
  return value
}
