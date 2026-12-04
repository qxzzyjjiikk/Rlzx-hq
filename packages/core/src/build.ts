export * as Build from "./build.js"

import { Build } from "@opencode/schema/build"
import { Global } from "@opencode/util/global"
import { Effect, Schema } from "effect"
import { copyFile, mkdir, readFile, realpath, rename, statfs, writeFile } from "node:fs/promises"
import path from "node:path"
import { Environment } from "./environment/index.js"
import { KeyedMutex } from "./effect/keyed-mutex.js"
import { Flag } from "./flag.js"
import { Location } from "./location.js"
import { Permission } from "./permission.js"
import { Session } from "./session.js"
import { Shell } from "./shell.js"
import { BuildProject } from "./build/project.js"

export class Failed extends Schema.TaggedError<Failed>()("Build.Failed", { message: Schema.String }) {}

const Stored = Schema.Struct({
  run: Build.Run,
  before: Schema.Array(Schema.Struct({ name: Schema.String, sha256: Schema.String, modified: Schema.Number })),
})
type Stored = typeof Stored.Type
const decodeStored = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Array(Stored)))
const lock = KeyedMutex.makeUnsafe<string>()
const io = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new Failed({ message: cause instanceof Error ? cause.message : String(cause) }),
  })

const context = Effect.gen(function* () {
  if (!(yield* Flag.enabled("build_center")))
    return yield* new Failed({ message: "Enable experimental.build_center to use Build Center" })
  const environment = yield* Environment.Service
  if (!environment.hostsServer)
    return yield* new Failed({ message: "Build Center currently requires a workspace hosted on this server" })
  const location = yield* Location.Service
  const global = yield* Global.Service
  const root = yield* io(() => realpath(location.directory))
  const storage = path.join(global.data, "builds", BuildProject.digest(root))
  return { root, storage, journal: path.join(storage, "runs.json") }
})

async function read(journal: string) {
  const text = await readFile(journal, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return "[]"
    throw error
  })
  return decodeStored(text)
}

async function save(storage: string, journal: string, records: readonly Stored[]) {
  await mkdir(storage, { recursive: true, mode: 0o700 })
  const temporary = path.join(storage, `runs-${crypto.randomUUID()}.tmp`)
  await writeFile(temporary, JSON.stringify(records), { mode: 0o600 })
  await rename(temporary, journal)
}

export const profiles = Effect.fn("Build.profiles")(function* () {
  const ctx = yield* context
  return yield* io(() => BuildProject.profiles(ctx.root))
})

export const start = Effect.fn("Build.start")(function* (input: Build.Start) {
  const ctx = yield* context
  const sessions = yield* Session.Service
  const session = yield* sessions
    .get(input.sessionID)
    .pipe(Effect.mapError(() => new Failed({ message: "Session not found" })))
  if (
    (yield* io(() => realpath(session.location.directory))) !== ctx.root ||
    session.location.workspaceID !== undefined
  )
    return yield* new Failed({ message: "Build Session does not belong to this workspace" })
  if (!input.trusted)
    return yield* new Failed({ message: "Review and approve the build and lifecycle scripts before execution" })
  const profile = (yield* io(() => BuildProject.profiles(ctx.root))).find((item) => item.id === input.profileID)
  if (!profile || profile.revision !== input.revision)
    return yield* new Failed({ message: "Build configuration changed. Refresh and review the profile again" })
  const permission = yield* Permission.Service
  // Native shell permission remains authoritative. No implicit saved grant to a script name.
  yield* permission.assert({
    sessionID: input.sessionID,
    action: "shell",
    resources: [profile.command, profile.script, profile.before, profile.after].filter(Boolean),
    save: [],
  })
  yield* list()
  const shell = yield* Shell.Service
  return yield* lock.withLock(ctx.root)(
    Effect.gen(function* () {
      const records = yield* io(() => read(ctx.journal))
      if (records.some((item) => item.run.status === "running")) {
        return yield* new Failed({
          message: "Another build is running or awaiting settlement. Refresh build history before retrying",
        })
      }
      const current = (yield* io(() => BuildProject.profiles(ctx.root))).find((item) => item.id === input.profileID)
      if (current?.revision !== profile.revision)
        return yield* new Failed({ message: "Build configuration changed while awaiting permission" })
      yield* io(() => mkdir(ctx.storage, { recursive: true, mode: 0o700 }))
      const disks = yield* io(() => Promise.all([statfs(ctx.root), statfs(ctx.storage)]))
      if (disks.some((disk) => disk.bavail * disk.bsize < 32 * 1024 * 1024))
        return yield* new Failed({
          message: "Build requires at least 32 MiB of available disk space in the workspace and artifact storage",
        })
      const source = yield* io(() => BuildProject.snapshot(ctx.root))
      const before = yield* io(() => BuildProject.outputs(ctx.root))
      const info = yield* shell
        .create(
          {
            command: profile.command,
            cwd: ctx.root,
            timeout: input.timeout,
            metadata: { build: true, sessionID: input.sessionID },
          },
          (invocation) =>
            Effect.gen(function* () {
              if (
                invocation.command !== profile.command ||
                path.resolve(invocation.cwd) !== ctx.root ||
                invocation.timeout !== input.timeout
              )
                return yield* new Failed({
                  message: "A shell plugin changed the approved command or workspace. Review the build again",
                })
              yield* permission.assert({
                sessionID: input.sessionID,
                action: "shell",
                resources: [invocation.command],
                save: [],
              })
            }),
        )
        .pipe(Effect.mapError(() => new Failed({ message: "Unable to start the approved build process" })))
      const run: Build.Run = {
        id: info.id,
        sessionID: input.sessionID,
        profile,
        source,
        status: "running",
        startedAt: info.time.started,
        artifacts: [],
        warning:
          "Build uses saved files. Source scan excludes generated directories; incomplete scans cannot pass verification.",
      }
      yield* io(() => save(ctx.storage, ctx.journal, [...records, { run, before }])).pipe(
        Effect.onError(() => shell.stop(info.id, "killed").pipe(Effect.ignore)),
      )
      return run
    }),
  )
})

