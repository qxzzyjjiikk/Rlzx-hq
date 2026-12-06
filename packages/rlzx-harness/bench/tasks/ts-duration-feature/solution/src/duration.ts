export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}m${seconds % 60}s`
}

const units: Record<string, number> = { h: 3_600_000, m: 60_000, s: 1000, ms: 1 }

export function parseDuration(text: string): number {
  const compact = text.replace(/\s+/g, "")
  if (!/^(\d+(ms|h|m|s))+$/.test(compact)) throw new Error(`Invalid duration: ${text}`)
  if (/\d\s+[a-z]/.test(text)) throw new Error(`Invalid duration: ${text}`)
  const seen = new Set<string>()
  let total = 0
  for (const match of compact.matchAll(/(\d+)(ms|h|m|s)/g)) {
    if (seen.has(match[2])) throw new Error(`Repeated unit in ${text}`)
    seen.add(match[2])
    total += Number(match[1]) * units[match[2]]
  }
  return total
}
