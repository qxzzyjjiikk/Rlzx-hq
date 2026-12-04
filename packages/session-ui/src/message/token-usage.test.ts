import type { SessionMessageAssistant, SessionMessageAssistantTool } from "@opencode/client/promise"
import { describe, expect, test } from "bun:test"
import { stepAction, stepKind, stepUsage, turnUsage } from "./token-usage"

const model = { id: "claude-sonnet-4", providerID: "anthropic" }

const tokens = (input: number, output: number, reasoning = 0, read = 0, write = 0) => ({
  input,
  output,
  reasoning,
  cache: { read, write },
})

const assistant = (
  id: string,
  content: SessionMessageAssistant["content"],
  extra: Partial<SessionMessageAssistant> = {},
): SessionMessageAssistant => ({
  id,
  type: "assistant",
  agent: "build",
  model,
  content,
  time: { created: 1, completed: 2 },
  ...extra,
})

const tool = {
  type: "tool",
  id: "c",
  name: "read",
  state: { status: "completed", input: {}, content: [{ type: "text", text: "x" }] },
  time: { created: 1 },
} satisfies SessionMessageAssistantTool

describe("stepUsage", () => {
  test("counts cached input with fresh input and reasoning with output", () => {
    expect(stepUsage(assistant("a", [], { tokens: tokens(100, 20, 5, 300, 10) }))).toEqual({ input: 410, output: 25 })
  })

  test("has none while the step runs or when nothing was reported", () => {
    expect(stepUsage(assistant("a", [], { tokens: tokens(100, 20), time: { created: 1 } }))).toBeUndefined()
    expect(stepUsage(assistant("a", []))).toBeUndefined()
    expect(stepUsage(assistant("a", [], { tokens: tokens(0, 0) }))).toBeUndefined()
  })
})

describe("stepKind", () => {
  test("is a reply when the step ends in text, a tool when it called one, else thinking", () => {
    expect(stepKind(assistant("a", [{ type: "reasoning", text: "hm" }, tool, { type: "text", text: "done" }]))).toBe("reply")
    expect(stepKind(assistant("a", [{ type: "reasoning", text: "hm" }, tool]))).toBe("tool")
    expect(stepKind(assistant("a", [{ type: "reasoning", text: "hm" }]))).toBe("thinking")
  })
})

describe("stepAction", () => {
  const shell = (input: Record<string, string | number | null>) =>
    ({ ...tool, name: "shell", state: { ...tool.state, input } }) satisfies SessionMessageAssistantTool

  test("names the first tool a step called by its command and description", () => {
    expect(stepAction(assistant("a", [shell({ command: "bun test", description: "Run tests", timeout: 5 }), tool]))).toEqual({
      tool: "shell",
      command: "bun test",
      description: "Run tests",
    })
  })

  test("reads only text from raw input, and has none for a step that called no tool", () => {
    expect(stepAction(assistant("a", [shell({ command: 5, description: null })]))).toEqual({
      tool: "shell",
      command: undefined,
      description: undefined,
    })
    expect(stepAction(assistant("a", [{ type: "text", text: "done" }]))).toBeUndefined()
  })
})

describe("turnUsage", () => {
  test("lists steps in order and sums them", () => {
    const value = turnUsage([
      assistant("a", [{ type: "reasoning", text: "hm" }], { tokens: tokens(1000, 100) }),
      assistant("b", [tool], { tokens: tokens(200, 50, 0, 800) }),
      assistant("c", [{ type: "text", text: "ok" }], { tokens: tokens(300, 400, 100, 700) }),
    ])

    expect(value?.steps.map((step) => step.action?.tool)).toEqual([undefined, "read", undefined])
    expect(value?.steps.map((step) => [step.index, step.id, step.kind, step.input, step.output])).toEqual([
      [1, "a", "thinking", 1000, 100],
      [2, "b", "tool", 1000, 50],
      [3, "c", "reply", 1000, 500],
    ])
    expect(value?.total).toEqual({ input: 3000, output: 650 })
  })

  test("skips steps without usage and is undefined when none report any", () => {
    expect(turnUsage([assistant("a", [])])).toBeUndefined()
    expect(turnUsage([assistant("a", []), assistant("b", [], { tokens: tokens(10, 5) })])?.steps).toHaveLength(1)
  })
})
