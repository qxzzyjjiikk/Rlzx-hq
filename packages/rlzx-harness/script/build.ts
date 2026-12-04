import { dirname, join, relative, resolve } from "node:path"
import { mkdir, readdir } from "node:fs/promises"
import pkg from "../package.json"

const root = resolve(import.meta.dirname, "..")
const dist = join(root, "dist")
const result = await Bun.build({
  entrypoints: [join(root, "src/index.ts")],
  outdir: dist,
  target: "bun",
  format: "esm",
  splitting: true,
  minify: true,
  naming: { entry: "index.js", chunk: "chunks/[name]-[hash].js", asset: "assets/[name]-[hash].[ext]" },
  external: ["@opencode/plugin", "effect"],
})
if (!result.success) throw new AggregateError(result.logs, "Harness bundle failed")
await mkdir(dist, { recursive: true })
await Bun.write(
  join(dist, "package.json"),
  JSON.stringify(
    {
      name: pkg.name,
      version: pkg.version,
      type: "module",
      license: pkg.license,
      exports: { ".": "./index.js", "./server": "./index.js" },
    },
    null,
    2,
  ) + "\n",
)
await Bun.write(join(dist, "LICENSE"), Bun.file(resolve(root, "../../LICENSE")))
const compiler = dirname(Bun.resolveSync("typescript/package.json", root))
await Bun.write(join(dist, "LICENSE.typescript.txt"), Bun.file(join(compiler, "LICENSE.txt")))
const files = [
  ...result.outputs.map((file) => relative(dist, file.path)),
  "package.json",
  "LICENSE",
  "LICENSE.typescript.txt",
]
const notices = join(root, "resources/tree-sitter")
for (const file of await readdir(notices)) {
  const target = `licenses/tree-sitter/${file}`
  await Bun.write(join(dist, target), Bun.file(join(notices, file)))
  files.push(target)
}
for (const file of await readdir(compiler)) {
  if (!/notice/i.test(file)) continue
  await Bun.write(join(dist, file), Bun.file(join(compiler, file)))
  files.push(file)
}
await Bun.write(join(dist, "bundle-files.json"), JSON.stringify(files, null, 2) + "\n")
console.log(
  JSON.stringify({
    result: "passed",
    directory: dist,
    files: result.outputs.length,
    outputBytes: result.outputs.reduce((total, file) => total + file.size, 0),
    runtimePeers: ["@opencode/plugin", "effect"],
    skillResourceScriptsExecuted: false,
  }),
)
