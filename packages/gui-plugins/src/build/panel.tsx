import { createSignal, For, onCleanup, onMount, Show } from "solid-js"
import { Style, usePlugin, type MountedSession } from "@opencode/plugin/gui"
import { Button } from "@opencode/ui/button"
import type { Build } from "@opencode/schema/build"
import type Definition from "./index"
import { initial, transition, type Event } from "./machine"
import styles from "./styles.css?inline"

export default function BuildPanel(props: { session: MountedSession }) {
  const ctx = usePlugin<typeof Definition>()
  ctx.add(Style, styles)
  const [state, setState] = createSignal(initial())
  const [downloadError, setDownloadError] = createSignal("")
  const controller = new AbortController()
  const dispatch = (event: Event) => setState((value) => transition(value, event))
  const data = () => state().data
  const profile = () => data().profiles.find((item) => item.id === data().profileID)
  const run = () => data().runs.find((item) => item.id === data().runID)
  const active = () => data().runs.find((item) => item.status === "running")
  const busy = () => state().status === "busy"

  const request = async (operation: "refresh" | "start" | "cancel") => {
    if (busy() || !props.session.location) return
    dispatch({ type: "request", operation })
    const attempt = state().attempt
    const client = props.session.server.client.experimental.build
    const location = props.session.location

    const options = {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(operation === "start" ? 120_000 : 15_000)]),
    }

    try {
      let runID = data().runID

      if (operation === "start") {
        const selected = profile()

        if (!selected || !data().trusted) throw new Error("Review a build profile first")

        const result = await client.start(
          {
            location,
            sessionID: props.session.id,
            profileID: selected.id,
            revision: selected.revision,
            trusted: true,
            timeout: 600_000,
          },
          options,
        )

        runID = result.data.id
      }

      if (operation === "cancel") {
        const current = active()

        if (current) await client.cancel({ location, id: current.id }, options)
      }

      const [profiles, runs] = await Promise.all([
        client.profiles({ location }, options),
        client.list({ location }, options),
      ])

      runID ||= runs.data[0]?.id ?? ""
      let log = runID === data().runID ? data().log : ""
      let cursor = runID === data().runID ? data().cursor : 0
      let logSize = cursor
      const current = runs.data.find((item) => item.id === runID)

      if (current) {
        try {
          for (let page = 0; page < 8; page++) {
            const output = await client.output({ location, id: current.id, cursor }, options)
            log = (log + output.data.output).slice(-262_144)
            cursor = output.data.cursor
            logSize = output.data.size

            if (cursor >= logSize) break
          }
        } catch (error) {
          log = error instanceof Error ? error.message : String(error)
          logSize = cursor
        }
      }

      if (!controller.signal.aborted)
        dispatch({ type: "done", attempt, profiles: profiles.data, runs: runs.data, runID, log, cursor, logSize })
    } catch (error) {
      if (!controller.signal.aborted)
        dispatch({ type: "failed", attempt, message: error instanceof Error ? error.message : String(error) })
    }
  }

  const download = async (file: Build.Artifact) => {
    const selected = run()

    if (!selected || !props.session.location) return
    setDownloadError("")

    try {
      const bytes = await props.session.server.client.experimental.build.artifact(
        { location: props.session.location, id: selected.id, artifactID: file.id },
        { signal: controller.signal },
      )

      if (controller.signal.aborted) return
      const blob = new Blob([new Uint8Array(bytes)], { type: "application/octet-stream" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = file.name.split(/[\\/]/).at(-1) ?? "artifact"
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      if (!controller.signal.aborted) setDownloadError(error instanceof Error ? error.message : String(error))
    }
  }

  onMount(() => void request("refresh"))

  const timer = setInterval(() => {
    if ((active() || data().cursor < data().logSize) && state().status === "ready") void request("refresh")
  }, 2000)

  onCleanup(() => {
    controller.abort()
    clearInterval(timer)
  })

  return (
    <section class="rlzx-build" aria-label={ctx.t("title")} data-prevent-autofocus>
      <header>
        <h2>{ctx.t("title")}</h2>
        <Button size="small" variant="ghost" disabled={busy()} onClick={() => void request("refresh")}>
          {ctx.t("refresh")}
        </Button>
      </header>
      <p>{props.session.directory}</p>
      <p>{ctx.t("saved")}</p>
      <Show when={state().status === "error"}>
        <p role="alert">
          {(() => {
            const value = state()

            return value.status === "error" ? value.message : ""
          })()}
        </p>
      </Show>
      <label>
        {ctx.t("profiles")}
        <select
          aria-label={ctx.t("profiles")}
          value={data().profileID}
          disabled={busy()}
          onChange={(event) => dispatch({ type: "profile", id: event.currentTarget.value })}
        >
          <For each={data().profiles}>
            {(item) => (
              <option value={item.id}>
                {item.id} · {item.manager}
              </option>
            )}
          </For>
        </select>
      </label>
      <Show when={profile()} fallback={<p>{busy() ? ctx.t("loading") : ctx.t("empty")}</p>}>
        {(item) => (
          <>
            <pre aria-label="Build command">
              {[
                item().command,
                item().before && `pre: ${item().before}`,
                item().script,
                item().after && `post: ${item().after}`,
              ]
                .filter(Boolean)
                .join("\n")}
            </pre>
            <label class="rlzx-build-trust">
              <input
                type="checkbox"
                checked={data().trusted}
                disabled={busy()}
                onChange={(event) => dispatch({ type: "trust", value: event.currentTarget.checked })}
              />
              {ctx.t("review")}
            </label>
            <Button disabled={busy() || !data().trusted || !!active()} onClick={() => void request("start")}>
              {ctx.t("build")}
            </Button>
          </>
        )}
      </Show>
      <Show when={active()}>
        <Button variant="ghost" disabled={busy()} onClick={() => void request("cancel")}>
          {ctx.t("cancel")}
        </Button>
      </Show>
      <Show when={busy()}>
        <p role="status">{ctx.t("pending")}</p>
      </Show>
      <h3>{ctx.t("history")}</h3>
      <Show when={data().runs.length} fallback={<p>{ctx.t("noRuns")}</p>}>
        <select
          aria-label={ctx.t("history")}
          disabled={busy()}
          value={data().runID}
          onChange={(event) => {
            dispatch({ type: "run", id: event.currentTarget.value })
            void request("refresh")
          }}
        >
          <For each={data().runs}>
            {(item) => (
              <option value={item.id}>
                {item.profile.id} · {item.status} · {new Date(item.startedAt).toLocaleString()}
              </option>
            )}
          </For>
        </select>
      </Show>
      <Show when={run()}>
        {(item) => (
          <>
            <p role="status">
              {item().status} · exit {item().exit ?? "—"} · {item().source.files} files · source{" "}
              {item().source.revision.slice(0, 12)}
            </p>
            <p>{ctx.t("limitations")}</p>
            <p>{item().warning}</p>
            <h3>{ctx.t("logs")}</h3>
            <p>{ctx.t("logHint")}</p>
            <pre class="rlzx-build-log" aria-label={ctx.t("logs")}>
              {data().log || "…"}
            </pre>
            <h3>{ctx.t("artifacts")}</h3>
            <Show when={item().artifacts.length} fallback={<p>{ctx.t("noArtifacts")}</p>}>
              <For each={item().artifacts}>
                {(file) => (
                  <div class="rlzx-build-artifact">
                    <span>
                      {file.name} · {file.size.toLocaleString()} B<br />
                      <small>SHA256 {file.sha256}</small>
                    </span>
                    <Button size="small" onClick={() => void download(file)}>
                      {ctx.t("download")}
                    </Button>
                  </div>
                )}
              </For>
            </Show>
            <Show when={downloadError()}>
              <p role="alert">{downloadError()}</p>
            </Show>
          </>
        )}
      </Show>
    </section>
  )
}
