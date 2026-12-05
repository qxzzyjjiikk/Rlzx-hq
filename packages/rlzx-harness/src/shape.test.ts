import { describe, expect, test } from "bun:test"
import { shapeShellResult, shapeText, shapesCommand, thresholdBytes } from "./shape"

const filler = (count: number, label = "ok line") => Array.from({ length: count }, (_, index) => `${label} ${index}`)
const big = (lines: string[]) => lines.join("\n") + "\n"

describe("shapeText", () => {
  test("leaves small output untouched", () => {
    const text = "hello\nworld\n"
    expect(shapeText(text)).toEqual({ text, omitted: 0, changed: false })
  })

  test("keeps head, tail and marks the omitted middle", () => {
    const lines = filler(1000)
    const result = shapeText(big(lines))
    expect(result.changed).toBe(true)
    expect(result.text).toContain("ok line 0\n")
    expect(result.text).toContain("ok line 39\n")
    expect(result.text).not.toContain("ok line 40\n")
    expect(result.text).toContain("ok line 920\n")
    expect(result.text).toContain("ok line 999\n")
    expect(result.text).toContain("[RLZX: 880 lines omitted]")
    expect(result.omitted).toBe(880)
    expect(result.text.endsWith("\n")).toBe(true)
    expect(Buffer.byteLength(result.text)).toBeLessThan(thresholdBytes)
  })

  test("keeps failure lines with context from the middle", () => {
    const lines = filler(1000)
    lines[500] = "FAIL src/thing.test.ts > does the thing"
    const result = shapeText(big(lines))
    expect(result.text).toContain("ok line 498\n")
    expect(result.text).toContain("FAIL src/thing.test.ts > does the thing")
    expect(result.text).toContain("ok line 502\n")
    expect(result.text).not.toContain("ok line 497\n")
    expect(result.text).not.toContain("ok line 503\n")
    expect(result.text.match(/\[RLZX: \d+ lines omitted\]/g)).toHaveLength(2)
  })

  test("preserves a bun test diagnostic block", () => {
    const lines = filler(1000)
    const block = [
      "12 | test(\"adds\", () => {",
      "13 |   expect(add(1, 2)).toBe(4)",
      "                          ^",
      "error: expect(received).toBe(expected)",
      "",
      "Expected: 4",
      "Received: 3",
      "      at <anonymous> (/repo/src/add.test.ts:13:24)",
      "(fail) adds [0.31ms]",
    ]
    lines.splice(500, 0, ...block)
    const result = shapeText(big(lines))
    for (const line of block) expect(result.text).toContain(line)
  })

  test("preserves a pytest traceback and tsc diagnostics", () => {
    const lines = filler(1000)
    const pytest = [
      "def test_total():",
      ">       assert total([1, 2]) == 4",
      "E       assert 3 == 4",
      "E        +  where 3 = total([1, 2])",
      "tests/test_total.py:7: AssertionError",
    ]
    const tsc = ["src/a.ts(10,5): error TS2322: Type 'string' is not assignable to type 'number'."]
    lines.splice(300, 0, ...pytest)
    lines.splice(700, 0, ...tsc)
    const result = shapeText(big(lines))
    for (const line of [...pytest, ...tsc]) expect(result.text).toContain(line)
  })

  test("strips ANSI sequences", () => {
    const lines = filler(1000).map((line) => `\u001b[32m${line}\u001b[0m`)
    const result = shapeText(big(lines))
    expect(result.text).not.toContain("\u001b")
    expect(result.text).toContain("ok line 0\n")
  })

  test("collapses repeated lines and counts only the extra repeats", () => {
    const lines = [...filler(30), ...Array.from({ length: 2000 }, () => "tick"), ...filler(30, "end")]
    const result = shapeText(big(lines))
    expect(result.text).toContain("tick\n(repeated 1999 times)\n")
    expect(result.omitted).toBe(0)
    expect(result.text).not.toContain("omitted")
  })

  test("omitted count equals source lines removed", () => {
    const lines = filler(500)
    const result = shapeText(big(lines))
    const kept = result.text.split("\n").filter((line) => line.startsWith("ok line")).length
    expect(kept + result.omitted).toBe(500)
  })

  test("returns the original when shaping would not save enough", () => {
    const lines = filler(100, "x".repeat(100))
    const text = big(lines)
    expect(Buffer.byteLength(text)).toBeGreaterThan(thresholdBytes)
    // Head 40 + tail 80 covers all 100 lines, so nothing is dropped.
    expect(shapeText(text).changed).toBe(false)
  })

  test("is idempotent", () => {
    const once = shapeText(big(filler(1000))).text
    expect(shapeText(once)).toEqual({ text: once, omitted: 0, changed: false })
  })
})

