import type { SessionMessageAssistantReasoning } from "@opencode/client/promise"
import { useDialog } from "@opencode/ui/context/dialog"
import { useI18n } from "@opencode/ui/context/i18n"
import { Dialog, DialogHeader, DialogTitle } from "@opencode/ui/dialog"
import { Icon } from "@opencode/ui/icon"
import { TextShimmer } from "@opencode/ui/text-shimmer"
import { createEffect, createMemo, createUniqueId, on, onCleanup, Show, type JSX } from "solid-js"
import { createStore } from "solid-js/store"
import { reasoningHeading } from "../timeline/projection"
import { BasicTool } from "./basic-tool"
import { ToolActivityDots, ToolActivityIcon } from "./tool-activity-icon"
import "./reasoning-activity.css"

export type ReasoningActivityProps = {
  id: string
  content: SessionMessageAssistantReasoning
  streaming: boolean
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onContentRendered?: () => void
  renderContent: () => JSX.Element
}

/** The native dialog owns opening/focus/cleanup; timestamps and text come from the actual reasoning part. */
export function ReasoningActivity(props: ReasoningActivityProps) {
  const i18n = useI18n()
  const dialog = useDialog()
  const dialogID = `rlzx-reasoning-${createUniqueId()}`
  const [clock, setClock] = createStore({ now: Date.now() })
  const formatter = createMemo(() => new Intl.NumberFormat(i18n.locale()))
  const heading = createMemo(() => (props.streaming ? reasoningHeading(props.content.text) : undefined))
  const expanded = () => props.open ?? props.defaultOpen ?? false

  createEffect(() => {
    if (!props.streaming || props.content.time?.completed !== undefined || props.content.time?.created === undefined)
      return
    setClock("now", Date.now())
    const timer = setInterval(() => setClock("now", Date.now()), 1_000)
    onCleanup(() => clearInterval(timer))
  })
  createEffect(
    on(
      () => props.id,
      () => dialog.close(dialogID),
      { defer: true },
    ),
  )
  onCleanup(() => dialog.close(dialogID))

  const duration = createMemo(() => {
    const time = props.content.time
    if (!time || (time.completed === undefined && !props.streaming)) return undefined
    const total = Math.max(0, Math.round(((time.completed ?? clock.now) - time.created) / 1_000))
    if (total < 60) return i18n.t("ui.message.duration.seconds", { count: formatter().format(total) })
    return i18n.t("ui.message.duration.minutesSeconds", {
      minutes: formatter().format(Math.floor(total / 60)),
      seconds: formatter().format(total % 60),
    })
  })
  const title = () =>
    duration()
      ? i18n.t(props.streaming ? "ui.reasoning.thinkingFor" : "ui.reasoning.thoughtFor", { duration: duration()! })
      : i18n.t(props.streaming ? "ui.sessionTurn.status.thinking" : "ui.message.thought")

  const show = () =>
    dialog.show(
      () => (
        <Dialog size="large" variant="sheet" containerClass="rlzx-reasoning-sheet">
          <div class="rlzx-reasoning-handle" aria-hidden="true" />
          <DialogHeader>
            <DialogTitle>{title()}</DialogTitle>
          </DialogHeader>
          <div class="rlzx-reasoning-events" data-scrollable data-streaming={props.streaming ? "true" : "false"}>
            <Show
              when={props.content.text.trim()}
              fallback={<p class="rlzx-reasoning-empty">{i18n.t("ui.reasoning.noDetails")}</p>}
            >
              {props.renderContent()}
            </Show>
          </div>
        </Dialog>
      ),
      undefined,
      dialogID,
    )

  return (
    <div data-component="reasoning-part" data-timeline-part-id={props.id}>
      <Show
        when={expanded()}
        fallback={
          <button
            type="button"
            class="rlzx-reasoning-trigger"
            data-slot="collapsible-trigger"
            aria-haspopup="dialog"
            aria-expanded={dialog.active?.id === dialogID}
            aria-label={title()}
            onClick={show}
          >
            <ToolActivityIcon name="brain" active={props.streaming} />
            <span class="rlzx-reasoning-labels">
              <span data-slot="basic-tool-tool-title">
                <TextShimmer
                  text={i18n.t(props.streaming ? "ui.sessionTurn.status.thinking" : "ui.message.thought")}
                  active={props.streaming}
                />
              </span>
              <Show when={heading() || duration()}>
                {(text) => <span data-slot="basic-tool-tool-subtitle">{text()}</span>}
              </Show>
              <Show when={props.streaming}>
                <ToolActivityDots />
              </Show>
            </span>
            <Icon name="chevron-right" size="small" />
          </button>
        }
      >
        {/* Preserve the user's full/inline reasoning preference; compact rows open the sheet. */}
        <BasicTool
          icon="brain"
          status={props.streaming ? "running" : "completed"}
          compact
          hasContent
          allowOpenWhilePending
          hideDetails={!props.content.text.trim()}
          open={props.open}
          defaultOpen={props.defaultOpen}
          onOpenChange={(value) => {
            props.onOpenChange?.(value)
            props.onContentRendered?.()
          }}
          trigger={{
            title: i18n.t(props.streaming ? "ui.sessionTurn.status.thinking" : "ui.message.thought"),
            subtitle: duration(),
          }}
        >
          {props.renderContent()}
        </BasicTool>
      </Show>
    </div>
  )
}
