import type { SessionMessageAssistant } from "@opencode/client/promise"
import { describe, expect, test } from "bun:test"
import { harnessSavings } from "./harness-savings"

const toolStep = (status: "completed" | "error", text: string): SessionMessageAssistant => ({
  id: "m",
  type: "assistant",
  agent: "build",
  model: { id: "claude-sonnet-4", providerID: "anthropic" },
  content: [
    {
      type: "tool",
      id: "c",
      name: "shell",
      state:
        status === "completed"
          ? { status, input: {}, content: [{ type: "text", text }] }
          : { status, input: {}, error: { type: "unknown", message: text } },
      time: { created: 1 },
    },
  ],
  time: { created: 1, completed: 2 },
})

describe("harnessSavings", () => {
  test("adds up omitted lines and unchanged reads across a turn's results", () => {
    const savings = harnessSavings([
      toolStep("completed", "a\n[RLZX: 880 lines omitted]\nb\n[RLZX: 20 lines omitted]"),
      toolStep("completed", "[RLZX: src/a.ts is unchanged since tool call call_1; the full result is already above.]"),
    ])

    expect(savings).toEqual({ omittedLines: 900, unchangedReads: 1 })
  })

  test("has nothing to show for a turn the harness left alone", () => {
    expect(harnessSavings([toolStep("completed", "98 pass\n0 fail")])).toBeUndefined()
    expect(harnessSavings([])).toBeUndefined()
  })

  test("ignores a failed call that only quotes a note", () => {
    expect(harnessSavings([toolStep("error", "[RLZX: 5 lines omitted]")])).toBeUndefined()
  })
})
