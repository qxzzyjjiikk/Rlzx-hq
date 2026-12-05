/**
 * Shrinks long shell text before it reaches the model, without losing the lines that explain a failure.
 *
 * Only the text the model sees is shaped. The structured `output`, `metadata` and exit code are never touched, and
 * verification evidence is recorded from the original result before this runs. Lines left out of an output that Core
 * did not already save to a file cannot be recovered by the model, so the marker says how many were left out.
 */

export const thresholdBytes = 8 * 1024
const head = 40
const tail = 80
const context = 2
const forward = 30
const backward = 12
const gain = 0.9

// Failure vocabulary of common runners (bun test, pytest, tsc, cargo, go test): error, fail(ed/ure), panic, exception,
// traceback, assert(ion), and the cross marks some reporters print.
const interesting = /error|fail|panic|exception|traceback|assert|✗|✘|✖/i
// Continuation of a diagnostic: indented text, pytest `E` and `>` lines, bun `Expected`/`Received`/`at`, `(fail)`.
const continuation = /^(\s+\S|E\s|>|Expected|Received|\s*at\s|\(fail\))/
// Lead-in of a diagnostic: bun source gutter (`12 | code`), caret lines and `file:` headers.
const lead = /^(\s*\d+\s*\||\s*\^+\s*$|[^\s].*:$)/

const stripAnsi = (text: string) =>
  typeof Bun !== "undefined" && typeof Bun.stripANSI === "function"
    ? Bun.stripANSI(text)
    : // eslint-disable-next-line no-control-regex
      text.replace(/\u001b\[[0-?]*[ -/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, "")

type Unit = { line: string; count: number }

export function shapeText(input: string): { text: string; omitted: number; changed: boolean } {
  const unchanged = { text: input, omitted: 0, changed: false }
  if (Buffer.byteLength(input) <= thresholdBytes) return unchanged
  const clean = stripAnsi(input)
  const trailing = clean.endsWith("\n")
  const lines = (trailing ? clean.slice(0, -1) : clean).split("\n")

  // Collapse runs of identical lines; a unit stands for `count` source lines.
  const units: Unit[] = []
  for (const line of lines) {
    const last = units.at(-1)
    if (last && last.line === line) last.count++
    else units.push({ line, count: 1 })
  }

  const keep = new Set<number>()
  const add = (from: number, to: number) => {
    for (let index = Math.max(0, from); index <= Math.min(units.length - 1, to); index++) keep.add(index)
  }
  add(0, head - 1)
  add(units.length - tail, units.length - 1)
  const blankThenContinues = (index: number) =>
    units[index]!.line.trim() === "" &&
    index + 1 < units.length &&
    (continuation.test(units[index + 1]!.line) || interesting.test(units[index + 1]!.line))
  for (let index = 0; index < units.length; index++) {
    if (!interesting.test(units[index]!.line)) continue
    add(index - context, index + context)
    let steps = 0
    for (let next = index + 1; next < units.length && steps < forward; next++, steps++) {
      if (!continuation.test(units[next]!.line) && !blankThenContinues(next)) break
      keep.add(next)
    }
    steps = 0
    for (let previous = index - 1; previous >= 0 && steps < backward; previous--, steps++) {
      if (!lead.test(units[previous]!.line)) break
      keep.add(previous)
    }
  }

  const out: string[] = []
  let omitted = 0
  let gap = 0
  const flush = () => {
    if (gap > 0) out.push(`[RLZX: ${gap} lines omitted]`)
    omitted += gap
    gap = 0
  }
  units.forEach((unit, index) => {
    if (!keep.has(index)) {
      gap += unit.count
      return
    }
    flush()
    out.push(unit.line)
    if (unit.count > 1) out.push(`(repeated ${unit.count - 1} times)`)
  })
  flush()
  const text = out.join("\n") + (trailing ? "\n" : "")
  // Not worth it: keep the original rather than a slightly smaller, marker-laden copy.
  if (Buffer.byteLength(text) > Buffer.byteLength(input) * gain) return unchanged
  return { text, omitted, changed: true }
}

// Commands whose job is to show content (files, diffs, search hits, listings). Their middle is what the model asked
// for, and Core saves no full copy below its own 50 KiB limit, so they are never shaped.
const viewing = /^\s*(cat|head|tail|less|more|bat|nl|sed|awk|grep|rg|ag|find|ls|tree|git\b[^|;&]*?\b(diff|show|log|blame|grep))\b/

export const shapesCommand = (command: unknown) => typeof command !== "string" || !viewing.test(command)

type Part = { readonly type: string; readonly text?: string }
type ShellResult = {
  readonly output?: unknown
  readonly content?: string | ReadonlyArray<Part>
  readonly metadata?: Record<string, unknown>
}

/**
 * Shapes the combined-output text part of a completed shell result. Anything unexpected (running in the background,
 * non-text content, an output part that does not match the structured output) leaves the result as it came.
 */
export function shapeShellResult<Result extends ShellResult>(result: Result): Result {
  const content = result.content
  if (!Array.isArray(content) || !content.every((part) => part.type === "text" && typeof part.text === "string"))
    return result
  if (typeof result.metadata?.shellID === "string") return result
  const output = (result.output as { output?: unknown } | undefined)?.output
  if (typeof output !== "string") return result
  const index = content.findIndex((part) => part.text === output)
  if (index < 0) return result
  const shaped = shapeText(output)
  if (!shaped.changed) return result
  return { ...result, content: content.map((part, position) => (position === index ? { ...part, text: shaped.text } : part)) }
}
