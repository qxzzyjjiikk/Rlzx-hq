/**
 * Static prompt overhead of the RLZX plugin: the bytes it adds to every model request.
 *
 * Loads the real plugin against a minimal capture-only host, so no action runs and no provider is called.
 * Tool definitions go through Core's own `definition()` converter (the one Core applies at registration), so the
 * schema sizes are what Core would actually advertise. Sizes are UTF-8 bytes of compact JSON.
 * Bytes are not tokens: do not read this as a token or prompt-cache measurement.
 *
 * Usage: bun script/overhead.ts
 */
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { definition } from "../../core/src/tool/runtime"
import harness from "../src/index"

const bytes = (value: string) => Buffer.byteLength(value, "utf8")
const compact = (value: unknown) => JSON.stringify(value)

type Captured = { name: string; description: string; input: unknown; [key: string]: unknown }

export async function measure() {
  const directory = await mkdtemp(join(tmpdir(), "rlzx-overhead-"))
  const controller = new AbortController()
  const captured: Captured[] = []
  const contextHooks: ((event: any) => unknown)[] = []
  const store = new Map<string, unknown>()
  const noop = async () => undefined
  const ctx: any = {
    location: { directory, workspaceID: undefined },
    storage: {
      get: async (key: string) => store.get(key),
      set: async (key: string, value: unknown) => void store.set(key, value),
      remove: async (key: string) => void store.delete(key),
      list: async () => [],
    },
    event: {
      subscribe: (_input: unknown) =>
        (async function* () {
          await new Promise<void>((resolve) => controller.signal.addEventListener("abort", () => resolve()))
        })(),
    },
    tool: {
      transform: async (callback: (editor: { add: (tool: Captured) => void }) => void) =>
        callback({ add: (tool) => void captured.push(tool) }),
      hook: noop,
    },
    session: {
      hook: async (name: string, callback: (event: any) => unknown) => {
        if (name === "context") contextHooks.push(callback)
      },
      get: noop,
    },
    permission: { assert: noop },
    model: { list: async () => ({ data: [] }) },
    skill: { list: async () => ({ data: [] }) },
  }
  try {
    const cleanup = await harness.setup(ctx)
    // Guidance depends on the active switches, so measure what the context hook really appends to an empty system.
    const event = { sessionID: "overhead", agent: "build", model: { providerID: "p", id: "m" }, system: [] as { text: string }[], messages: [], options: {}, tools: {} }
    for (const hook of contextHooks) await hook(event)
    const guidance = event.system.map((part) => part.text).join("\n")
    const tools = captured.map((tool) => {
      const advertised = definition(tool as never)
      const schema = compact(advertised.inputSchema)
      return {
        name: advertised.name,
        descriptionBytes: bytes(advertised.description),
        inputSchema: advertised.inputSchema,
        schemaBytes: bytes(schema),
        // The whole definition as it appears in a request, wrapper keys included.
        definitionBytes: bytes(compact(advertised)),
      }
    })
    controller.abort()
    if (typeof cleanup === "function") await cleanup()
    const guidanceBytes = bytes(guidance)
    const descriptionBytes = tools.reduce((sum, tool) => sum + tool.descriptionBytes, 0)
    const schemaBytes = tools.reduce((sum, tool) => sum + tool.schemaBytes, 0)
    const definitionBytes = tools.reduce((sum, tool) => sum + tool.definitionBytes, 0)
    return {
      method: "UTF-8 bytes of compact JSON; capture-only host; schemas converted by Core definition(); not tokens",
      guidanceBytes,
      tools,
      subtotal: { descriptionBytes, schemaBytes },
      // guidance + descriptions + schemas: the three parts that make up the headline figure.
      totalBytes: guidanceBytes + descriptionBytes + schemaBytes,
      // guidance + complete tool definitions (adds each definition's wrapper keys). The comparison figure for splitting tools.
      totalWithWrapperBytes: guidanceBytes + definitionBytes,
      definitionBytes,
    }
  } finally {
    controller.abort()
    await rm(directory, { recursive: true, force: true })
  }
}

if (import.meta.main) console.log(JSON.stringify(await measure(), null, 2))
