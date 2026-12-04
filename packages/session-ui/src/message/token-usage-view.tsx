import type { SessionMessageAssistant } from "@opencode/client/promise"
import { useI18n } from "@opencode/ui/context/i18n"
import { createMemo, For, Show } from "solid-js"
import { useTokenUsage } from "../context/token-usage"
import { shellDescription, shellPurposeKey } from "../tools/shell-purpose"
import { stepUsage, type StepKind, type TurnStep, type TurnUsage } from "./token-usage"
import "./token-usage.css"

const kindKey = {
  thinking: "ui.message.usage.kind.thinking",
  tool: "ui.message.usage.kind.tool",
  reply: "ui.message.usage.kind.reply",
} as const satisfies Record<StepKind, string>

const toolKey = {
  read: "ui.tool.read",
  list: "ui.tool.list",
  glob: "ui.tool.glob",
  grep: "ui.tool.grep",
  webfetch: "ui.tool.webfetch",
  websearch: "ui.tool.websearch",
  patch: "ui.tool.patch",
  edit: "ui.message.usage.action.edit",
  write: "ui.message.usage.action.write",
} as const

/** What the step did, in words: the agent's own description of a command, else what the command is for, else the tool. */
function useStepLabel() {
  const i18n = useI18n()

  return (step: TurnStep) => {
    const action = step.action

    if (step.kind !== "tool" || !action) return i18n.t(kindKey[step.kind])

    if (action.tool === "shell")
      return shellDescription(action.description) ?? i18n.t(shellPurposeKey(action.command ?? ""))

    return action.tool in toolKey ? i18n.t(toolKey[action.tool as keyof typeof toolKey]) : action.tool
  }
}

function useCompact() {
  const i18n = useI18n()
  const format = createMemo(
    () => new Intl.NumberFormat(i18n.locale(), { notation: "compact", maximumFractionDigits: 1 }),
  )

  return (value: number) => format().format(value)
}

/** One step's usage, small and quiet, after the step's last part. */
export function StepUsageLabel(props: { message: SessionMessageAssistant }) {
  const host = useTokenUsage()
  const i18n = useI18n()
  const compact = useCompact()
  const usage = createMemo(() => (host?.enabled ? stepUsage(props.message) : undefined))

  return (
    <Show when={usage()}>
      {(value) => (
        <div data-component="step-usage">
          {i18n.t("ui.message.usage.step", { input: compact(value().input), output: compact(value().output) })}
        </div>
      )}
    </Show>
  )
}

/** The turn's total in its footer; toggles the table of every step. */
export function TurnUsageChip(props: { usage: TurnUsage; open: boolean; onToggle: () => void }) {
  const i18n = useI18n()
  const compact = useCompact()
  const total = () => props.usage.total.input + props.usage.total.output

  return (
    <button
      type="button"
      data-component="turn-usage-chip"
      data-open={props.open ? "" : undefined}
      aria-expanded={props.open}
      onClick={() => props.onToggle()}
    >
      {i18n.t("ui.message.usage.total", { count: compact(total()) })}
    </button>
  )
}

/** Every step of the turn with its input and output, and the totals. */
export function TurnUsageTable(props: { usage: TurnUsage }) {
  const i18n = useI18n()
  const compact = useCompact()
  const label = useStepLabel()

  return (
    <table data-component="turn-usage-table">
      <caption>{i18n.t("ui.message.usage.title")}</caption>
      <thead>
        <tr>
          <th scope="col">{i18n.t("ui.message.usage.column.step")}</th>
          <th scope="col">{i18n.t("ui.message.usage.column.input")}</th>
          <th scope="col">{i18n.t("ui.message.usage.column.output")}</th>
        </tr>
      </thead>
      <tbody>
        <For each={props.usage.steps}>
          {(step) => (
            <tr>
              <th scope="row" data-kind={step.kind}>
                {step.index} · {label(step)}
              </th>
              <td>{compact(step.input)}</td>
              <td>{compact(step.output)}</td>
            </tr>
          )}
        </For>
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{i18n.t("ui.message.usage.column.total")}</th>
          <td>{compact(props.usage.total.input)}</td>
          <td>{compact(props.usage.total.output)}</td>
        </tr>
      </tfoot>
      <Show when={props.usage.savings}>
        {(savings) => (
          <tbody data-slot="harness-savings">
            <Show when={savings().omittedLines > 0}>
              <tr>
                <td colspan="3">
                  {i18n.plural("ui.message.usage.saved.lines", savings().omittedLines, {
                    count: new Intl.NumberFormat(i18n.locale()).format(savings().omittedLines),
                  })}
                </td>
              </tr>
            </Show>
            <Show when={savings().unchangedReads > 0}>
              <tr>
                <td colspan="3">
                  {i18n.plural("ui.message.usage.saved.reads", savings().unchangedReads)}
                </td>
              </tr>
            </Show>
          </tbody>
        )}
      </Show>
    </table>
  )
}
