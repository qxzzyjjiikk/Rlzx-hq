import type { SessionMessageAssistant } from "@opencode/client/promise"
import { useI18n } from "@opencode/ui/context/i18n"
import { createMemo, For, Show } from "solid-js"
import { useTokenUsage } from "../context/token-usage"
import { stepUsage, type StepKind, type TurnUsage } from "./token-usage"
import "./token-usage.css"

const kindKey = {
  thinking: "ui.message.usage.kind.thinking",
  tool: "ui.message.usage.kind.tool",
  reply: "ui.message.usage.kind.reply",
} as const satisfies Record<StepKind, string>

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
              <th scope="row">
                {step.index} · {i18n.t(kindKey[step.kind])}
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
    </table>
  )
}
