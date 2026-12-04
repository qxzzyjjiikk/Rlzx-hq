export * as BuildProject from "./project.js"

import { createHash } from "node:crypto"
import { lstat, readdir, readFile, realpath } from "node:fs/promises"
import path from "node:path"
import { Schema } from "effect"
import { Build } from "@opencode/schema/build"

const Manifest = Schema.Struct({
  packageManager: Schema.optionalKey(Schema.String),
  scripts: Schema.optionalKey(Schema.Record(Schema.String, Schema.String)),
})
const decodeManifest = Schema.decodeUnknownSync(Schema.fromJsonString(Manifest))
const skipped = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "out",
  "coverage",
  ".cache",
  ".turbo",
  ".next",
  "target",
  ".tokenop",
])

export const digest = (value: string | Uint8Array) => createHash("sha256").update(value).digest("hex")

/** Only literal script names reach a shell; script bodies remain visible for explicit review. */
export async function profiles(root: string): Promise<Build.Profile[]> {
  const filename = path.join(root, "package.json")
  if (!(await lstat(filename)).isFile() || (await realpath(filename)) !== filename)
    throw new Error("package.json must be a regular workspace file")
  const text = await readFile(filename, "utf8")
  if (Buffer.byteLength(text) > 1024 * 1024) throw new Error("package.json exceeds 1 MiB")
  const manifest = decodeManifest(text)
  const manager = manifest.packageManager?.split("@")[0] ?? (await detectManager(root))
  if (!["bun", "npm", "pnpm", "yarn"].includes(manager)) throw new Error("Unsupported package manager")
  // Trust changes when lifecycle scripts, manager settings, or lockfiles change.
  const locks = await Promise.all(
    ["bun.lock", "bun.lockb", "package-lock.json", "pnpm-lock.yaml", "yarn.lock", ".npmrc", ".yarnrc.yml"].map(
      async (name) => {
        const file = path.join(root, name)
        if (!(await exists(file))) return ""
        if ((await realpath(file)) !== file) throw new Error("Build configuration cannot be a symlink")
        const stat = await lstat(file)
        if (stat.size > 16 * 1024 * 1024) throw new Error("Build configuration exceeds 16 MiB")
        return name + digest(await readFile(file))
      },
    ),
  )
  const revision = digest(text + locks.join("\n"))
  return Object.entries(manifest.scripts ?? {})
    .filter(([id]) => /^(?:build|pack)(?::[a-zA-Z0-9_-]+)*$/.test(id))
    .map(([id, script]) => ({
      id,
      script,
      command: `${manager} run ${id}`,
      manager,
      revision,
      before: manifest.scripts?.[`pre${id}`] ?? "",
      after: manifest.scripts?.[`post${id}`] ?? "",
    }))
}

/** Bounded source digest; incomplete scans can never produce verified passes. */
export async function snapshot(root: string): Promise<Build.Snapshot> {
  const hash = createHash("sha256")
  const queue = [root]
  let files = 0
  let bytes = 0
  let complete = true
  for (const directory of queue) {
    const entries = (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))
    for (const entry of entries) {
      if (skipped.has(entry.name)) continue
      const file = path.join(directory, entry.name)
      if (entry.isSymbolicLink()) {
        complete = false
        continue
      }
      if (entry.isDirectory()) {
        queue.push(file)
        continue
      }
      if (!entry.isFile()) continue
      const stat = await lstat(file)
      files++
      bytes += stat.size
      if (files > 10_000 || bytes > 32 * 1024 * 1024) return { revision: hash.digest("hex"), files, complete: false }
      hash
        .update(path.relative(root, file))
        .update("\0")
        .update(await readFile(file))
        .update("\0")
    }
  }
  return { revision: hash.digest("hex"), files, complete }
}

export async function outputs(root: string) {
  const result: Array<{ path: string; name: string; sha256: string; size: number; modified: number }> = []
  const queue = ["dist", "build", "out"].map((name) => path.join(root, name)).filter((file) => file !== root)
  for (const directory of queue) {
    if (!(await exists(directory))) continue
    const stat = await lstat(directory)
    if (!stat.isDirectory() || (await realpath(directory)) !== directory) continue
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name)
      if (entry.isDirectory()) {
        if (queue.length < 100) queue.push(file)
        continue
      }
      if (!entry.isFile() || result.length >= 100) continue
      const stat = await lstat(file)
      if (stat.size > 10 * 1024 * 1024) continue
      result.push({
        path: file,
        name: path.relative(root, file),
        sha256: digest(await readFile(file)),
        size: stat.size,
        modified: stat.mtimeMs,
      })
    }
  }
  return result
}

async function exists(file: string) {
  return lstat(file).then(
    () => true,
    (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return false
      throw error
    },
  )
}

async function detectManager(root: string) {
  for (const [file, manager] of [
    ["bun.lock", "bun"],
    ["bun.lockb", "bun"],
    ["pnpm-lock.yaml", "pnpm"],
    ["yarn.lock", "yarn"],
  ]) {
    if (file && (await exists(path.join(root, file)))) return manager ?? "npm"
  }
  return "npm"
}
