import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createSemantic, diagnosable, formatDiagnostics, maxDiagnostics, newDiagnostics, percentile, syntaxDiagnostics, type Diagnostic } from "./diagnostics"

const item = (code: number, message: string, line = 1): Diagnostic => ({ code, message, line, column: 1 })

test("syntax errors are found in TypeScript, TSX and JavaScript text, and valid code has none", () => {
  expect(syntaxDiagnostics("a.ts", "export const a = 1\n")).toEqual([])
  const broken = syntaxDiagnostics("a.ts", "export const a = (\n")
  expect(broken.length).toBeGreaterThan(0)
  expect(broken[0]!.line).toBeGreaterThan(0)
  expect(syntaxDiagnostics("view.tsx", "export const v = <div>{1}</div>\n")).toEqual([])
  expect(syntaxDiagnostics("view.tsx", "export const v = <div>\n").length).toBeGreaterThan(0)
  expect(syntaxDiagnostics("a.js", "const a = {\n").length).toBeGreaterThan(0)
  // A type error is not a syntax error: the cheap check stays cheap and never needs the other files.
  expect(syntaxDiagnostics("a.ts", 'export const a: number = "x"\n')).toEqual([])
})

test("only script files are checked", () => {
  for (const file of ["a.ts", "a.tsx", "a.js", "a.jsx", "a.mjs", "a.cts", "src/deep/a.mts"]) expect(diagnosable(file)).toBe(true)
  for (const file of ["a.md", "a.json", "a.py", "a.d.ts.map", "a.tsx.snap"]) expect(diagnosable(file)).toBe(false)
})

test("an error that was already there is never reported, even when its line moved", () => {
  const before = [item(2322, "Type 'string' is not assignable to type 'number'.", 4), item(2304, "Cannot find name 'x'.", 9)]
  const after = [item(2322, "Type 'string' is not assignable to type 'number'.", 7), item(2304, "Cannot find name 'x'.", 12)]
  expect(newDiagnostics(before, after)).toEqual([])
  expect(newDiagnostics([], after)).toEqual(after)
  // Counted, not just seen: a second copy of an old error is new.
  const surplus = [...after, item(2304, "Cannot find name 'x'.", 20)]
  expect(newDiagnostics(before, surplus)).toEqual([item(2304, "Cannot find name 'x'.", 20)])
  // A fixed error does not hide a new one with another message.
  expect(newDiagnostics(before, [item(2339, "Property 'y' does not exist.", 1)])).toEqual([item(2339, "Property 'y' does not exist.", 1)])
})

test("the note lists locations, caps the count and says nothing when there is nothing", () => {
  expect(formatDiagnostics([])).toBeUndefined()
  expect(formatDiagnostics([{ file: "a.ts", items: [] }])).toBeUndefined()
  const one = formatDiagnostics([{ file: "src/a.ts", items: [item(2322, "Bad type.", 3)] }])!
  expect(one).toContain("1 compiler error")
  expect(one).toContain("src/a.ts:3:1 TS2322: Bad type.")
  const many = formatDiagnostics([{ file: "a.ts", items: Array.from({ length: maxDiagnostics + 5 }, (_, index) => item(1000 + index, `m${index}`)) }])!
  expect(many.split("\n").filter((line) => line.startsWith("a.ts:"))).toHaveLength(maxDiagnostics)
  expect(many).toContain("… and 5 more")
})

test("percentiles of an empty set are undefined and ordered otherwise", () => {
  expect(percentile([], 0.5)).toBeUndefined()
  expect(percentile([5, 1, 9, 3, 7], 0.5)).toBe(5)
  expect(percentile([5, 1, 9, 3, 7], 0.95)).toBe(9)
})

let root: string
beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "rlzx-diag-")))
  await mkdir(join(root, "src"))
  await writeFile(join(root, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, noEmit: true, target: "esnext", module: "esnext", moduleResolution: "bundler", types: [] }, include: ["src"] }))
  await writeFile(join(root, "src", "dep.ts"), "export const count: number = 1\n")
  await writeFile(join(root, "src", "a.ts"), 'import { count } from "./dep"\nexport const total: number = count\n')
})
afterAll(async () => {
  await rm(root, { recursive: true, force: true })
})