describe("shapeShellResult", () => {
  const output = big(filler(1000))
  const result = (overrides: Record<string, unknown> = {}) => ({
    output: { output, exitCode: 1, outputPath: "/tmp/full.txt", wallTimeSeconds: 1 },
    content: [{ type: "text", text: output }, { type: "text", text: "Full output: /tmp/full.txt" }],
    metadata: { status: "completed", exitCode: 1 },
    ...overrides,
  })

  test("shapes only the output part and keeps output, metadata and notices", () => {
    const original = result()
    const shaped = shapeShellResult(original)
    expect(shaped.output).toBe(original.output)
    expect(shaped.metadata).toBe(original.metadata)
    expect(shaped.content[1]).toEqual({ type: "text", text: "Full output: /tmp/full.txt" })
    expect(shaped.content[0]!.text).toContain("[RLZX:")
    expect(original.content[0]!.text).toBe(output)
  })

  test("skips background, string, mixed and unmatched content", () => {
    expect(shapeShellResult(result({ metadata: { shellID: "sh_1" } })).content).toEqual(result().content)
    expect(shapeShellResult(result({ content: output })).content as unknown).toBe(output)
    const mixed = [{ type: "text", text: output }, { type: "image", data: "x" }]
    expect(shapeShellResult(result({ content: mixed })).content as unknown).toBe(mixed)
    const other = [{ type: "text", text: "something else" }]
    expect(shapeShellResult(result({ content: other })).content as unknown).toBe(other)
  })
})

describe("shapesCommand", () => {
  test("never shapes commands that exist to show content", () => {
    for (const command of [
      "cat src/big.ts",
      "git diff",
      "git -C repo show HEAD",
      "grep -rn foo .",
      "rg foo | head -500",
      "sed -n '1,400p' a.ts",
      "ls -R",
      "find . -name '*.ts'",
    ])
      expect(shapesCommand(command)).toBe(false)
  })

  test("shapes test, build and other run output", () => {
    for (const command of ["bun test", "pytest -x", "bun run typecheck 2>&1 | tail -300", "cargo build", "echo cat"])
      expect(shapesCommand(command)).toBe(true)
    expect(shapesCommand(undefined)).toBe(true)
  })
})

describe("runners of other languages", () => {
  const passing = (count: number, make: (index: number) => string) => Array.from({ length: count }, (_, index) => make(index))

  test("go test keeps the failing test, its message and the package verdict", () => {
    const lines = [
      ...passing(500, (index) => `=== RUN   TestCase${index}\n--- PASS: TestCase${index} (0.00s)`),
      "=== RUN   TestBroken",
      "    broken_test.go:42: got 3, want 4",
      "--- FAIL: TestBroken (0.00s)",
      ...passing(500, (index) => `=== RUN   TestLater${index}\n--- PASS: TestLater${index} (0.00s)`),
      "FAIL",
      "FAIL\texample.com/x/pkg\t0.012s",
    ].join("\n").split("\n")
    const text = shapeText(big(lines)).text
    expect(text).toContain("--- FAIL: TestBroken (0.00s)")
    expect(text).toContain("broken_test.go:42: got 3, want 4")
    expect(text).toContain("FAIL\texample.com/x/pkg\t0.012s")
    expect(text).toContain("[RLZX:")
  })

  test("cargo test keeps the panic and the failures summary", () => {
    const lines = [
      ...passing(800, (index) => `test module::case_${index} ... ok`),
      "test module::broken ... FAILED",
      ...passing(200, (index) => `test module::more_${index} ... ok`),
      "",
      "failures:",
      "",
      "---- module::broken stdout ----",
      "thread 'module::broken' panicked at src/lib.rs:10:5:",
      "assertion `left == right` failed",
      "  left: 1",
      " right: 2",
      "",
      "failures:",
      "    module::broken",
      "",
      "test result: FAILED. 999 passed; 1 failed; 0 ignored",
    ]
    const text = shapeText(big(lines)).text
    expect(text).toContain("test module::broken ... FAILED")
    expect(text).toContain("panicked at src/lib.rs:10:5:")
    expect(text).toContain("  left: 1")
    expect(text).toContain(" right: 2")
    expect(text).toContain("test result: FAILED. 999 passed; 1 failed; 0 ignored")
  })

  test("pytest keeps the failing test's traceback and the short summary", () => {
    const lines = [
      "============================= test session starts ==============================",
      ...passing(900, (index) => `tests/test_case_${index}.py .`),
      "=================================== FAILURES ===================================",
      "_______________________________ test_total ________________________________",
      "",
      "    def test_total():",
      ">       assert total([1, 2]) == 4",
      "E       assert 3 == 4",
      "",
      "tests/test_math.py:7: AssertionError",
      "=========================== short test summary info ============================",
      "FAILED tests/test_math.py::test_total - assert 3 == 4",
      "========================= 1 failed, 900 passed in 3.21s ========================",
    ]
    const text = shapeText(big(lines)).text
    expect(text).toContain("E       assert 3 == 4")
    expect(text).toContain("tests/test_math.py:7: AssertionError")
    expect(text).toContain("FAILED tests/test_math.py::test_total - assert 3 == 4")
    expect(text).toContain("1 failed, 900 passed in 3.21s")
  })

  test("tsc keeps every error line and the count", () => {
    const lines = [
      ...passing(600, (index) => `src/ok${index}.ts checked`),
      "src/a.ts(3,5): error TS2322: Type 'string' is not assignable to type 'number'.",
      "src/b.ts(9,1): error TS2304: Cannot find name 'x'.",
      ...passing(600, (index) => `src/later${index}.ts checked`),
      "Found 2 errors in 2 files.",
    ]
    const text = shapeText(big(lines)).text
    expect(text).toContain("src/a.ts(3,5): error TS2322")
    expect(text).toContain("src/b.ts(9,1): error TS2304")
    expect(text).toContain("Found 2 errors in 2 files.")
  })
})
