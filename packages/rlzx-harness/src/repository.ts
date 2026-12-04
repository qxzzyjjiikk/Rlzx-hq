import { createHash } from "node:crypto"
import { lstat, readdir, readFile, readlink, realpath } from "node:fs/promises"
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path"
import { impact } from "./impact"

const generated = new Set([".git", "node_modules", "dist", "build", ".next", ".cache", ".venv", "__pycache__"])
const sensitive = (path: string) =>
  /^(\.env($|\.)|\.npmrc$|\.pypirc$|auth\.json$|credentials\.json$|id_rsa$)|\.(pem|key)$/i.test(basename(path))
const missing = (error: unknown) => error instanceof Error && "code" in error && error.code === "ENOENT"
export const digest = (text: string) => createHash("sha256").update(text).digest("hex")

export function inside(root: string, path: string) {
  const value = relative(root, path)
  return value === "" || (!isAbsolute(value) && value !== ".." && !value.startsWith(`..${sep}`))
}

export async function scopedPath(root: string, path = ".") {
  const target = await realpath(resolve(root, path))
  if (!inside(root, target)) throw new Error("Path is outside the selected workspace")
  return target
}

async function git(root: string, args: string[], signal?: AbortSignal) {
  signal?.throwIfAborted()
  const process = Bun.spawn(["git", "--no-pager", "-C", root, ...args], { stdout: "pipe", stderr: "pipe" })
  const abort = () => process.kill()
  const timer = setTimeout(abort, 10_000)
  signal?.addEventListener("abort", abort, { once: true })
  const read = async (stream: ReadableStream<Uint8Array>) => {
    const chunks: Uint8Array[] = []
    let size = 0
    for await (const chunk of stream) {
      size += chunk.length
      if (size > 16 * 1024 * 1024) {
        process.kill()
        throw new Error("Git output exceeds the inspection budget; inspect a narrower workspace")
      }
      chunks.push(chunk)
    }
    return Buffer.concat(chunks).toString("utf8")
  }
  try {
    const [stdout, stderr, code] = await Promise.all([read(process.stdout), read(process.stderr), process.exited])
    signal?.throwIfAborted()
    return { stdout, stderr, code }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener("abort", abort)
  }
}

async function walk(root: string, signal?: AbortSignal) {
  const files: string[] = []
  const pending = [""]
  while (pending.length && files.length < 100_000) {
    signal?.throwIfAborted()
    const directory = pending.pop()!
    for (const entry of await readdir(join(root, directory), { withFileTypes: true })) {
      const path = join(directory, entry.name)
      if (entry.isDirectory() && !generated.has(entry.name)) pending.push(path)
      else if (entry.isFile() || entry.isSymbolicLink()) files.push(path)
      if (files.length >= 100_000) return { files: files.sort(), complete: false }
    }
  }
  return { files: files.sort(), complete: pending.length === 0 }
}

export async function inventory(root: string, signal?: AbortSignal) {
  const head = await git(root, ["rev-parse", "HEAD"], signal)
  if (head.code !== 0) {
    // An unborn Git repository still has ignore rules; lack of a commit is not lack of Git.
    const listed = await git(root, ["ls-files", "--cached", "--others", "--exclude-standard", "-z", "--", "."], signal)
    if (listed.code === 0)
      return {
        files: [...new Set(listed.stdout.split("\0").filter(Boolean))].sort(),
        complete: true,
        head: null,
        gitRoot: root,
      }
    const found = await walk(root, signal)
    return { ...found, head: null, gitRoot: null }
  }
  const listed = await git(root, ["ls-files", "--cached", "--others", "--exclude-standard", "-z", "--", "."], signal)
  if (listed.code !== 0) throw new Error("Cannot list workspace paths through Git")
  const files = [...new Set(listed.stdout.split("\0").filter(Boolean))].sort()
  if (!files.length) return { ...(await walk(root, signal)), head: head.stdout.trim(), gitRoot: root }
  return { files, complete: true, head: head.stdout.trim(), gitRoot: root }
}

