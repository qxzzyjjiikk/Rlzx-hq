import { expect, test } from "bun:test"
import { DateTime } from "effect"
import { Agent } from "@opencode/schema/agent"
import { Model } from "@opencode/schema/model"
import { Provider } from "@opencode/schema/provider"
import { RelativePath } from "@opencode/schema/schema"
import { SessionMessage } from "@opencode/core/session/message"
import { SessionProgress } from "@opencode/core/session/runner/progress"

const created = DateTime.makeUnsafe(1_700_000_000_000)
function round(id: number, text: string): SessionMessage.Assistant {
  return {
    id: SessionMessage.ID.make(`msg_progress_${id}`),
    type: "assistant",
    agent: Agent.ID.make("build"),
    model: Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("test") }),
    time: { created, completed: created },
    content: [
      {
        type: "tool",
        id: `tool-${id}`,
        name: "read",
        time: { created },
        state: {
          status: "completed",
          input: { path: text },
          content: [{ type: "text", text }],
        },
      },
    ],
  }
}

test("progress guard recognizes repeated single rounds and two/three-round cycles from durable history", () => {
  expect(SessionProgress.repeatedCycle([round(1, "a"), round(2, "a"), round(3, "a")])).toEqual({
    period: 1,
    rounds: 3,
    steps: 3,
  })
  expect(
    SessionProgress.repeatedCycle(Array.from({ length: 6 }, (_, index) => round(index, index % 2 ? "b" : "a"))),
  ).toEqual({ period: 2, rounds: 3, steps: 6 })
  expect(
    SessionProgress.repeatedCycle(Array.from({ length: 9 }, (_, index) => round(index, String(index % 3)))),
  ).toEqual({ period: 3, rounds: 3, steps: 9 })
  expect(SessionProgress.repeatedCycle([round(1, "a"), round(2, "a"), round(3, "changed")])).toBeUndefined()
})

test("user input, pending work, changed files and oversized results do not prove a cycle", () => {
  const prior = [round(1, "a"), round(2, "a"), round(3, "a")]
  const user: SessionMessage.User = {
    id: SessionMessage.ID.make("msg_progress_user"),
    type: "user",
    text: "continue differently",
    time: { created },
  }
  expect(SessionProgress.repeatedCycle([...prior, user])).toBeUndefined()
  expect(
    SessionProgress.repeatedCycle([
      ...prior,
      { ...round(4, "a"), snapshot: { files: [RelativePath.make("updated.ts")] } },
    ]),
  ).toBeUndefined()
  const waiting = round(4, "a")
  const tool = waiting.content[0]
  if (tool.type !== "tool" || tool.state.status !== "completed") throw new Error("Missing fixture tool")
  const pending: SessionMessage.Assistant = {
    ...waiting,
    content: [{ ...tool, state: { ...tool.state, metadata: { status: "running" } } }],
  }
  expect(SessionProgress.repeatedCycle([...prior, pending])).toBeUndefined()
  expect(SessionProgress.repeatedCycle([...prior, round(5, "x".repeat(129 * 1024))])).toBeUndefined()
})

test("progress compares canonical inputs and preserves changed process exit evidence", () => {
  const messages = [1, 2, 3].map((id): SessionMessage.Assistant => {
    const message = round(id, "same")
    const tool = message.content[0]
    if (tool.type !== "tool" || tool.state.status !== "completed") throw new Error("Missing fixture tool")
    return {
      ...message,
      content: [
        {
          ...tool,
          state: {
            ...tool.state,
            input: id % 2 ? { first: 1, second: 2 } : { second: 2, first: 1 },
            metadata: { exit: 0 },
          },
        },
      ],
    }
  })
  expect(SessionProgress.repeatedCycle(messages)).toBeDefined()
  const latest = messages[2]
  const tool = latest.content[0]
  if (tool.type !== "tool" || tool.state.status !== "completed") throw new Error("Missing fixture tool")
  const changed: SessionMessage.Assistant = {
    ...latest,
    content: [{ ...tool, state: { ...tool.state, metadata: { exit: 7 } } }],
  }
  expect(SessionProgress.repeatedCycle([...messages.slice(0, 2), changed])).toBeUndefined()
})
