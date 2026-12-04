import { Schema } from "effect"
import { Config } from "@opencode/schema/config"
import { resolve } from "node:path"

const catalogURL = "https://openrouter.ai/api/v1/models"
const routerID = "openrouter/free"
const catalog = Schema.Struct({
  data: Schema.Array(Schema.Struct({
    id: Schema.String,
    context_length: Schema.Int,
    pricing: Schema.Struct({ prompt: Schema.String, completion: Schema.String }),
    supported_parameters: Schema.Array(Schema.String),
  })),
})

const response = await fetch(catalogURL, { signal: AbortSignal.timeout(20_000) })
if (!response.ok) throw new Error(`OpenRouter catalog returned HTTP ${response.status}`)
const router = Schema.decodeUnknownSync(catalog)(await response.json()).data.find((model) => model.id === routerID)
if (!router) throw new Error("Free router is absent from the live catalog; configuration was not changed")
if (![router.pricing.prompt, router.pricing.completion].every((price) => price?.trim() && Number(price) === 0))
  throw new Error("Router prices are not both zero; configuration was not changed")
if (router.context_length < 8_192) throw new Error("Router context is too small for this profile")
if (!router.supported_parameters.includes("tools")) throw new Error("Free router does not advertise tool calling")

const profile = {
  model: `openrouter/${router.id}`,
  providers: {
    openrouter: {
      models: {
        [router.id]: {
          name: "RLZX Free Cloud",
          package: "@opencode/ai/providers/openrouter",
          capabilities: { tools: true, input: ["text"], output: ["text"] },
          cost: { input: 0, output: 0 },
          // A conservative working budget; the router's advertised maximum varies by the selected model.
          limit: { context: Math.min(router.context_length, 32_000), output: 4_096 },
          body: {
            provider: {
              require_parameters: true,
              max_price: { prompt: 0, completion: 0, request: 0, image: 0 },
            },
          },
        },
      },
    },
  },
}

Schema.decodeUnknownSync(Config.Info)(profile)
const root = resolve(import.meta.dir, "../../..")
const destination = resolve(root, "config/rlzx-free-cloud.json")
await Bun.write(destination, JSON.stringify(profile, null, 2) + "\n")

if (process.argv.includes("--install")) {
  const local = Bun.file(resolve(root, "opencode.json"))
  const current = Schema.decodeUnknownSync(Config.Info)(await local.exists() ? await local.json() : {})
  const merged = {
    ...current,
    model: profile.model,
    providers: {
      ...current.providers,
      openrouter: {
        ...current.providers?.openrouter,
        models: { ...current.providers?.openrouter?.models, ...profile.providers.openrouter.models },
      },
    },
  }
  Schema.decodeUnknownSync(Config.Info)(merged)
  if (await local.exists()) {
    const ignore = Bun.file(resolve(root, ".gitignore"))
    const text = await ignore.exists() ? await ignore.text() : ""
    if (!text.split(/\r?\n/).includes("/opencode.json.rlzx-backup"))
      await Bun.write(ignore, `${text}${text.endsWith("\n") || !text ? "" : "\n"}/opencode.json.rlzx-backup\n`)
    await Bun.write(`${local.name}.rlzx-backup`, await local.text())
  }
  await Bun.write(local, JSON.stringify(merged, null, 2) + "\n")
}

console.log(JSON.stringify({
  profile: destination,
  installed: process.argv.includes("--install"),
  model: profile.model,
  advertisedContext: router.context_length,
  promptPrice: router.pricing.prompt,
  completionPrice: router.pricing.completion,
  tools: true,
  apiKeyRequired: true,
  inferenceTested: false,
  checkedAt: new Date().toISOString(),
}, null, 2))
