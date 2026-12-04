import { createMemo, createSignal, Match, onCleanup, Show, Switch, For } from "solid-js"
import { Dialog, DialogBody, DialogHeader, DialogTitle } from "@opencode/ui/dialog"
import { Button } from "@opencode/ui/button"
import { Loader } from "@opencode/ui/loader"
import { createCopyFeedback, writeClipboard } from "@opencode/session-ui/copy"
import { useLanguage } from "@/runtime/i18n/language"
import { usePlatform } from "@/runtime/platform/platform"
import { showToast } from "@/shell/notifications/toast"
import type { ServerCtx } from "@/runtime/server/runtime"
import { serverAddress } from "@/servers/connect/pairing"
import { localServer, pairingUrl, transitionServer, type ServerEvent, type ServerState } from "./server-machine"

export function ServerDialog(props: { server: () => ServerCtx | undefined; onSettings: () => void }) {
  const language = useLanguage()
  const [state, setState] = createSignal<ServerState>({ type: "loading", attempt: 0 })
  const controller = new AbortController()
  const dispatch = (event: ServerEvent) => setState((current) => transitionServer(current, event))

  const ready = createMemo(() => {
    const current = state()

    return current.type === "ready" ? current : undefined
  })

  const link = createMemo(() => pairingUrl(state()))

  const load = () => {
    dispatch({ type: "load" })
    const currentState = state()

    if (currentState.type !== "loading") return
    const attempt = currentState.attempt
    const server = props.server()

    if (!server) return dispatch({ type: "failed", attempt })
    const current = server.sdk.url
    void server.sdk.api.server.info({ signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8_000)]) }).then(
      (info) => dispatch({ type: "loaded", attempt, current, urls: info.urls }),
      () => dispatch({ type: "failed", attempt }),
    )
  }

  const pair = () => {
    const previous = state()
    dispatch({ type: "pair" })
    const currentState = state()

    if (currentState === previous || currentState.type !== "ready" || currentState.pairing.type !== "loading") return
    const attempt = currentState.attempt
    const server = props.server()

    if (!server || !currentState.urls.includes(serverAddress(server.sdk.url) ?? ""))
      return dispatch({ type: "pair.failed", attempt })
    void server.sdk.api.server.pair({ signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8_000)]) }).then(
      (value) =>
        dispatch({ type: "paired", attempt, code: value.code, expiresAt: Date.now() + value.expires_in * 1_000 }),
      () => dispatch({ type: "pair.failed", attempt }),
    )
  }

  load()
  const tick = () => dispatch({ type: "expired", now: Date.now() })
  const clock = setInterval(tick, 1_000)
  document.addEventListener("visibilitychange", tick)
  onCleanup(() => {
    dispatch({ type: "dispose" })
    controller.abort()
    clearInterval(clock)
    document.removeEventListener("visibilitychange", tick)
  })

  return (
    <Dialog fit class="rlzx-server-dialog">
      <DialogHeader>
        <DialogTitle>{language.t("rlzx.nav.server")}</DialogTitle>
      </DialogHeader>
      <DialogBody class="flex flex-col gap-5 p-5 pt-1">
        <p class="text-13-regular text-v2-text-text-muted">{language.t("rlzx.server.description")}</p>
        <Switch>
          <Match when={state().type === "loading"}>
            <div role="status" class="flex items-center gap-2">
              <Loader />
              {language.t("rlzx.server.loading")}
            </div>
          </Match>
          <Match when={state().type === "error"}>
            <p role="alert">{language.t("rlzx.server.error")}</p>
            <Button onClick={load}>{language.t("common.retry")}</Button>
          </Match>
          <Match when={ready()}>
            {(state) => (
              <>
                <fieldset class="flex min-w-0 flex-col gap-2">
                  <legend class="mb-2 text-13-medium">{language.t("rlzx.server.address")}</legend>
                  <For each={state().urls}>
                    {(url) => (
                      <label class="rlzx-server-choice">
                        <input
                          type="radio"
                          name="rlzx-server-address"
                          checked={state().selected === url}
                          onChange={() => dispatch({ type: "select", url })}
                        />
                        <span class="min-w-0">
                          <span class="rlzx-server-address" dir="ltr">
                            {url}
                          </span>
                          <span class="rlzx-server-hint">
                            {language.t(localServer(url) ? "rlzx.server.local" : "rlzx.server.network")}
                          </span>
                        </span>
                      </label>
                    )}
                  </For>
                </fieldset>
                <Show when={state().selected} keyed>
                  {(url) => <ServerLink url={url} label={language.t("rlzx.server.address")} />}
                </Show>
                <Show when={localServer(state().selected)}>
                  <p class="rlzx-server-note">{language.t("rlzx.server.localNote")}</p>
                </Show>
                <div class="rlzx-server-pairing">
                  <p class="text-13-medium">{language.t("rlzx.server.signIn")}</p>
                  <p class="rlzx-server-hint">{language.t("rlzx.server.pairNote")}</p>
                  <Button onClick={pair} disabled={state().pairing.type === "loading"}>
                    {language.t(state().pairing.type === "loading" ? "rlzx.server.creating" : "rlzx.server.createLink")}
                  </Button>
                  <Show when={state().pairing.type === "error"}>
                    <p role="alert">{language.t("rlzx.server.pairFailed")}</p>
                  </Show>
                  <Show when={link()} keyed>
                    {(url) => <ServerLink url={url} label={language.t("rlzx.server.signIn")} />}
                  </Show>
                </div>
              </>
            )}
          </Match>
        </Switch>
        <div class="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={load} disabled={state().type === "loading"}>
            {language.t("rlzx.server.refresh")}
          </Button>
          <Button variant="ghost" onClick={props.onSettings}>
            {language.t("rlzx.server.settings")}
          </Button>
        </div>
      </DialogBody>
    </Dialog>
  )
}

function ServerLink(props: { url: string; label: string }) {
  const language = useLanguage()
  const platform = usePlatform()

  const copy = createCopyFeedback({
    write: writeClipboard,
    onError: () => showToast({ variant: "error", title: language.t("rlzx.server.copyFailed") }),
  })

  return (
    <div class="rlzx-server-link">
      <input
        class="rlzx-server-address"
        aria-label={props.label}
        value={props.url}
        readOnly
        dir="ltr"
        onFocus={(event) => event.currentTarget.select()}
      />
      <div class="flex flex-wrap gap-2">
        <Button size="small" onClick={() => copy.copy(props.url)}>
          {language.t(copy.copied() ? "common.copied" : "rlzx.server.copy")}
        </Button>
        <Button size="small" variant="outline" onClick={() => platform.openExternal(props.url)}>
          {language.t("rlzx.server.open")}
        </Button>
      </div>
    </div>
  )
}
