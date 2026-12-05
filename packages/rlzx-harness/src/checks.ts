import { stat } from "node:fs/promises"
import { basename, dirname, extname, join, relative, resolve } from "node:path"
import { digest, manifest, scopedPath } from "./repository"

export type Check = { id: string; kind: string; command: string; workdir: string; scriptHash: string }

const manifests = ["package.json", "pyproject.toml", "go.mod", "Cargo.toml", "Makefile", "justfile", "Justfile"]
const maxTargeted = 10
const none =
  "No project manifest (package.json, pyproject.toml, go.mod, Cargo.toml, Makefile or justfile) found in this scope; use the project's existing verification commands"
const reason =
  "Discovered scripts, not an assertion that every check is needed. Read AGENTS.md and script implementations; run the relevant checks with the existing shell tool and the exact command/workdir shown."

const exists = (file: string) => Bun.file(file).exists()
const text = async (file: string) => ((await exists(file)) ? Bun.file(file).text() : "")

export async function checks(root: string, path = ".", changed: readonly string[] = []) {
  const start = await scopedPath(root, path)
  const present = async (directory: string) => (await Promise.all(manifests.map(async (name) => ((await exists(join(directory, name))) ? [name] : [])))).flat()
  let directory = (await stat(start)).isDirectory() ? start : dirname(start)
  let found = await present(directory)
  while (!found.length && directory !== root) {
    directory = dirname(directory)
    found = await present(directory)
  }
  if (!found.length) return { checks: [] as Check[], reason: none }

  const node = found.includes("package.json") ? await nodeChecks(root, directory) : undefined
  const list: Check[] = [
    ...(await targetedChecks(directory, found, changed.map((file) => resolve(root, file)), node?.test, node?.manager)),
    ...(node?.checks ?? []),
    ...(found.includes("pyproject.toml") ? await pythonChecks(directory) : []),
    ...(found.includes("go.mod") ? goChecks(directory) : []),
    ...(found.includes("Cargo.toml") ? await rustChecks(directory) : []),
    ...(await targetChecks(directory, found)),
  ]
  return { checks: list, reason }
}

/** The package.json scripts, as before: one type check, lint, tests, build, with `check` only as a fallback. */
async function nodeChecks(root: string, directory: string) {
  const pkg = await manifest(root, relative(root, join(directory, "package.json")))
  const manager =
    pkg.packageManager ??
    ((await exists(join(root, "bun.lock"))) || (await exists(join(root, "bun.lockb")))
      ? "bun"
      : (await exists(join(root, "pnpm-lock.yaml")))
        ? "pnpm"
        : (await exists(join(root, "yarn.lock")))
          ? "yarn"
          : "npm")
  if (!["bun", "npm", "pnpm", "yarn"].includes(manager))
    throw new Error("Unrecognized package manager; inspect the manifest before choosing a check")
  const typecheck = ["typecheck:tsc", "typecheck"].find((name) => pkg.scripts[name])
  const test = pkg.scripts["test:unit"] ? ["test:unit", ...(pkg.scripts["test:browser"] ? ["test:browser"] : [])] : ["test"]
  const scripts = [typecheck, "lint", ...test, "build"].filter((name): name is string => !!name && !!pkg.scripts[name])
  if (!scripts.length && pkg.scripts.check) scripts.push("check")
  return {
    manager: manager.split("@")[0]!,
    test: pkg.scripts.test,
    checks: scripts.map((script) => ({
      id: digest(`${directory}\0${script}\0${pkg.scripts[script]}`).slice(0, 16),
      kind: script.startsWith("typecheck") ? "types" : script.startsWith("test") ? "tests" : script,
      command: `${manager} run ${script}`,
      workdir: directory,
      scriptHash: digest(pkg.scripts[script]!),
    })),
  }
}

const command = (directory: string, kind: string, line: string, source = line): Check => ({
  id: digest(`${directory}\0${kind}\0${line}\0${source}`).slice(0, 16),
  kind,
  command: line,
  workdir: directory,
  scriptHash: digest(source),
})

