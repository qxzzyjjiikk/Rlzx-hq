import type harness from "./index"

/**
 * A capture-only host for driving the real plugin in tests: hooks are recorded and run by name in registration order,
 * synthetic messages are collected, and no provider, server or shell is involved.
 */
export function createHost(directory: string) {
  const controller = new AbortController()
  const registered: Record<string, ((event: any) => unknown)[]> = {}
  const sent: { sessionID: string; text: string }[] = []
  const store = new Map<string, unknown>()
  const noop = async () => undefined
  const register = (name: string, hook: (event: any) => unknown) => void (registered[name] ??= []).push(hook)
  const ctx: any = {
    location: { directory, workspaceID: undefined },
    storage: {
      get: async (key: string) => store.get(key),
      set: async (key: string, value: unknown) => void store.set(key, value),
      remove: async (key: string) => void store.delete(key),
      scan: async () => ({ entries: [] }),
    },
    event: {
      subscribe: () =>
        (async function* () {
          await new Promise<void>((resolve) => controller.signal.addEventListener("abort", () => resolve()))
        })(),
    },
    tool: { transform: noop, hook: async (name: string, callback: (event: any) => unknown) => register(`tool.${name}`, callback) },
    session: {
      hook: async (name: string, callback: (event: any) => unknown) => register(name, callback),
      synthetic: async (input: { sessionID: string; text: string }) => void sent.push(input),
      get: noop,
    },
    permission: { assert: noop },
    model: { list: async () => ({ data: [] }) },
    skill: { list: async () => ({ data: [] }) },
  }
  return {
    ctx,
    sent,
    async start(plugin: typeof harness) {
      const cleanup = await plugin.setup(ctx)
      return async () => {
        controller.abort()
        if (typeof cleanup === "function") await cleanup()
      }
    },
    async run(name: string, event: unknown) {
      for (const hook of registered[name] ?? []) await hook(event)
    },
    /** Starts a user turn the way Core's context hook sees it. */
    turn(id: string, text = "make the change") {
      return this.run("context", {
        sessionID: "s1", agent: "build", model: { providerID: "p", id: "m" }, system: [], tools: {}, options: {},
        messages: [{ role: "user", id, content: [{ type: "text", text }] }],
      })
    },
    /** One finished tool call, as the execute hooks see it. `input` is what the model sent. */
    async call(tool: string, input: unknown, change?: () => Promise<unknown>) {
      const id = `call-${Math.random().toString(36).slice(2)}`
      const event = { tool, sessionID: "s1", id, input, codemode: false, agent: "build", messageID: "m1" }
      await this.run("tool.execute.before", event)
      await change?.()
      const done = { ...event, status: "completed", result: { content: "ok", output: {}, metadata: {} } }
      await this.run("tool.execute.after", done)
      return done.result as { content: string | { type: string; text: string }[] }
    },
    idle() {
      return this.run("experimental.idle", { sessionID: "s1", background: [] })
    },
  }
}
