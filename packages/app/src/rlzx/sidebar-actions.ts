import { uuid } from "@opencode/util/uuid"
import { useDialog } from "@opencode/ui/context/dialog"
import { useLocation } from "@solidjs/router"
import { createComponent, createEffect, createSignal, onCleanup, untrack } from "solid-js"
import { ServerDialog } from "./server-dialog"
import {
  INITIAL_CODE_IDE_STATE,
  transitionCodeIde,
  type CodeIdeEffect,
  type CodeIdeEvent,
  type CodeIdeState,
} from "./code-ide-machine"
import { useProjectStart } from "@/home/projects/start"
import { useLanguage } from "@/runtime/i18n/language"
import { ServerConnection } from "@/runtime/server/registry"
import { useGlobal } from "@/runtime/server/runtime"
import { useSettingsSurface } from "@/settings/surface"
import { COMMAND_SEARCH_ID, useCommand } from "@/shell/commands/command"
import { openNotificationSession } from "@/shell/notifications/notification"
import { showToast } from "@/shell/notifications/toast"
import { sessionHref } from "@/shell/routes/session"
import { useTabs } from "@/shell/tabs/tabs"
import { useDirectoryPicker } from "@/workspaces/selection/picker"

export function useRlzxSidebarActions() {
  const command = useCommand()
  const settings = useSettingsSurface()
  const language = useLanguage()
  const start = useProjectStart()
  const pickDirectory = useDirectoryPicker()
  const global = useGlobal()
  const tabs = useTabs()
  const dialog = useDialog()
  const location = useLocation()

  // The Code IDE entry: see code-ide-machine.ts for the flow.
  const [ide, setIde] = createSignal<CodeIdeState>(INITIAL_CODE_IDE_STATE)
  let timer: ReturnType<typeof setTimeout> | undefined
  let opening: { server: ServerConnection.Key; sessionID: string } | undefined
  onCleanup(() => clearTimeout(timer))

  const dispatchIde = (event: CodeIdeEvent) =>
    untrack(() => {
      const next = transitionCodeIde(ide(), event)

      if (next.state !== ide()) setIde(next.state)
      next.effects.forEach(runIde)
    })

  function runIde(effect: CodeIdeEffect) {
    if (effect.type === "directory.pick") return pickCodeFolder(effect.attempt)
    if (effect.type === "session.create") return createCodeSession(effect.attempt, effect.directory)

    if (effect.type === "session.focus") {
      if (opening) openNotificationSession(tabs, opening.server, effect.sessionID)

      return
    }

    if (effect.type === "timer.start") {
      clearTimeout(timer)
      timer = setTimeout(() => dispatchIde({ type: "open.timeout", attempt: effect.attempt }), effect.timeoutMs)

      return
    }

    if (effect.type === "timer.clear") {
      clearTimeout(timer)

      return
    }

    if (effect.type === "panels.open") {
      command.trigger("file.browse")
      command.trigger("terminal.toggle")

      return
    }

    showToast({
      variant: "error",
      title: language.t(effect.reason === "create" ? "rlzx.code.failed.create" : "rlzx.code.failed.open"),
    })
  }

  function pickCodeFolder(attempt: number) {
    const target = start.target()

    if (target.type === "loading") return dispatchIde({ type: "picker.cancelled", attempt })

    if (target.type === "reconnect") {
      dispatchIde({ type: "picker.cancelled", attempt })

      return void start.start(uuid())
    }

    const server = ServerConnection.key(target.connection)

    pickDirectory({
      server: target.connection,
      title: language.t("rlzx.code.chooseFolder"),
      onSelect: async (result) => {
        const directory = Array.isArray(result) ? result[0] : result

        if (!directory) return dispatchIde({ type: "picker.cancelled", attempt })
        const project = await global.serverCtx(server)?.projects.add(directory)

        if (!project) return dispatchIde({ type: "create.failed", attempt })
        opening = { server, sessionID: "" }
        dispatchIde({ type: "directory.picked", attempt, directory })
      },
    })
  }

  function createCodeSession(attempt: number, directory: string) {
    const server = opening?.server
    const ctx = server ? global.serverCtx(server) : undefined

    if (!server || !ctx) return dispatchIde({ type: "create.failed", attempt })

    const created = ctx.data.session.create({ location: { directory }, title: language.t("rlzx.nav.code") })

    void created.request.then(
      () => {
        opening = { server, sessionID: created.id }
        dispatchIde({ type: "session.created", attempt, sessionID: created.id })
      },
      () => dispatchIde({ type: "create.failed", attempt }),
    )
  }

  // The panels belong to the session on screen, so they open only once the new session is the routed one and the
  // file and terminal commands are available for it.
  createEffect(() => {
    const state = ide()

    if (state.status !== "opening" || !opening) return
    if (location.pathname !== sessionHref(opening.server, state.sessionID)) return
    if (!["file.browse", "terminal.toggle"].every((id) => command.options.some((o) => o.id === id && !o.disabled))) return

    dispatchIde({ type: "session.ready", attempt: state.attempt })
  })

  return {
    code: () => dispatchIde({ type: "requested" }),
    server: () => {
      const target = start.target()
      const key = target.connection && ServerConnection.key(target.connection)
      dialog.show(() =>
        createComponent(ServerDialog, {
          server: () => (key ? global.serverCtx(key) : undefined),
          onSettings: () => {
            dialog.close()
            settings.openServers(key)
          },
        }),
      )
    },
    tools: () => command.trigger(COMMAND_SEARCH_ID),
    skills: () => settings.replace({ type: "root", tab: "extensions", subtab: "skills" }),
    mcp: () => settings.replace({ type: "root", tab: "extensions", subtab: "mcps" }),
    agents: () => {
      const target = start.target()

      if (target.type === "loading") return

      if (target.type === "reconnect") return void start.start(uuid())

      const server = ServerConnection.key(target.connection)

      pickDirectory({
        server: target.connection,
        title: language.t("rlzx.agents.chooseFolder"),
        onSelect: async (result) => {
          const directory = Array.isArray(result) ? result[0] : result

          if (!directory) return
          const project = await global.serverCtx(server)?.projects.add(directory)

          if (project) void tabs.newDraft({ server, directory })
        },
      })
    },
  }
}
