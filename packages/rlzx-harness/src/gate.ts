import { extname } from "node:path"

/**
 * The verify gate. When a session goes idle after changing code and nothing has verified the change, it asks the model
 * once or twice to run the project's checks instead of letting the turn end on an untested "done".
 *
 * It only ever adds a message; it never blocks, edits or runs anything. Every precondition fails open: if the gate cannot
 * tell whether a check applies, the session goes idle as it would without it.
 */

/** A turn gets at most this many reminders, so a model that cannot make the checks pass is not nagged forever. */
export const maxNudges = 2

const maxSessions = 256
const maxFiles = 64

/** Files whose change can break a build, a type check or a test. Docs, data, images and configs without a check are not here. */
const codeExtensions = new Set([
  ".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte",
  ".py", ".go", ".rs", ".java", ".kt", ".kts", ".scala", ".rb", ".php", ".cs", ".swift",
  ".c", ".cc", ".cpp", ".h", ".hpp", ".sh",
])

export const isCodeFile = (path: string) => codeExtensions.has(extname(path).toLowerCase())

/** A user who says not to run tests or checks is obeyed: the gate stays silent for that turn. */
const declines =
  /\b(?:do\s*n[o']?t|don'?t|no\s+need\s+to|without|skip)\s+(?:to\s+)?(?:run(?:ning)?\s+|doing\s+)?(?:any\s+|the\s+)?(?:tests?|checks?|verif\w*|lint\w*|type-?check\w*)|ไม่ต้อง\s*(?:รัน|ตรวจ|เทสต์|ทดสอบ)|อย่า\s*(?:เพิ่ง\s*)?(?:รัน|ตรวจ|เทสต์|ทดสอบ)/i

export const declinesChecks = (text: string | undefined) => !!text && declines.test(text)

type Part = { readonly type?: string; readonly text?: string }
type Message = { readonly role: string; readonly content?: unknown }

/** The text the latest user message carries, whatever shape the request message has. */
export function latestUserText(messages: ReadonlyArray<Message>) {
  const content = messages.filter((message) => message.role === "user").at(-1)?.content
  if (typeof content === "string") return content
  if (!Array.isArray(content)) return undefined
  return (content as ReadonlyArray<Part>)
    .flatMap((part) => (part.type === "text" && typeof part.text === "string" ? [part.text] : []))
    .join("\n")
}

const patchedFile = /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm

/** The paths a completed edit, write or patch call changed, as written in its input. */
export function changedPaths(tool: string, input: unknown) {
  const value = input as { path?: unknown; patchText?: unknown } | null | undefined
  if ((tool === "edit" || tool === "write") && typeof value?.path === "string") return [value.path]
  if (tool === "patch" && typeof value?.patchText === "string")
    return [...value.patchText.matchAll(patchedFile)].map((match) => match[1]!.trim())
  return []
}

type Session = { turn?: string; nudges: number; files: Set<string> }

export function createVerifyGate() {
  const sessions = new Map<string, Session>()
  const state = (session: string) => {
    const found = sessions.get(session)
    if (found) return found
    const created: Session = { nudges: 0, files: new Set() }
    sessions.set(session, created)
    if (sessions.size > maxSessions) sessions.delete(sessions.keys().next().value!)
    return created
  }
  return {
    /** Edits and reminders belong to the user turn that made them: a new turn starts clean. */
    begin(session: string, turn: string | undefined) {
      const current = state(session)
      if (current.turn === turn) return
      current.turn = turn
      current.nudges = 0
      current.files.clear()
    },
    edited(session: string, files: readonly string[]) {
      const current = state(session)
      for (const file of files) if (current.files.size < maxFiles) current.files.add(file)
    },
    /** The changed files that verification would cover. */
    code(session: string) {
      return [...(sessions.get(session)?.files ?? [])].filter(isCodeFile)
    },
    /** Reserves one reminder. False once the turn has had its share. */
    claim(session: string) {
      const current = state(session)
      if (current.nudges >= maxNudges) return false
      current.nudges++
      return true
    },
    settle(session: string) {
      sessions.get(session)?.files.clear()
    },
    clear(session: string) {
      sessions.delete(session)
    },
  }
}

export type Gate = ReturnType<typeof createVerifyGate>

type Command = { readonly kind: string; readonly command: string; readonly workdir: string }

/** The reminder the model reads as user input. Names the commands to run and what to do with the result. */
export function nudgeText(files: readonly string[], commands: readonly Command[]) {
  const shown = files.slice(0, 5).join(", ") + (files.length > 5 ? `, and ${files.length - 5} more` : "")
  const lines = commands.slice(0, 4).map((item) => `- ${item.command} (in ${item.workdir})`)
  return [
    `[RLZX verify] You changed ${files.length === 1 ? "a file" : `${files.length} files`} (${shown}) and no passing check has run on the result.`,
    "Run the check that covers the change with the shell tool, using exactly one of these commands, and fix any failure. If you cannot get it to pass, say what is blocking you instead of reporting the work as done:",
    ...lines,
  ].join("\n")
}

type Background = ReadonlyArray<{ readonly sessionID: string }>

export type GateInput = {
  session: string
  background: Background
  /** The latest user message asked for no checks. */
  declined: boolean
  /** Whether a fresh, passing report already covers the current source. */
  verified: () => Promise<boolean>
  /** The checks that apply to the changed files, in the order to run them. */
  discover: (files: readonly string[]) => Promise<readonly Command[]>
  remind: (text: string) => Promise<unknown>
}

export type GateOutcome = "nothing-changed" | "declined" | "busy" | "verified" | "no-checks" | "exhausted" | "reminded" | "error"

/** One idle moment. Returns what it did so callers and tests can see why the gate stayed quiet. Never throws. */
export async function runGate(gate: Gate, input: GateInput): Promise<GateOutcome> {
  try {
    const files = gate.code(input.session)
    if (!files.length) return "nothing-changed"
    if (input.declined) return "declined"
    // Work the session itself started will wake it again; the next idle looks at the finished result.
    if (input.background.some((work) => work.sessionID === input.session)) return "busy"
    if (await input.verified()) {
      gate.settle(input.session)
      return "verified"
    }
    const commands = await input.discover(files)
    if (!commands.length) return "no-checks"
    if (!gate.claim(input.session)) return "exhausted"
    await input.remind(nudgeText(files, commands))
    return "reminded"
  } catch {
    console.warn("[RLZX] Verify gate skipped; the session continues as without it")
    return "error"
  }
}
