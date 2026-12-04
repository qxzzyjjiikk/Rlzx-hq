import {
  activePermissionRequest,
  activeQuestionRequest,
  attachmentsAndCommentsDocument,
  compactionDocument,
  editThenTestDocument,
  emptySessionDocument,
  largeCompletedDocument,
  permissionPendingDocument,
  questionPendingDocument,
  retryDocument,
  streamingDocument,
  STORY_TIME,
  subagentDocument,
  terminalPassedDocument,
} from "@opencode/session-ui/storybook"
import { SessionPreview } from "./story-model"
import type { SubagentStatus } from "./composer/subagent-bar"
import type { SessionDocument } from "@opencode/session-ui/document"
import type { SessionMessageAssistantTool } from "@opencode/client/promise"
import { createSignal, onCleanup, Show } from "solid-js"
import { CURRENT_SESSION_ID, STORY_MODEL } from "@opencode/session-ui/storybook"
import { timelinePresets, type TimelineDetail } from "@opencode/session-ui/timeline/detail"

const description = "opencode · modular-session-ui"
const activityDetail = {
  ...timelinePresets[2].value,
  shell: { placement: "separate", details: "collapsed" },
  thinking: { placement: "separate", details: "collapsed" },
  tools: { placement: "separate" },
} satisfies TimelineDetail

const retryAfterInterruption = {
  ...retryDocument,
  messages: [
    ...compactionDocument.messages,
    ...retryDocument.messages.map((message, index) => {
      const created = STORY_TIME + 70_000 + index * 1_000

      if (message.type !== "assistant" || !message.retry) {
        return { ...message, time: { ...message.time, created } }
      }

      return {
        ...message,
        time: { ...message.time, created },
        retry: { ...message.retry, at: created },
      }
    }),
  ],
}

const implementAndVerify = () => (
  <SessionPreview
    title="Update active Session status"
    description={description}
    document={editThenTestDocument}
    draft="Add a browser assertion for the updated status"
  />
)

export default {
  title: "OpenCode/Session/Complete workspace",
  id: "app-current-session-surface",
  component: SessionPreview,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "A server-free Session workbench for product and design review. It composes the production current timeline, titlebar actions, Composer, request docks, and review components.",
      },
    },
  },
}

export const ImplementAndVerifyLight = {
  globals: { theme: "light" },
  render: implementAndVerify,
}

export const ImplementAndVerifyDark = {
  globals: { theme: "dark" },
  render: implementAndVerify,
}

export const WorkFromAttachments = {
  render: () => (
    <SessionPreview
      title="Fix narrow Session spacing"
      description={description}
      document={attachmentsAndCommentsDocument}
      draft="Verify the same layout at 360 px"
    />
  ),
}

export const LongRunningSession = {
  render: () => (
    <SessionPreview
      title="Modularize Session rendering"
      description={description}
      document={largeCompletedDocument}
      draft="Summarize the remaining verification"
    />
  ),
}

export const MixedDirectionRtl = {
  globals: { theme: "dark", direction: "rtl" },
  render: () => (
    <SessionPreview
      title="مراجعة واجهة Session"
      description="opencode · packages/app/src/session/screen.tsx"
      document={attachmentsAndCommentsDocument}
      draft="راجع المسار packages/app/src/session/screen.tsx ثم شغّل bun test"
    />
  ),
}

export const EmptySession = {
  render: () => <SessionPreview title="New Session" description={description} document={emptySessionDocument} />,
}

export const StreamingSession = {
  render: () => (
    <SessionPreview title="Stream the Session response" description={description} document={streamingDocument} />
  ),
}

/** Review the real session components with a staged, local transcript; no provider or command is contacted. */
export const RlzxActivityFlow = {
  globals: { theme: "dark", locale: "th" },
  render: () => <RlzxActivityFlowPreview />,
}

function RlzxActivityFlowPreview() {
  const [stage, setStage] = createSignal(0)
  const [prompt, setPrompt] = createSignal("ตรวจสอบโปรเจกต์และรันทดสอบที่เกี่ยวข้อง")
  let timer: ReturnType<typeof setTimeout> | undefined
  onCleanup(() => clearTimeout(timer))

  function submit(value: string) {
    if (stage() !== 0) return
    setPrompt(value)
    setStage(1)
    let next = 2
    const advance = () => {
      setStage(next)
      if (next++ < 5) timer = setTimeout(advance, 2_000)
    }
    timer = setTimeout(advance, 1_200)
  }

  return (
    <Show when={stage()} keyed fallback={<SessionPreview title="RLZX HQ" description="ตัวอย่าง UI · ไม่มีการเรียกโมเดล" document={activityDocument(0, prompt())} draft={prompt()} onSubmit={submit} />}>
      {(current) => {
        const document = activityDocument(current, prompt())
        return <SessionPreview title="RLZX HQ" description="ตัวอย่าง UI · ไม่มีการเรียกโมเดล" document={document} timelineDetail={activityDetail} shellToolDefaultOpen={false} />
      }}
    </Show>
  )
}