/** A current path page without the manifest/impact work or repeated summary of inspect(). */
export async function listPaths(root: string, path: string, offset: number, limit: number, signal?: AbortSignal) {
  const target = await scopedPath(root, path)
  if (!(await lstat(target)).isDirectory()) throw new Error("Path scope must be a directory")
  const listed = await inventory(target, signal)
  return {
    workspace: root,
    scope: relative(root, target) || ".",
    head: listed.head,
    indexedPaths: listed.files.length,
    complete: listed.complete,
    paths: listed.files.slice(offset, offset + limit),
    nextOffset: offset + limit < listed.files.length ? offset + limit : null,
  }
}

async function sourceState(root: string, signal?: AbortSignal) {
  const identity = await git(root, ["rev-parse", "--show-toplevel", "HEAD"], signal)
  const hasGit = identity.code === 0
  const lines = identity.stdout.trimEnd().split(/\r?\n/)
  const head = hasGit ? lines.at(-1)! : null
  const top = lines.slice(0, -1).join("\n")
  const [status, visible] = await Promise.all([
    hasGit ? git(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all", "--", "."], signal) : undefined,
    hasGit ? git(root, ["ls-files", "--cached", "--others", "--exclude-standard", "-z", "--", "."], signal) : undefined,
  ])
  if (status && status.code !== 0) throw new Error("Cannot inspect Git source state")
  if (visible && visible.code !== 0) throw new Error("Cannot inspect Git-visible source state")
  const changed: { path: string; status: string }[] = []
  const entries = status?.stdout.split("\0").filter(Boolean) ?? []
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index]
    const paths = /[RC]/.test(entry.slice(0, 2)) ? [entry.slice(3), entries[++index]] : [entry.slice(3)]
    for (const path of paths) {
      if (!path) continue
      const absolute = resolve(top, path)
      if (inside(root, absolute)) changed.push({ path: relative(root, absolute), status: entry.slice(0, 2) })
    }
  }
  const selected = !hasGit || !visible?.stdout ? await walk(root, signal) : undefined
  return {
    head,
    changed,
    status: status?.stdout ?? "",
    fullSnapshot: !!selected,
    files: selected?.files ?? [...new Set(visible!.stdout.split("\0").filter(Boolean))].sort(),
    complete: selected?.complete ?? true,
  }
}

export async function snapshot(root: string, signal?: AbortSignal) {
  const state = await sourceState(root, signal)
  const paths = [...new Set(state.fullSnapshot ? state.files : state.changed.map((file) => file.path))].sort()
  const hash = createHash("sha256")
    .update(state.head ?? "non-git")
    .update(state.status)
  const unavailable: string[] = []
  let bytes = 0
  for (const path of paths) {
    signal?.throwIfAborted()
    hash.update(path).update("\0")
    const absolute = resolve(root, path)
    const info = await lstat(absolute).catch((error: unknown) => {
      if (!missing(error)) throw error
    })
    if (!info) {
      hash.update("deleted")
      continue
    }
    if (sensitive(path)) {
      unavailable.push(path)
      continue
    }
    if (info.isSymbolicLink()) {
      hash.update(await readlink(absolute))
      unavailable.push(path)
      continue
    }
    if (!info.isFile() || info.size > 8 * 1024 * 1024 || bytes + info.size > 64 * 1024 * 1024) {
      unavailable.push(path)
      continue
    }
    const checked = await scopedPath(root, path)
    bytes += info.size
    hash.update(await readFile(checked))
  }
  return {
    fingerprint: hash.digest("hex"),
    complete: unavailable.length === 0 && state.complete,
    unavailable,
    changed: state.changed,
    head: state.head,
  }
}

