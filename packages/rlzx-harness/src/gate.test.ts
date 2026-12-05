import { expect, test } from "bun:test"
import { changedPaths, createVerifyGate, declinesChecks, isCodeFile, latestUserText, maxNudges, runGate, type GateInput } from "./gate"

const command = { kind: "tests", command: "bun run test", workdir: "/repo" }

function setup(overrides: Partial<GateInput> = {}) {
  const gate = createVerifyGate()
  const reminders: string[] = []
  const input: GateInput = {
    session: "s1",
    background: [],
    declined: false,
    verified: async () => false,
    discover: async () => [command],
    remind: async (text) => void reminders.push(text),
    ...overrides,
  }
  return { gate, input, reminders }
}

test("a code edit that nothing verified gets a reminder naming the command to run", async () => {
  const { gate, input, reminders } = setup()
  gate.begin("s1", "u1")
  gate.edited("s1", ["src/a.ts"])
  expect(await runGate(gate, input)).toBe("reminded")
  expect(reminders).toHaveLength(1)
  expect(reminders[0]).toContain("src/a.ts")
  expect(reminders[0]).toContain("bun run test (in /repo)")
})

test("no edit, a passing report, or a docs-only edit means no reminder", async () => {
  const idle = setup()
  idle.gate.begin("s1", "u1")
  expect(await runGate(idle.gate, idle.input)).toBe("nothing-changed")

  const passed = setup({ verified: async () => true })
  passed.gate.begin("s1", "u1")
  passed.gate.edited("s1", ["src/a.ts"])
  expect(await runGate(passed.gate, passed.input)).toBe("verified")
  // The pass settles the edit, so a later idle has nothing left to verify.
  expect(await runGate(passed.gate, passed.input)).toBe("nothing-changed")

  const docs = setup()
  docs.gate.begin("s1", "u1")
  docs.gate.edited("s1", ["README.md", "notes.txt", "logo.png", "config.json"])
  expect(await runGate(docs.gate, docs.input)).toBe("nothing-changed")
  expect([...idle.reminders, ...passed.reminders, ...docs.reminders]).toEqual([])
})

test("the gate stays silent when no check applies, work is still running, or the user declined checks", async () => {
  const none = setup({ discover: async () => [] })
  none.gate.begin("s1", "u1")
  none.gate.edited("s1", ["src/a.ts"])
  expect(await runGate(none.gate, none.input)).toBe("no-checks")

  const busy = setup({ background: [{ sessionID: "s1" }] })
  busy.gate.begin("s1", "u1")
  busy.gate.edited("s1", ["src/a.ts"])
  expect(await runGate(busy.gate, busy.input)).toBe("busy")
  // Work that belongs to another session does not hold this one back.
  expect(await runGate(busy.gate, { ...busy.input, background: [{ sessionID: "child" }] })).toBe("reminded")

  const declined = setup({ declined: true })
  declined.gate.begin("s1", "u1")
  declined.gate.edited("s1", ["src/a.ts"])
  expect(await runGate(declined.gate, declined.input)).toBe("declined")
  expect([...none.reminders, ...declined.reminders]).toEqual([])
})

test("a turn gets at most two reminders and a new turn starts clean", async () => {
  const { gate, input, reminders } = setup()
  gate.begin("s1", "u1")
  gate.edited("s1", ["src/a.ts"])
  for (let index = 0; index < maxNudges; index++) expect(await runGate(gate, input)).toBe("reminded")
  expect(await runGate(gate, input)).toBe("exhausted")
  expect(reminders).toHaveLength(2)

  // The same turn id keeps its count; another turn forgets both the count and the old edits.
  gate.begin("s1", "u1")
  expect(await runGate(gate, input)).toBe("exhausted")
  gate.begin("s1", "u2")
  expect(await runGate(gate, input)).toBe("nothing-changed")
  gate.edited("s1", ["src/b.ts"])
  expect(await runGate(gate, input)).toBe("reminded")
})