function activityDocument(stage: number, prompt: string): SessionDocument {
  const now = Date.now()
  const content: SessionDocument["messages"][number][] = []
  const search: SessionMessageAssistantTool = {
    type: "tool",
    id: "rlzx_demo_search",
    name: "grep",
    state: stage === 3
      ? { status: "running", input: { pattern: "test", path: "packages/session-ui/src" }, metadata: {} }
      : { status: "completed", input: { pattern: "test", path: "packages/session-ui/src" }, content: [{ type: "text", text: "Found related tests in packages/session-ui/src/tools" }], metadata: {} },
    time: { created: now - 2_000, ran: now - 1_900, ...(stage > 3 ? { completed: now - 1_000 } : {}) },
  }
  const shell: SessionMessageAssistantTool = {
    type: "tool",
    id: "rlzx_demo_shell",
    name: "shell",
    state: stage === 4
      ? { status: "running", input: { command: "bun test src/tools/tool-activity.test.ts", description: "ตรวจสอบการทำงานของแถวกิจกรรมและการเคลื่อนไหว" }, metadata: {} }
      : { status: "completed", input: { command: "bun test src/tools/tool-activity.test.ts", description: "ตรวจสอบการทำงานของแถวกิจกรรมและการเคลื่อนไหว" }, content: [{ type: "text", text: "17 pass\n0 fail" }], metadata: { exit: 0 } },
    time: { created: now - 1_000, ran: now - 900, ...(stage > 4 ? { completed: now - 100 } : {}) },
  }

  if (stage > 0) content.push({ id: "rlzx_demo_user", type: "user", text: prompt, time: { created: now - 5_000 }, metadata: { agent: "build", model: STORY_MODEL } })
  if (stage > 1) {
    content.push({
      id: "rlzx_demo_assistant",
      type: "assistant",
      agent: "build",
      model: STORY_MODEL,
      content: [
        { type: "reasoning", text: "ตรวจสอบโครงสร้างโปรเจกต์และข้อกำหนดก่อนแก้ไข\n\nค้นหาการทดสอบที่เกี่ยวข้องกับกิจกรรมของเครื่องมือ", time: { created: now - 3_000, ...(stage > 2 ? { completed: now - 2_000 } : {}) } },
        ...(stage > 2 ? [search] : []),
        ...(stage > 3 ? [shell] : []),
        ...(stage > 4 ? [{ type: "text" as const, text: "ตรวจสอบ UI และชุดทดสอบที่เกี่ยวข้องแล้ว: **17 ผ่าน, 0 ล้มเหลว**" }] : []),
      ],
      time: { created: now - 3_000, ...(stage > 4 ? { completed: now } : {}) },
    })
  }
  return { sessionID: CURRENT_SESSION_ID, messages: content, status: { type: stage === 0 || stage === 5 ? "idle" : "busy" }, diffs: [] }
}

export const EditThenShellTest = {
  render: implementAndVerify,
}

export const PermissionRequest = {
  render: () => (
    <SessionPreview
      title="Publish canary preview"
      description={description}
      document={permissionPendingDocument}
      request={{ type: "permission", value: activePermissionRequest }}
    />
  ),
}

export const QuestionRequest = {
  render: () => (
    <SessionPreview
      title="Add the Session review panel"
      description={description}
      document={questionPendingDocument}
      request={{ type: "question", value: activeQuestionRequest }}
    />
  ),
}

export const QuestionAnswerCounts = {
  render: () => (
    <SessionPreview
      title="Choose supporting surfaces"
      description={description}
      document={questionPendingDocument}
      request={{
        type: "question",
        value: {
          ...activeQuestionRequest,
          fields: [
            activeQuestionRequest.fields[0],
            {
              ...activeQuestionRequest.fields[1],
              options: [...activeQuestionRequest.fields[1].options, { value: "diagnostics", label: "Diagnostics" }],
            },
          ],
        },
      }}
    />
  ),
}

export const QuestionMultiSelect = {
  render: () => (
    <SessionPreview
      title="Choose supporting surfaces"
      description={description}
      document={questionPendingDocument}
      request={{ type: "question", value: { ...activeQuestionRequest, fields: [activeQuestionRequest.fields[1]] } }}
    />
  ),
}

