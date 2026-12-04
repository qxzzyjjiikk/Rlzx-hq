import { lazy, Show, Suspense } from "solid-js"
import { Command, Panel, type Plugin } from "@opencode/plugin/gui"
import type Definition from "./index"

const setup: Plugin.Setup<typeof Definition> = (ctx) => {
  const BuildPanel = lazy(() => import("./panel"))
  ctx.add(
    Command,
    (): Command => ({
      id: "open",
      title: ctx.t("open"),
      section: "general",
      bind: "ctrl+alt+b",
      featured: true,
      enabled: !!ctx.sessions.current(),
      run() {
        const session = ctx.sessions.current()

        if (session) ctx.layout.open(`${ctx.id}:main`, session, { tab: "select" })
      },
    }),
  )
  ctx.add(Panel, {
    id: "main",
    region: "side",
    mobile: { title: ctx.t("title"), kind: "menu", order: 35, icon: "terminal" },
    list: (input) => (input.open.includes("main") ? [{ id: "main", title: ctx.t("title"), closable: "hover" }] : []),
    render: (props) => (
      <Show when={`${props.session.key}:${props.session.directory}`} keyed>
        {(_key) => (
          <Suspense>
            <BuildPanel session={props.session} />
          </Suspense>
        )}
      </Show>
    ),
  })
}

export default setup