async function pythonChecks(directory: string) {
  const project = await text(join(directory, "pyproject.toml"))
  const pytest =
    /\[tool\.pytest|\bpytest\b/.test(project) || (await exists(join(directory, "pytest.ini"))) || (await exists(join(directory, "conftest.py")))
  return [
    ...(/\[tool\.ruff/.test(project) ? [command(directory, "lint", "ruff check .", project)] : []),
    ...(pytest ? [command(directory, "tests", "python -m pytest", project)] : []),
  ]
}

const goChecks = (directory: string) => [command(directory, "types", "go vet ./..."), command(directory, "tests", "go test ./...")]

async function rustChecks(directory: string) {
  const cargo = await text(join(directory, "Cargo.toml"))
  const clippy =
    /\[(?:workspace\.)?lints\.clippy\]/.test(cargo) || (await exists(join(directory, "clippy.toml"))) || (await exists(join(directory, ".clippy.toml")))
  return [...(clippy ? [command(directory, "lint", "cargo clippy", cargo)] : []), command(directory, "tests", "cargo test", cargo)]
}

/** Only the Makefile and justfile targets that really exist, in the order lint, check, test. */
async function targetChecks(directory: string, found: readonly string[]) {
  const make = found.includes("Makefile") ? await text(join(directory, "Makefile")) : ""
  const just = (await Promise.all(["justfile", "Justfile"].filter((name) => found.includes(name)).map((name) => text(join(directory, name))))).join("\n")
  return ["lint", "check", "test"].flatMap((target) => [
    ...(new RegExp(`^${target}\\s*:(?!=)`, "m").test(make) ? [command(directory, target === "test" ? "tests" : target, `make ${target}`, make)] : []),
    ...(new RegExp(`^${target}\\b[^\\n:]*:(?!=)`, "m").test(just) ? [command(directory, target === "test" ? "tests" : target, `just ${target}`, just)] : []),
  ])
}

const jsExtensions = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"]
const testSuffix = /\.(?:test|spec)$/
const shellSafe = /^[\w@%+=:,./-]+$/

/** The test files that sit next to, or in a conventional folder beside, the code a session changed. */
async function siblingTests(directory: string, file: string) {
  const dir = dirname(file)
  const name = basename(file, extname(file))
  const extension = extname(file)
  const candidates: string[] = []
  if (jsExtensions.includes(extension)) {
    if (testSuffix.test(name)) candidates.push(file)
    else
      for (const suffix of [extension, ...jsExtensions.filter((item) => item !== extension)])
        for (const kind of ["test", "spec"]) candidates.push(join(dir, `${name}.${kind}${suffix}`), join(dir, "__tests__", `${name}.${kind}${suffix}`))
  }
  if (extension === ".py") {
    if (name.startsWith("test_") || name.endsWith("_test")) candidates.push(file)
    else candidates.push(join(dir, `test_${name}.py`), join(dir, `${name}_test.py`), join(dir, "tests", `test_${name}.py`), join(directory, "tests", `test_${name}.py`))
  }
  if (extension === ".go") candidates.push(name.endsWith("_test") ? file : join(dir, `${name}_test.go`))
  const real = await Promise.all(candidates.map(async (item) => ((await exists(item)) ? [item] : [])))
  return [...new Set(real.flat())]
}

/**
 * Tests that sit beside the changed files, offered before the full suite. A runner is only named when the project's own
 * configuration shows which one it uses; otherwise nothing is guessed. Go tests run per package, never per file.
 */
async function targetedChecks(
  directory: string,
  found: readonly string[],
  changed: readonly string[],
  testScript?: string,
  manager = "npm",
) {
  const inside = changed.filter((file) => {
    const path = relative(directory, file)
    return !!path && !path.startsWith("..") && !path.startsWith("/") && !/^[A-Za-z]:/.test(path)
  })
  if (!inside.length) return []
  const tests = (await Promise.all(inside.map((file) => siblingTests(directory, file)))).flat()
  const relativeTests = [...new Set(tests.map((file) => relative(directory, file).replaceAll("\\", "/")))].filter((file) => shellSafe.test(file))
  const javascript = relativeTests.filter((file) => jsExtensions.includes(extname(file))).slice(0, maxTargeted)
  const python = relativeTests.filter((file) => extname(file) === ".py").slice(0, maxTargeted)
  const go = [
    ...new Set(
      relativeTests
        .filter((file) => file.endsWith("_test.go"))
        .map((file) => (dirname(file) === "." ? "." : `./${dirname(file)}`)),
    ),
  ].slice(0, maxTargeted)
  const run = (runner: string) =>
    manager === "bun" ? `bunx ${runner}` : manager === "pnpm" ? `pnpm exec ${runner}` : manager === "yarn" ? `yarn ${runner}` : `npx ${runner}`
  const jsCommand = !javascript.length || !testScript
    ? undefined
    : /\bbun test\b/.test(testScript)
      ? `bun test ${javascript.join(" ")}`
      : /\bvitest\b/.test(testScript)
        ? `${run("vitest run")} ${javascript.join(" ")}`
        : /\bjest\b/.test(testScript)
          ? `${run("jest")} ${javascript.join(" ")}`
          : undefined
  const pytest = found.includes("pyproject.toml") && (await pythonChecks(directory)).some((item) => item.command === "python -m pytest")
  return [
    ...(jsCommand ? [command(directory, "targeted-tests", jsCommand, testScript)] : []),
    ...(python.length && pytest ? [command(directory, "targeted-tests", `python -m pytest ${python.join(" ")}`)] : []),
    ...(go.length && found.includes("go.mod") ? [command(directory, "targeted-tests", `go test ${go.join(" ")}`)] : []),
  ]
}
