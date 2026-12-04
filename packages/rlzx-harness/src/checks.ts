import { dirname, join, relative } from "node:path"
import { digest, manifest, scopedPath } from "./repository"

export type Check = { id: string; kind: string; command: string; workdir: string; scriptHash: string }

export async function checks(root: string, path = ".") {
  let directory = await scopedPath(root, path)
  if (!(await Bun.file(join(directory, "package.json")).exists())) {
    while (directory !== root && !(await Bun.file(join(directory, "package.json")).exists())) directory = dirname(directory)
  }
  if (!(await Bun.file(join(directory, "package.json")).exists()))
    return { checks: [] as Check[], reason: "No package.json found in this scope; use the project's existing verification commands" }
  const pkg = await manifest(root, relative(root, join(directory, "package.json")))
  const manager = pkg.packageManager ?? (
    await Bun.file(join(root, "bun.lock")).exists() || await Bun.file(join(root, "bun.lockb")).exists() ? "bun" :
    await Bun.file(join(root, "pnpm-lock.yaml")).exists() ? "pnpm" :
    await Bun.file(join(root, "yarn.lock")).exists() ? "yarn" : "npm"
  )
  if (!["bun", "npm", "pnpm", "yarn"].includes(manager)) throw new Error("Unrecognized package manager; inspect the manifest before choosing a check")
  const typecheck = ["typecheck:tsc", "typecheck"].find((name) => pkg.scripts[name])
  const test = pkg.scripts["test:unit"] ? ["test:unit", ...(pkg.scripts["test:browser"] ? ["test:browser"] : [])] : ["test"]
  const scripts = [typecheck, "lint", ...test, "build"].filter((name): name is string => !!name && !!pkg.scripts[name])
  if (!scripts.length && pkg.scripts.check) scripts.push("check")
  return {
    checks: scripts.map((script) => ({
      id: digest(`${directory}\0${script}\0${pkg.scripts[script]}`).slice(0, 16),
      kind: script.startsWith("typecheck") ? "types" : script.startsWith("test") ? "tests" : script,
      command: `${manager} run ${script}`,
      workdir: directory,
      scriptHash: digest(pkg.scripts[script]),
    })),
    reason: "Discovered scripts, not an assertion that every check is needed. Read AGENTS.md and script implementations; run the relevant checks with the existing shell tool and the exact command/workdir shown.",
  }
}