export async function manifest(root: string, file: string) {
  const checked = await scopedPath(root, file)
  const info = await lstat(checked)
  if (!info.isFile() || info.size > 1024 * 1024) throw new Error(`Manifest is not a small regular file: ${file}`)
  const data: unknown = JSON.parse(await readFile(checked, "utf8"))
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`Invalid manifest: ${file}`)
  const scripts =
    "scripts" in data && data.scripts && typeof data.scripts === "object" && !Array.isArray(data.scripts)
      ? Object.fromEntries(
          Object.entries(data.scripts).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
        )
      : {}
  const dependencies = Object.entries(data)
    .filter(([field]) => ["dependencies", "devDependencies", "peerDependencies"].includes(field))
    .flatMap(([, value]) => (value && typeof value === "object" && !Array.isArray(value) ? Object.keys(value) : []))
  const workspaces: unknown = "workspaces" in data ? data.workspaces : undefined
  const workspacePatterns: unknown =
    workspaces && typeof workspaces === "object" && !Array.isArray(workspaces) && "packages" in workspaces
      ? workspaces.packages
      : workspaces
  return {
    path: file,
    name: "name" in data && typeof data.name === "string" ? data.name : undefined,
    packageManager:
      "packageManager" in data && typeof data.packageManager === "string"
        ? data.packageManager.split("@")[0]
        : undefined,
    scripts,
    dependencies,
    workspaces: Array.isArray(workspacePatterns)
      ? workspacePatterns.filter((value): value is string => typeof value === "string")
      : [],
  }
}

export async function inspect(root: string, path: string, offset: number, limit: number, signal?: AbortSignal) {
  const target = await scopedPath(root, path)
  if (!(await lstat(target)).isDirectory()) throw new Error("Inspection scope must be a directory")
  // A map needs current paths/status, not verification hashes. Verification still uses snapshot().
  const [state, scoped] = await Promise.all([
    sourceState(root, signal),
    target === root ? undefined : inventory(target, signal),
  ])
  const listed = scoped ?? state
  const all = state
  // The parsed manifest list below reports malformed manifests without hiding the rest of the repository.
  const rootManifest = (await Bun.file(join(root, "package.json")).exists())
    ? await manifest(root, "package.json").catch(() => undefined)
    : undefined
  const manifests = all.files.filter(
    (file) =>
      basename(file) === "package.json" &&
      (!rootManifest?.workspaces.length ||
        file === "package.json" ||
        rootManifest.workspaces.some((pattern) =>
          new Bun.Glob(pattern).match(file.replace(/[\\/]package\.json$/, "")),
        )),
  )
  const parsed = await Promise.all(
    manifests.slice(0, 200).map(async (file) => {
      try {
        return { value: file === "package.json" && rootManifest ? rootManifest : await manifest(root, file) }
      } catch (error) {
        return { error: { path: file, message: error instanceof Error ? error.message : "Manifest could not be read" } }
      }
    }),
  )
  const valid = parsed.flatMap((entry) => (entry.value ? [entry.value] : []))
  const packages = valid
    .slice(0, 20)
    .map((value) => ({ path: value.path, name: value.name, scripts: Object.keys(value.scripts) }))
  const errors = parsed.flatMap((entry) => (entry.error ? [entry.error] : []))
  const counts = new Map<string, number>()
  for (const file of listed.files) {
    const directory = file.split(/[\\/]/)[0]
    counts.set(directory, (counts.get(directory) ?? 0) + 1)
  }
  const directories = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 20)
  return {
    workspace: root,
    scope: relative(root, target) || ".",
    head: listed.head,
    indexedPaths: listed.files.length,
    complete: listed.complete,
    paths: listed.files.slice(offset, offset + limit),
    nextOffset: offset + limit < listed.files.length ? offset + limit : null,
    directories,
    packages,
    additionalManifests: Math.max(0, manifests.length - packages.length),
    manifestErrors: errors,
    impact: impact(valid, state.changed, all.complete && manifests.length <= 200 && !errors.length),
    changes: state.changed.slice(0, 100),
    additionalChanges: Math.max(0, state.changed.length - 100),
    instructions: listed.files.filter((file) => /(^|[\\/])(AGENTS\.md|CLAUDE\.md)$/.test(file)).slice(0, 30),
  }
}
