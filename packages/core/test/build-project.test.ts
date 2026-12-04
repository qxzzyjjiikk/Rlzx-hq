import { expect, test } from "bun:test"
import fs from "node:fs/promises"
import path from "node:path"
import { profiles, snapshot, outputs } from "../src/build/project"
import { tmpdir } from "./fixture/tmpdir"

test("build discovery pins lifecycle scripts and lockfiles without executing them", async () => {
  await using tmp = await tmpdir()
  const file = path.join(tmp.path, "package.json")
  await fs.writeFile(
    file,
    JSON.stringify({
      packageManager: "bun@1.4.4",
      scripts: {
        build: "touch should-not-exist",
        prebuild: "echo before",
        postbuild: "echo after",
        "build:bad;touch-pwned": "echo bad",
        test: "echo tests",
      },
    }),
  )
  const first = await profiles(tmp.path)
  expect(first).toHaveLength(1)
  expect(first[0]).toMatchObject({ id: "build", command: "bun run build", before: "echo before", after: "echo after" })
  expect(await fs.exists(path.join(tmp.path, "should-not-exist"))).toBe(false)
  await fs.writeFile(path.join(tmp.path, "bun.lock"), "new lock")
  expect((await profiles(tmp.path))[0]?.revision).not.toBe(first[0]?.revision)
})

test("source evidence detects same-size edits and output inventory excludes symlink escape", async () => {
  await using tmp = await tmpdir()
  await fs.writeFile(path.join(tmp.path, "source.ts"), "export const a=1")
  const before = await snapshot(tmp.path)
  await fs.writeFile(path.join(tmp.path, "source.ts"), "export const a=2")
  expect((await snapshot(tmp.path)).revision).not.toBe(before.revision)
  await fs.mkdir(path.join(tmp.path, "dist"))
  await fs.writeFile(path.join(tmp.path, "dist", "result.txt"), "artifact")
  expect((await outputs(tmp.path))[0]).toMatchObject({ name: path.join("dist", "result.txt"), size: 8 })
  const clean = await snapshot(tmp.path)
  expect(clean.complete).toBe(true)
  await fs.symlink(tmp.path, path.join(tmp.path, "escape"), "junction")
  expect((await snapshot(tmp.path)).complete).toBe(false)
})
