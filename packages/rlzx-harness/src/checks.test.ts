import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { checks } from "./checks"

// Discovery only: these tests read fixture files and compare the commands offered; nothing is ever executed.
let root: string
const put = async (path: string, content = "") => {
  await mkdir(dirname(join(root, path)), { recursive: true })
  await writeFile(join(root, path), content)
}
const commands = async (path: string, changed: string[] = []) => (await checks(root, path, changed)).checks.map((item) => item.command)

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "rlzx-checks-")))
  await put("py/pyproject.toml", '[project]\nname = "x"\n[tool.pytest.ini_options]\ntestpaths = ["tests"]\n[tool.ruff]\nline-length = 100\n')
  await put("py/pkg/mod.py")
  await put("py/pkg/test_mod.py")
  await put("py/pkg/other.py")
  await put("py/tests/test_other.py")
  await put("plain/pyproject.toml", '[project]\nname = "no-tests"\n')
  await put("go/go.mod", "module example.com/x\n")
  await put("go/util/util.go")
  await put("go/util/util_test.go")
  await put("go/main.go")
  await put("rs/Cargo.toml", '[package]\nname = "x"\n')
  await put("rs/clippy/Cargo.toml", '[package]\nname = "y"\n[lints.clippy]\nall = "warn"\n')
  await put("mk/Makefile", "build:\n\tcc x.c\n\ntest:\n\t./run-tests\n\nlint: build\n\techo lint\n\nBUILD := x\n")
  await put("mk/justfile", "check:\n  echo ok\n\nrelease version:\n  echo no\n")
  await put("js/package.json", JSON.stringify({ name: "js", packageManager: "bun@1.4.4", scripts: { test: "bun test src", typecheck: "tsc --noEmit" } }))
  await put("js/src/a.ts")
  await put("js/src/a.test.ts")
  await put("js/src/b.ts")
  await put("js/src/__tests__/c.spec.ts")
  await put("js/src/c.ts")
  await put("vt/package.json", JSON.stringify({ name: "vt", packageManager: "pnpm@9.0.0", scripts: { test: "vitest run" } }))
  await put("vt/lib/x.ts")
  await put("vt/lib/x.spec.ts")
  await put("unknown/package.json", JSON.stringify({ name: "u", packageManager: "bun@1.4.4", scripts: { test: "node scripts/run.js" } }))
  await put("unknown/a.ts")
  await put("unknown/a.test.ts")
  await put("empty/readme.txt")
})
afterAll(async () => {
  await rm(root, { recursive: true, force: true })
})

test("python: pytest and a configured ruff are discovered, and an unconfigured project offers nothing", async () => {
  expect(await commands("py/pkg/mod.py")).toEqual(["ruff check .", "python -m pytest"])
  expect(await commands("plain")).toEqual([])
})

test("go: vet and the whole module's tests, never a single file", async () => {
  expect(await commands("go/main.go")).toEqual(["go vet ./...", "go test ./..."])
})

test("rust: cargo test, with clippy only where the project configures it", async () => {
  expect(await commands("rs")).toEqual(["cargo test"])
  expect(await commands("rs/clippy")).toEqual(["cargo clippy", "cargo test"])
})

test("make and just: only targets that exist, in the order lint, check, test", async () => {
  expect(await commands("mk")).toEqual(["make lint", "just check", "make test"])
  const targets = (await checks(root, "mk")).checks
  // A variable assignment and a recipe with parameters are not mistaken for the targets.
  expect(targets.map((item) => item.kind)).toEqual(["lint", "check", "tests"])
})

test("targeted tests come first and name the sibling test files of what changed", async () => {
  expect(await commands("js/src/a.ts", ["js/src/a.ts"])).toEqual(["bun test src/a.test.ts", "bun run typecheck", "bun run test"])
  // A test folder convention, and a changed test file that is its own target.
  expect(await commands("js/src/c.ts", ["js/src/c.ts"])).toEqual(["bun test src/__tests__/c.spec.ts", "bun run typecheck", "bun run test"])
  expect(await commands("js/src/a.ts", [join(root, "js/src/a.test.ts")])).toContain("bun test src/a.test.ts")
  // Both changed files with tests, one command; a file with no test adds nothing.
  expect(await commands("js/src/a.ts", ["js/src/a.ts", "js/src/b.ts", "js/src/c.ts"])).toEqual([
    "bun test src/a.test.ts src/__tests__/c.spec.ts",
    "bun run typecheck",
    "bun run test",
  ])
  expect(await commands("js/src/b.ts", ["js/src/b.ts"])).toEqual(["bun run typecheck", "bun run test"])
  expect((await checks(root, "js/src/a.ts", ["js/src/a.ts"])).checks[0]!.kind).toBe("targeted-tests")
})

test("the targeted runner follows the project's own test script and is never guessed", async () => {
  expect(await commands("vt/lib/x.ts", ["vt/lib/x.ts"])).toEqual(["pnpm exec vitest run lib/x.spec.ts", "pnpm run test"])
  // A script that names no known runner still gets its full command, but no invented targeted one.
  expect(await commands("unknown/a.ts", ["unknown/a.ts"])).toEqual(["bun run test"])
})

test("targeted tests for python and go use the project's own layout", async () => {
  expect(await commands("py/pkg/mod.py", ["py/pkg/mod.py", "py/pkg/other.py"])).toEqual([
    "python -m pytest pkg/test_mod.py tests/test_other.py",
    "ruff check .",
    "python -m pytest",
  ])
  // Go tests run per package, so a file maps to its package directory.
  expect(await commands("go/util/util.go", ["go/util/util.go"])).toEqual(["go test ./util", "go vet ./...", "go test ./..."])
  expect(await commands("go/main.go", ["go/main.go"])).toEqual(["go vet ./...", "go test ./..."])
})

test("files outside the project directory or with unsafe names are never offered as targets", async () => {
  expect(await commands("js/src/a.ts", ["py/pkg/mod.py", "../outside.ts"])).toEqual(["bun run typecheck", "bun run test"])
  await put("js/src/odd name.ts")
  await put("js/src/odd name.test.ts")
  expect(await commands("js/src/a.ts", ["js/src/odd name.ts"])).toEqual(["bun run typecheck", "bun run test"])
})

test("a scope with no manifest says so and offers nothing", async () => {
  const result = await checks(root, "empty")
  expect(result.checks).toEqual([])
  expect(result.reason).toContain("No project manifest")
})
