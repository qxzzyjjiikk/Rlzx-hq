import { Match, Switch } from "solid-js"
import { useProjectStart } from "@/home/projects/start"
import { useLanguage } from "@/runtime/i18n/language"
import { isServerFailed, isServerHealthy } from "@/runtime/server/health-machine"
import { ServerConnection } from "@/runtime/server/registry"
import { useGlobal } from "@/runtime/server/runtime"

/** The sidebar's server entry: the connection state of the server in use, opening the server panel on click. */
export function ServerBadge(props: { onClick: () => void }) {
  const language = useLanguage()
  const start = useProjectStart()
  const global = useGlobal()

  const health = () => {
    const target = start.target()

    return target.type === "loading" ? undefined : global.servers.health[ServerConnection.key(target.connection)]
  }

  const status = () => (isServerHealthy(health()) ? "healthy" : isServerFailed(health()) ? "failed" : "checking")

  return (
    <button
      type="button"
      class="rlzx-server-badge"
      data-action="vertical-tabs-server"
      data-status={status()}
      aria-label={language.t("rlzx.nav.server")}
      onClick={props.onClick}
    >
      <span class="rlzx-server-dot" aria-hidden="true" />
      <span class="rlzx-server-name">{language.t("rlzx.nav.server")}</span>
      <span class="rlzx-server-state">
        <Switch>
          <Match when={status() === "healthy"}>{language.t("rlzx.server.status.healthy")}</Match>
          <Match when={status() === "failed"}>{language.t("rlzx.server.status.failed")}</Match>
          <Match when={true}>{language.t("rlzx.server.status.checking")}</Match>
        </Switch>
      </span>
    </button>
  )
}