export const list = Effect.fn("Build.list")(function* () {
  const ctx = yield* context
  const shell = yield* Shell.Service
  return yield* lock.withLock(ctx.root)(
    Effect.gen(function* () {
      const records = yield* io(() => read(ctx.journal))
      if (records.length === 0) return []
      const updated: Stored[] = []
      const currentSource = yield* io(() => BuildProject.snapshot(ctx.root))
      for (const record of records) {
        if (record.run.status !== "running") {
          updated.push(
            record.run.status === "passed" &&
              (!currentSource.complete || record.run.source.revision !== currentSource.revision)
              ? { ...record, run: { ...record.run, status: "stale" } }
              : record,
          )
          continue
        }
        const info = yield* shell
          .get(record.run.id)
          .pipe(Effect.catchTag("Shell.NotFoundError", () => Effect.undefined))
        if (info?.status === "running") {
          updated.push(record)
          continue
        }
        const source = currentSource
        const status: Build.Run["status"] = !info
          ? "interrupted"
          : info.status === "killed"
            ? "cancelled"
            : info.status === "timeout"
              ? "timeout"
              : info.exit !== 0
                ? "failed"
                : source.revision !== record.run.source.revision
                  ? "stale"
                  : !source.complete || !record.run.source.complete
                    ? "unverified"
                    : "passed"
        const run = {
          ...record.run,
          status,
          finishedAt: info?.time.completed ?? Date.now(),
          artifacts: Array<Build.Artifact>(),
        }
        if (info?.exit !== undefined) run.exit = info.exit
        if (info?.exit === 0 && info.status === "exited") {
          const artifacts = yield* io(async () => {
            const candidates = await BuildProject.outputs(ctx.root)
            const fresh = candidates.filter(
              (file) =>
                !record.before.some(
                  (previous) =>
                    previous.name === file.name &&
                    previous.sha256 === file.sha256 &&
                    previous.modified === file.modified,
                ),
            )
            const folder = path.join(ctx.storage, run.id)
            await mkdir(folder, { recursive: true, mode: 0o700 })
            const captured: Build.Artifact[] = []
            let size = 0
            for (const file of fresh) {
              if (size + file.size > 32 * 1024 * 1024) break
              const id = BuildProject.digest(file.name)
              await copyFile(file.path, path.join(folder, id))
              const bytes = await readFile(path.join(folder, id))
              if (BuildProject.digest(bytes) !== file.sha256) continue
              captured.push({ id, name: file.name, sha256: file.sha256, size: bytes.byteLength })
              size += bytes.byteLength
            }
            return captured
          }).pipe(
            Effect.catchTag("Build.Failed", (error) => {
              run.warning = `The build command exited successfully, but artifact capture failed: ${error.message}`
              return Effect.succeed([])
            }),
          )
          run.artifacts = artifacts
        }
        updated.push({ ...record, run })
      }
      if (records.some((record, index) => record.run.status !== updated[index]?.run.status))
        yield* io(() => save(ctx.storage, ctx.journal, updated))
      return updated.map((record) => record.run).reverse()
    }),
  )
})

export const cancel = Effect.fn("Build.cancel")(function* (id: Build.Run["id"]) {
  const runs = yield* list()
  const run = runs.find((item) => item.id === id)
  if (!run) return yield* new Failed({ message: "Build not found in this workspace" })
  const shell = yield* Shell.Service
  if (run.status === "running") {
    yield* shell
      .stop(id, "killed")
      .pipe(Effect.mapError(() => new Failed({ message: "Build process no longer available" })))
    yield* shell.wait(id).pipe(
      Effect.timeout("10 seconds"),
      Effect.mapError(
        () => new Failed({ message: "Cancellation requested; process exit not yet confirmed. Refresh build history" }),
      ),
    )
  }
  return yield* list()
})

export const output = Effect.fn("Build.output")(function* (id: Build.Run["id"], cursor = 0) {
  const ctx = yield* context
  const records = yield* io(() => read(ctx.journal))
  if (!records.some((item) => item.run.id === id))
    return yield* new Failed({ message: "Build not found in this workspace" })
  const shell = yield* Shell.Service
  return yield* shell
    .output(id, { cursor, limit: 32_768 })
    .pipe(Effect.mapError(() => new Failed({ message: "Build log is no longer retained by the shell service" })))
})

export const artifact = Effect.fn("Build.artifact")(function* (id: Build.Run["id"], artifactID: string) {
  const ctx = yield* context
  const records = yield* io(() => read(ctx.journal))
  const file = records.find((item) => item.run.id === id)?.run.artifacts.find((item) => item.id === artifactID)
  if (!file) return yield* new Failed({ message: "Artifact not found in this workspace" })
  const bytes = yield* io(() => readFile(path.join(ctx.storage, id, file.id)))
  if (BuildProject.digest(bytes) !== file.sha256) return yield* new Failed({ message: "Artifact checksum mismatch" })
  return { file, bytes }
})