test("type errors come from a warm language service and follow edits to other files", async () => {
  const semantic = createSemantic(root)
  try {
    expect(await semantic.diagnostics("src/a.ts")).toEqual([])
    // A later edit is picked up without rebuilding from scratch: mtime moves, so the file is revisited.
    await writeFile(join(root, "src", "a.ts"), 'import { count } from "./dep"\nexport const total: string = count\n')
    const later = new Date(Date.now() + 5000)
    await utimes(join(root, "src", "a.ts"), later, later)
    const broken = await semantic.diagnostics("src/a.ts")
    expect(broken).toHaveLength(1)
    expect(broken![0]).toMatchObject({ code: 2322, line: 2 })
    // The dependency changing its export surfaces in the file that uses it.
    await writeFile(join(root, "src", "a.ts"), 'import { count } from "./dep"\nexport const total: number = count\n')
    await writeFile(join(root, "src", "dep.ts"), 'export const count: string = "1"\n')
    const next = new Date(Date.now() + 10000)
    await utimes(join(root, "src", "a.ts"), next, next)
    await utimes(join(root, "src", "dep.ts"), next, next)
    expect((await semantic.diagnostics("src/a.ts"))!.map((entry) => entry.code)).toEqual([2322])
    expect(semantic.durations).toHaveLength(3)
  } finally {
    semantic.dispose()
  }
})

test("a file outside the root, without a project, or past the deadline reports nothing instead of failing", async () => {
  const semantic = createSemantic(root, { timeoutMs: 0 })
  try {
    expect(await semantic.diagnostics("../outside.ts")).toBeUndefined()
    expect(await semantic.diagnostics("/etc/passwd.ts")).toBeUndefined()
    // A zero deadline cancels the check; the result is "unknown", never an empty list that would read as clean.
    expect(await semantic.diagnostics("src/a.ts")).toBeUndefined()
  } finally {
    semantic.dispose()
  }
  const bare = await realpath(await mkdtemp(join(tmpdir(), "rlzx-diag-bare-")))
  try {
    await writeFile(join(bare, "x.ts"), "export const x = 1\n")
    const other = createSemantic(bare)
    expect(await other.diagnostics("x.ts")).toBeUndefined()
    other.dispose()
  } finally {
    await rm(bare, { recursive: true, force: true })
  }
})

test("the plugin appends only the errors an edit introduced, and type errors only when switched on", async () => {
  const { default: harness } = await import("./index")
  const { createHost } = await import("./testing")
  const { readFile } = await import("node:fs/promises")
  const text = (result: { content: string | { type: string; text: string }[] }) =>
    typeof result.content === "string" ? result.content : result.content.map((part) => part.text).join("\n")
  const dir = await realpath(await mkdtemp(join(tmpdir(), "rlzx-diag-plugin-")))
  const previous = process.env.RLZX_EDIT_SEMANTIC
  try {
    await mkdir(join(dir, "src"))
    await writeFile(join(dir, "package.json"), JSON.stringify({ name: "fixture", scripts: {} }))
    await writeFile(join(dir, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true, noEmit: true, target: "esnext", module: "esnext", moduleResolution: "bundler", types: [] }, include: ["src"] }))
    const file = join(dir, "src", "a.ts")
    // Each call differs, so the loop notice (three identical results in a row) never joins the output.
    let calls = 0
    const edit = (host: ReturnType<typeof createHost>, path: string, content: string) =>
      host.call("edit", { path, oldString: "x", newString: `y${calls++}` }, () => writeFile(join(dir, path), content))

    // Default: syntax errors only. A type error is not reported and an old syntax error is not reported again.
    delete process.env.RLZX_EDIT_SEMANTIC
    await writeFile(file, "export const ok = 1\n")
    const quick = createHost(dir)
    const stopQuick = await quick.start((await import("./index")).default)
    await quick.turn("u1")
    expect(text(await edit(quick, "src/a.ts", 'export const ok: number = "x"\n'))).toBe("ok")
    const introduced = text(await edit(quick, "src/a.ts", "export const ok = (\n"))
    expect(introduced).toContain("[RLZX diagnostics]")
    expect(introduced).toContain("src/a.ts:")
    // The same error one line lower is the old error, not a new one.
    expect(text(await edit(quick, "src/a.ts", "// moved\nexport const ok = (\n"))).toBe("ok")
    await stopQuick()

    // Switched on: the type error appears; the same error left in place by a later edit does not.
    process.env.RLZX_EDIT_SEMANTIC = "1"
    await writeFile(file, "export const ok = 1\n")
    const full = createHost(dir)
    const stopFull = await full.start(harness)
    await full.turn("u1")
    const typed = text(await edit(full, "src/a.ts", 'export const ok: number = "x"\n'))
    expect(typed).toContain("TS2322")
    const unrelated = text(await edit(full, "src/a.ts", 'export const ok: number = "x"\nexport const other = 2\n'))
    expect(unrelated).toBe("ok")
    // Other tools and non-script files are never checked.
    expect(text(await full.call("read", { path: "src/a.ts" }))).toBe("ok")
    expect(text(await edit(full, "notes.md", "# broken (\n"))).toBe("ok")
    expect(await readFile(file, "utf8")).toContain("other")
    await stopFull()
  } finally {
    if (previous === undefined) delete process.env.RLZX_EDIT_SEMANTIC
    else process.env.RLZX_EDIT_SEMANTIC = previous
    await rm(dir, { recursive: true, force: true })
  }
})
