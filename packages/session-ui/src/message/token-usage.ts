import type { SessionMessageAssistant } from "@opencode/client/promise"
import { harnessSavings, type HarnessSavings } from "./harness-savings"

/** What one step shows: prompt side (fresh + cached input) and answer side (output + reasoning). */
export type StepUsage = {
  input: number
  output: number
}

export type StepKind = "thinking" | "tool" | "reply"

/** What a tool step did: the first tool the step called, with the parts of its input the table names it by. */
export type StepAction = { tool: string; command?: string; description?: string }

export type TurnStep = StepUsage & {
  id: string
  /** 1-based position among the turn's steps that report usage. */
  index: number
  kind: StepKind
  action?: StepAction
}

export type TurnUsage = {
  steps: TurnStep[]
  total: StepUsage
  /** What the RLZX harness trimmed from the turn's tool results, when it trimmed anything. */
  savings?: HarnessSavings
}

/**
 * The usage of one finished model step. A running step, or one the provider reported nothing for, has none, so the
 * UI shows nothing rather than a zero. These are tokens as the provider counted them, not bytes.
 */
export function stepUsage(message: Pick<SessionMessageAssistant, "tokens" | "time">): StepUsage | undefined {
  const tokens = message.tokens

  if (!tokens || message.time.completed === undefined) return undefined

  const input = tokens.input + tokens.cache.read + tokens.cache.write
  const output = tokens.output + tokens.reasoning

  if (input + output <= 0) return undefined

  return { input, output }
}

/** The step's main activity: a reply when it ends in text, else a tool call if it made one, else thinking. */
export function stepKind(message: Pick<SessionMessageAssistant, "content">): StepKind {
  if (message.content.at(-1)?.type === "text") return "reply"
  if (message.content.some((part) => part.type === "tool")) return "tool"

  return "thinking"
}

/** The first tool a step called. Its input is the model's raw arguments, so only text fields are read from it. */
export function stepAction(message: Pick<SessionMessageAssistant, "content">): StepAction | undefined {
  const part = message.content.find((item) => item.type === "tool")

  if (part?.type !== "tool") return undefined
  // A step still streaming its call holds the arguments as unparsed text.
  const input = typeof part.state.input === "string" ? {} : part.state.input
  const text = (value: unknown) => (typeof value === "string" ? value : undefined)

  return { tool: part.name, command: text(input.command), description: text(input.description) }
}

/** Every step of a turn with its usage, and their sum. Tool results are counted in the next step's input. */
export function turnUsage(messages: readonly SessionMessageAssistant[]): TurnUsage | undefined {
  const steps = messages.flatMap((message) => {
    const usage = stepUsage(message)

    return usage ? [{ id: message.id, kind: stepKind(message), action: stepAction(message), ...usage }] : []
  })

  if (steps.length === 0) return undefined

  return {
    savings: harnessSavings(messages),
    steps: steps.map((step, index) => ({ ...step, index: index + 1 })),
    total: steps.reduce((sum, step) => ({ input: sum.input + step.input, output: sum.output + step.output }), {
      input: 0,
      output: 0,
    }),
  }
}
