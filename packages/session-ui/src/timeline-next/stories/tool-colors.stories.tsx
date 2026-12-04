import type { SessionDocument } from "../../document"
import { CURRENT_SESSION_ID, STORY_MODEL, STORY_TIME } from "../../storybook/current-session-fixtures"
import { CurrentSessionProviders } from "../../storybook/current-session-story"
import { storyTool } from "../../storybook/current-session-scenarios"
import { timelinePresets } from "../../timeline/detail"
import { NextSessionTimeline } from "./session-timeline"

/** Each kind of step in its own hue, and a web search listing the sites it found. */
export default {
  title: "OpenCode/Timeline/Tool colours",
  id: "timeline-tool-colours",
  parameters: { layout: "fullscreen" },
}

const search = [
  "Equipping agents with Agent Skills\nhttps://www.anthropic.com/engineering/equipping-agents",
  "Claude Code docs: Skills\nhttps://code.claude.com/docs/en/skills",
  "Agent Skills specification\nhttps://agentskills.io/specification",
  "Skills in the API\nhttps://docs.claude.com/en/api/skills",
  "Anthropic skills repository\nhttps://github.com/anthropics/skills",
  "Writing a custom skill\nhttps://support.claude.com/en/articles/skills",
].join("\n\n")

const document: SessionDocument = {
  sessionID: CURRENT_SESSION_ID,
  status: { type: "idle" },
  diffs: [],
  messages: [
    { id: "msg_colors_user", type: "user", text: "Look up Claude skills, then fix the harness.", time: { created: STORY_TIME } },
    {
      id: "msg_colors_work",
      type: "assistant",
      agent: "build",
      model: STORY_MODEL,
      content: [
        storyTool("call_colors_web", "websearch", "completed", { query: "Claude Agent Skills SKILL.md" }, { output: search }),
        storyTool("call_colors_fetch", "webfetch", "completed", { url: "https://code.claude.com/docs/en/skills" }),
        storyTool("call_colors_grep", "grep", "completed", { pattern: "thinkLanguage", path: "packages/rlzx-harness" }),
        storyTool("call_colors_read", "read", "completed", { filePath: "packages/rlzx-harness/src/language.ts" }),
        storyTool("call_colors_shell", "shell", "completed", { command: "bun test", description: "Run the harness tests" }),
        storyTool("call_colors_run", "shell", "running", { command: "bun typecheck", description: "Check the types" }),
      ],
      time: { created: STORY_TIME + 100 },
    },
  ],
}

function Story() {
  return (
    <CurrentSessionProviders document={document}>
      <div data-timeline="next" class="mx-auto w-full max-w-[720px] px-6 py-8">
        <NextSessionTimeline document={document} timelineDetail={timelinePresets.find((preset) => preset.id === "everything")!.value} />
      </div>
    </CurrentSessionProviders>
  )
}

export const Default = { render: () => <Story /> }
