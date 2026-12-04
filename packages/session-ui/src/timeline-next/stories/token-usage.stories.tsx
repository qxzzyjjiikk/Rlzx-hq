import type { SessionDocument } from "../../document"
import { TokenUsageProvider } from "../../context/token-usage"
import { CURRENT_SESSION_ID, STORY_MODEL, STORY_TIME } from "../../storybook/current-session-fixtures"
import { CurrentSessionProviders } from "../../storybook/current-session-story"
import { storyTool } from "../../storybook/current-session-scenarios"
import { timelinePresets } from "../../timeline/detail"
import { NextSessionTimeline } from "./session-timeline"

/** The token usage setting in the New timeline: a quiet in/out label per model step and a total chip with its table. */
export default {
  title: "OpenCode/Timeline/Token usage",
  id: "timeline-token-usage",
  parameters: { layout: "fullscreen" },
}

const tokens = (input: number, output: number, reasoning = 0, read = 0) => ({
  input,
  output,
  reasoning,
  cache: { read, write: 0 },
})

const step = (offset: number) => ({ created: STORY_TIME + offset, completed: STORY_TIME + offset + 4_000 })

const document: SessionDocument = {
  sessionID: CURRENT_SESSION_ID,
  status: { type: "idle" },
  diffs: [],
  messages: [
    { id: "msg_usage_user", type: "user", text: "Run the harness tests.", time: { created: STORY_TIME } },
    {
      id: "msg_usage_think",
      type: "assistant",
      agent: "build",
      model: STORY_MODEL,
      content: [{ type: "reasoning", text: "I should run the harness package tests first." }],
      tokens: tokens(800, 90, 90, 8_000),
      time: step(100),
    },
    {
      id: "msg_usage_tool",
      type: "assistant",
      agent: "build",
      model: STORY_MODEL,
      content: [storyTool("call_usage_test", "shell", "completed", { command: "bun test", workdir: "packages/rlzx-harness", description: "Run the harness package tests" }, { output: "98 pass\n0 fail\n[RLZX: 880 lines omitted]\n4459" })],
      tokens: tokens(300, 120, 0, 8_800),
      time: step(5_000),
    },
    {
      id: "msg_usage_reply",
      type: "assistant",
      agent: "build",
      model: STORY_MODEL,
      content: [{ type: "text", text: "All 98 harness tests pass." }],
      tokens: tokens(1_200, 260, 40, 9_000),
      time: step(10_000),
    },
    { id: "msg_usage_idle", type: "idle", outcome: "succeeded", time: { created: STORY_TIME + 15_000 } },
  ],
}

function Story(props: { enabled: boolean }) {
  return (
    <CurrentSessionProviders document={document}>
      <TokenUsageProvider enabled={props.enabled}>
        <div data-timeline="next" class="mx-auto w-full max-w-[720px] px-6 py-8">
          <NextSessionTimeline document={document} timelineDetail={timelinePresets.find((preset) => preset.id === "everything")!.value} />
        </div>
      </TokenUsageProvider>
    </CurrentSessionProviders>
  )
}

export const On = { render: () => <Story enabled /> }

export const Off = { render: () => <Story enabled={false} /> }
