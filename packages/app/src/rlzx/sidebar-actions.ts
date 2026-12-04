import { uuid } from "@opencode/util/uuid"
import { useDialog } from "@opencode/ui/context/dialog"
import { createComponent } from "solid-js"
import { ServerDialog } from "./server-dialog"
import { useProjectStart } from "@/home/projects/start"
import { useLanguage } from "@/runtime/i18n/language"
import { ServerConnection } from "@/runtime/server/registry"
import { useGlobal } from "@/runtime/server/runtime"
import { useSettingsSurface } from "@/settings/surface"
import { COMMAND_SEARCH_ID, useCommand } from "@/shell/commands/command"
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

  return {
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