export const McpElicitationRequest = {
  render: () => (
    <SessionPreview
      title="Publish the release"
      description={description}
      document={questionPendingDocument}
      request={{
        type: "elicitation",
        value: {
          id: "frm_elicitation_preview",
          sessionID: "global",
          title: "release is requesting input",
          metadata: {
            kind: "mcp-elicitation",
            server: "release",
            message: "Publish v2.4.0 to the selected channel? Changelog: https://example.com/releases/v2.4.0",
          },
          fields: [
            { key: "approve", type: "boolean", title: "Approve publish", required: true },
            {
              key: "channel",
              type: "string",
              title: "Channel",
              options: [
                { value: "beta", label: "Beta" },
                { value: "latest", label: "Latest" },
              ],
            },
            {
              key: "notes",
              type: "string",
              title: "Release notes",
              description: "Follow https://example.com/docs/release-notes",
              placeholder: "Optional summary",
            },
            { key: "retries", type: "integer", title: "Retries", minimum: 0, default: 2 },
          ],
        },
      }}
    />
  ),
}

export const McpUrlElicitationRequest = {
  render: () => (
    <SessionPreview
      title="Authorize the deployment"
      description={description}
      document={questionPendingDocument}
      request={{
        type: "elicitation",
        value: {
          id: "frm_url_elicitation_preview",
          sessionID: "global",
          title: "deploy is requesting input",
          metadata: { kind: "mcp-elicitation", server: "deploy", message: "Authorize access to your account" },
          fields: [{ key: "elicitation", type: "external", url: "https://example.com/authorize" }],
        },
      }}
    />
  ),
}

export const WebSearchRequest = {
  render: () => (
    <SessionPreview
      title="Search for current documentation"
      description={description}
      document={questionPendingDocument}
      request={{
        type: "websearch",
        value: {
          id: "frm_websearch_preview",
          sessionID: "ses_websearch_preview",
          title: "Web Search",
          metadata: { kind: "websearch.provider" },
          fields: [{ key: "choice", type: "string", required: true, custom: false }],
        },
      }}
    />
  ),
}

export const RetryAndInterruption = {
  render: () => (
    <SessionPreview title="Recover the interrupted run" description={description} document={retryAfterInterruption} />
  ),
}

export const ReviewPlusTerminal = {
  render: () => (
    <SessionPreview
      title="Review the terminal verification"
      description={description}
      document={{ ...terminalPassedDocument, diffs: editThenTestDocument.diffs }}
      reviewOpened
    />
  ),
}

export const ChildSession = {
  render: () => (
    <SessionPreview
      title="Inspect the child Session"
      description={description}
      document={subagentDocument}
      child={{
        agent: "surveyor",
        model: { provider: "Anthropic", name: "Claude Opus 5.5", variant: "high" },
        status: "running",
        started: Date.now() - 65_000,
      }}
    />
  ),
}

export const ChildSessionNoOutcome = {
  render: () => (
    <SessionPreview
      title="Inspect a child Session with no recorded outcome"
      description={description}
      document={subagentDocument}
      child={{
        agent: "surveyor",
        model: { provider: "Anthropic", name: "Claude Opus 5.5", variant: "high" },
        started: 0,
      }}
    />
  ),
}

function finishedChild(title: string, status: Exclude<SubagentStatus, "running">) {
  return (
    <SessionPreview
      title={title}
      description={description}
      document={subagentDocument}
      child={{
        agent: "surveyor",
        model: { provider: "Anthropic", name: "Claude Opus 5.5", variant: "high" },
        status,
        started: 0,
        ended: 252_000,
      }}
    />
  )
}

export const ChildSessionDone = {
  render: () => finishedChild("Inspect a finished child Session", "succeeded"),
}

export const ChildSessionFailed = {
  render: () => finishedChild("Inspect a failed child Session", "failed"),
}

export const ChildSessionInterrupted = {
  render: () => finishedChild("Inspect an interrupted child Session", "interrupted"),
}

export const MobileLayout = {
  globals: { viewport: { value: "mobile1", isRotated: false } },
  parameters: { viewport: { defaultViewport: "mobile1" } },
  render: () => (
    <SessionPreview
      title="Review the mobile Session"
      description={description}
      document={attachmentsAndCommentsDocument}
    />
  ),
}

export const NarrowLayout = {
  globals: { viewport: { value: "tablet", isRotated: false } },
  parameters: { viewport: { defaultViewport: "tablet" } },
  render: () => (
    <SessionPreview
      title="Review the narrow Session"
      description={description}
      document={editThenTestDocument}
      reviewOpened
    />
  ),
}