test("a failing step ends in a quiet outcome instead of throwing", async () => {
  const warn = console.warn
  console.warn = () => undefined
  try {
    const failing = setup({
      remind: async () => {
        throw new Error("session gone")
      },
    })
    failing.gate.begin("s1", "u1")
    failing.gate.edited("s1", ["src/a.ts"])
    expect(await runGate(failing.gate, failing.input)).toBe("error")
    const broken = setup({
      verified: async () => {
        throw new Error("storage down")
      },
    })
    broken.gate.begin("s1", "u1")
    broken.gate.edited("s1", ["src/a.ts"])
    expect(await runGate(broken.gate, broken.input)).toBe("error")
  } finally {
    console.warn = warn
  }
})

test("edited paths come from edit, write and patch inputs only", () => {
  expect(changedPaths("edit", { path: "a.ts", oldString: "x", newString: "y" })).toEqual(["a.ts"])
  expect(changedPaths("write", { path: "b.py", content: "" })).toEqual(["b.py"])
  expect(
    changedPaths("patch", {
      patchText: "*** Begin Patch\n*** Add File: c.go\n+package c\n*** Update File: d.rs\n*** Move to: e.rs\n@@\n-a\n+b\n*** Delete File: f.md\n*** End Patch",
    }),
  ).toEqual(["c.go", "d.rs", "e.rs", "f.md"])
  expect(changedPaths("read", { path: "a.ts" })).toEqual([])
  expect(changedPaths("edit", undefined)).toEqual([])
  expect(isCodeFile("src/App.TSX")).toBe(true)
  expect(isCodeFile("docs/guide.md")).toBe(false)
})

test("a request not to run checks is recognised in English and Thai", () => {
  for (const text of ["fix it but don't run the tests", "Do not run tests please", "skip the checks", "no need to run any tests", "แก้ให้หน่อย ไม่ต้องรันเทสต์", "อย่าเพิ่งตรวจ"])
    expect(declinesChecks(text)).toBe(true)
  for (const text of ["please run the tests", "fix the failing test", "the tests don't pass", undefined])
    expect(declinesChecks(text)).toBe(false)
  expect(latestUserText([{ role: "user", content: "old" }, { role: "assistant", content: "x" }, { role: "user", content: [{ type: "text", text: "skip the tests" }] }])).toBe("skip the tests")
})

test("the plugin reminds after a code edit and not after a docs edit, through the real hooks", async () => {
  const { mkdtemp, rm, writeFile } = await import("node:fs/promises")
  const { tmpdir } = await import("node:os")
  const { join } = await import("node:path")
  const { default: harness } = await import("./index")
  const { createHost } = await import("./testing")
  const directory = await mkdtemp(join(tmpdir(), "rlzx-gate-"))
  await writeFile(join(directory, "package.json"), JSON.stringify({ name: "fixture", packageManager: "bun@1.4.4", scripts: { test: "bun test" } }))
  await writeFile(join(directory, "a.ts"), "export const a = 1\n")
  const host = createHost(directory)
  const stop = await host.start(harness)
  try {
    await host.turn("u1")
    await host.call("edit", { path: "README.md", oldString: "a", newString: "b" })
    await host.idle()
    expect(host.sent).toEqual([])

    await host.call("edit", { path: "a.ts", oldString: "1", newString: "2" })
    await host.idle()
    expect(host.sent).toHaveLength(1)
    expect(host.sent[0]!.sessionID).toBe("s1")
    expect(host.sent[0]!.text).toContain("bun run test")

    await host.turn("u2", "fix it but don't run the tests")
    await host.call("write", { path: "b.ts", content: "export {}\n" })
    await host.idle()
    expect(host.sent).toHaveLength(1)
  } finally {
    await stop()
    await rm(directory, { recursive: true, force: true })
  }
})
