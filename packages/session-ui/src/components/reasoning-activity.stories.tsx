import type { SessionMessageAssistantReasoning } from "@opencode/client/promise"
import { Show } from "solid-js"
import { createStore } from "solid-js/store"
import { AssistantReasoningContent, PacedMarkdown } from "../message/message-content"
import { ReasoningActivity } from "./reasoning-activity"
import { CurrentSessionProviders } from "../storybook/current-session-story"
import { thinkingDocument } from "../storybook/current-session-fixtures"

export default { title: "RLZX/Reasoning activity", id: "rlzx-reasoning-activity", parameters: { layout: "fullscreen" } }

export const Preview = {
  args: { renderer: "current", streaming: false, inline: false, empty: false, timestamps: true, language: "english" },
  render: (args: {
    renderer: string
    streaming: boolean
    inline: boolean
    empty: boolean
    timestamps: boolean
    language: string
  }) => <ReasoningPreview {...args} />,
}

function ReasoningPreview(props: {
  renderer: string
  streaming: boolean
  inline: boolean
  empty: boolean
  timestamps: boolean
  language: string
}) {
  const created = Date.now() - (props.streaming ? 0 : 6_000)
  const [state, setState] = createStore({
    visible: true,
    streaming: props.streaming,
    inline: props.inline,
    part: {
      type: "reasoning",
      text: props.empty
        ? ""
        : props.language === "thai"
          ? "กำลังวางแผนงานพัฒนาระบบ AI เชิงรุก\n\nปรับสมดุลระหว่างวิสัยทัศน์กับความดูแลรักษาทีม"
          : "Inspecting the project structure before editing.\n\nChecking the verification commands and preserving user changes.",
      ...(props.timestamps ? { time: { created, ...(props.streaming ? {} : { completed: created + 6_000 }) } } : {}),
    } satisfies SessionMessageAssistantReasoning,
  })
  return (
    <section style={{ padding: "32px 24px", "max-width": "760px", margin: "0 auto" }}>
      <p style={{ "margin-bottom": "24px" }}>Component preview · supplied message data · no model request</p>
      <div style={{ display: "flex", gap: "16px", "margin-bottom": "24px", "flex-wrap": "wrap" }}>
        <button onClick={() => setState("part", "text", (text) => text + "\n\nNew provider activity update.")}>
          Add update
        </button>
        <button
          onClick={() => {
            setState("part", "time", { created, completed: Date.now() })
            setState("streaming", false)
          }}
        >
          Complete
        </button>
        <button onClick={() => setState("visible", false)}>Remove row</button>
      </div>
      <CurrentSessionProviders document={thinkingDocument}>
        <Show when={state.visible}>
          <Show
            when={props.renderer === "shared"}
            fallback={
              <AssistantReasoningContent
                id="rlzx_reasoning_preview"
                content={state.part}
                streaming={state.streaming}
                open={state.inline}
                onOpenChange={(value) => setState("inline", value)}
              />
            }
          >
            <ReasoningActivity
              id="rlzx_reasoning_preview"
              content={state.part}
              streaming={state.streaming}
              open={state.inline}
              onOpenChange={(value) => setState("inline", value)}
              renderContent={() => (
                <PacedMarkdown text={state.part.text} cacheKey="rlzx_reasoning_preview" streaming={state.streaming} />
              )}
            />
          </Show>
        </Show>
      </CurrentSessionProviders>
    </section>
  )
}
