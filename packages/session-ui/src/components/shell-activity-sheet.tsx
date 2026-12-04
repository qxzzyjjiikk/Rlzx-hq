import { createMediaQuery } from "@solid-primitives/media"
import { useDialog } from "@opencode/ui/context/dialog"
import { useI18n } from "@opencode/ui/context/i18n"
import { Dialog, DialogHeader, DialogTitle } from "@opencode/ui/dialog"
import { TextShimmer } from "@opencode/ui/text-shimmer"
import { createUniqueId, onCleanup, Show, type JSX } from "solid-js"
import { ToolActivityDots, ToolActivityIcon } from "./tool-activity-icon"
import "./shell-activity-sheet.css"

/** Mobile shell details share the same reviewable command and output as the desktop row. */
export function createShellActivitySheet(input: {
  pending: () => boolean
  purpose: () => string
  render: () => JSX.Element
}) {
  const mobile = createMediaQuery("(max-width: 767px)")
  const dialog = useDialog()
  const i18n = useI18n()
  const id = `rlzx-shell-${createUniqueId()}`

  onCleanup(() => dialog.close(id))

  const show = () =>
    dialog.show(
      () => (
        <Dialog size="large" variant="sheet" sheetSize="compact" containerClass="rlzx-shell-sheet">
          <div class="rlzx-shell-sheet-handle" aria-hidden="true" />
          <DialogHeader>
            <DialogTitle>{i18n.t("ui.tool.shell.summary")}</DialogTitle>
          </DialogHeader>
          <div class="rlzx-shell-sheet-body" data-scrollable>
            <div class="rlzx-shell-sheet-step">
              <ToolActivityIcon name="terminal" active={input.pending()} />
              <span>
                <TextShimmer text={input.purpose()} active={input.pending()} />
              </span>
              <Show when={input.pending()}>
                <ToolActivityDots />
              </Show>
            </div>
            <div class="rlzx-shell-sheet-result">{input.render()}</div>
          </div>
        </Dialog>
      ),
      undefined,
      id,
    )

  return { mobile, show }
}
