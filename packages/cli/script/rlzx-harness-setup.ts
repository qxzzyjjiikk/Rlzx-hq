import { Schema } from "effect"
import { Config } from "@opencode/schema/config"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { realpath } from "node:fs/promises"
import { parseArgs } from "node:util"

const root = resolve(import.meta.dir, "../../..")
const args = parseArgs({ options: { workspace: { type: "string" } } })
const workspace = await realpath(resolve(args.values.workspace ?? root))
const file = Bun.file(resolve(workspace, "opencode.json"))
const current: Record<string, unknown> = (await file.exists()) ? await file.json() : {}
Schema.decodeUnknownSync(Config.Info)(current)
const target = pathToFileURL(resolve(root, "packages/rlzx-harness")).href
const config = Schema.decodeUnknownSync(Config.Info)(current)
const installed =
  config.plugins?.some((plugin) => (typeof plugin === "string" ? plugin : plugin.package) === target) ?? false
const controlConfigured = config.experimental?.harness_control !== undefined
const plugins = current.plugins == null ? [] : Schema.decodeUnknownSync(Schema.Array(Schema.Unknown))(current.plugins)
const experimental =
  current.experimental == null
    ? {}
    : Schema.decodeUnknownSync(Schema.Record(Schema.String, Schema.Unknown))(current.experimental)
const merged = {
  ...current,
  plugins: installed ? current.plugins : [...plugins, { package: target }],
  experimental: { ...experimental, harness_control: config.experimental?.harness_control ?? true },
}
Schema.decodeUnknownSync(Config.Info)(merged)

const ignore = Bun.file(resolve(workspace, ".gitignore"))
const text = (await ignore.exists()) ? await ignore.text() : ""
if (!text.split(/\r?\n/).includes("/opencode.json.rlzx-harness-backup"))
  await Bun.write(ignore, `${text}${text.endsWith("\n") ? "" : "\n"}/opencode.json.rlzx-harness-backup\n`)
const backup = Bun.file(`${file.name}.rlzx-harness-backup`)
if ((await file.exists()) && !(await backup.exists())) await Bun.write(backup, await file.text(), { mode: 0o600 })
if (!installed || !controlConfigured) await Bun.write(file, JSON.stringify(merged, null, 2) + "\n", { mode: 0o600 })
console.log(
  JSON.stringify(
    {
      installed: true,
      alreadyInstalled: installed,
      workspace,
      package: target,
      modelChanged: false,
      budgetsChanged: false,
      serversRestarted: false,
      runtimeControlEnabled: merged.experimental.harness_control,
    },
    null,
    2,
  ),
)
