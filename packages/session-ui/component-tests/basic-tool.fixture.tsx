import { render } from "solid-js/web"
import { createStore } from "solid-js/store"
import { For } from "solid-js"
import { BasicTool } from "../src/components/basic-tool"

export { getCachedMarkdown } from "../src/components/markdown-cache"

export function mountToolActivity() {
  const host = document.createElement("div")
  host.dataset.testid = "tool-activity-fixture"
  document.body.appendChild(host)
  render(() => {
    const [state, setState] = createStore({ status: "running" })
    const tools = [
      { icon: "glasses", title: "Reading files", subtitle: "src/app.tsx" },
      { icon: "terminal", title: "Running command", subtitle: "bun run build" },
      { icon: "brain", title: "Thinking", subtitle: "Reviewing the next step" },
      { icon: "magnifying-glass-menu", title: "Searching", subtitle: "Find related code" },
    ] as const

    return (
      <section style={{ "max-width": "560px", padding: "24px", background: "var(--v2-background-bg-base)" }}>
        <label>
          Activity status
          <select aria-label="Activity status" onChange={(event) => setState("status", event.currentTarget.value)}>
            <For each={["running", "streaming", "completed", "error", "pending"]}>
              {(status) => <option value={status}>{status}</option>}
            </For>
          </select>
        </label>
        <div style={{ display: "flex", "flex-direction": "column", gap: "20px", "margin-top": "24px" }}>
          <For each={tools}>
            {(tool) => <BasicTool icon={tool.icon} status={state.status} trigger={tool} />}
          </For>
        </div>
      </section>
    )
  }, host)
}

export function mountBasicTool() {
  const host = document.createElement("div")
  host.dataset.testid = "basic-tool-fixture"
  document.body.appendChild(host)
  render(() => {
    const [state, setState] = createStore({ label: "Initial title", titles: 0, details: 0 })

    function Title() {
      // Count construction, including JSX created by unused trigger getter reads.
      setState("titles", (value) => value + 1)

      return <span title={state.label}>{state.label}</span>
    }

    function Details() {
      setState("details", (value) => value + 1)

      return <p>Tool details</p>
    }

    return (
      <>
        <output data-testid="trigger-constructions">{state.titles}</output>
        <output data-testid="detail-mounts">{state.details}</output>
        <input
          aria-label="Trigger label"
          value={state.label}
          onInput={(event) => setState("label", event.currentTarget.value)}
        />
        <BasicTool icon="glasses" hasContent trigger={<Title />}>
          <Details />
        </BasicTool>
        <BasicTool icon="glasses" trigger={{ title: state.label, subtitle: "Tool subtitle", args: ["path=src"] }} />
        <BasicTool icon="glasses" trigger={(open) => <span>Function: {open() ? "open" : "closed"}</span>}>
          <p>Function details</p>
        </BasicTool>
      </>
    )
  }, host)
}
