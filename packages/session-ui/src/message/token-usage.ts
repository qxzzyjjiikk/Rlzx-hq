import type { SessionMessageAssistant } from "@opencode/client/promise"

/** What one step shows: prompt side (fresh + cached input) and answer side (output + reasoning). */
export type StepUsage = {
  input: number
  output: number
}

export type StepKind = "thinking" | "tool" | "reply"

export type TurnStep = StepUsage & {
  id: string
  /** 1-based position among the turn's steps that report usage. */
  index: number
  kind: StepKind
}

export type TurnUsage = {
  steps: TurnStep[]
  total: StepUsage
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

/** Every step of a turn with its usage, and their sum. Tool results are counted in the next step's input. */
export function turnUsage(messages: readonly SessionMessageAssistant[]): TurnUsage | undefined {
  const steps = messages.flatMap((message) => {
    const usage = stepUsage(message)

    return usage ? [{ id: message.id, kind: stepKind(message), ...usage }] : []
  })

  if (steps.length === 0) return undefined

  return {
    steps: steps.map((step, index) => ({ ...step, index: index + 1 })),
    total: steps.reduce((sum, step) => ({ input: sum.input + step.input, output: sum.output + step.output }), {
      input: 0,
      output: 0,
    }),
  }
}
