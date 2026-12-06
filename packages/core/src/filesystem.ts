export * as FileSystem from "./filesystem.js"

import { makeLocationNode } from "@opencode/util/effect/app-node"
import path from "path"
import { Context, Effect, Layer, type Option, type PlatformError, Predicate, Schema, type Stream } from "effect"
import { FSUtil } from "@opencode/util/fs-util"
import { Environment } from "./environment/index.js"
import { Location } from "./location.js"
import { AbsolutePath, PositiveInt, RelativePath } from "./schema.js"
import { FileSystemSearch } from "./filesystem/search.js"
import { Entry, FileSystem, FindInput, Write } from "@opencode/schema/filesystem"
import { createHash } from "node:crypto"
import { isUtf8 } from "node:buffer"
import { FileMutation } from "./file-mutation.js"
export { Entry, Match, Submatch } from "@opencode/schema/filesystem"

export interface ReadInput {
  readonly path: RelativePath
}

export interface WriteInput {
  /** Absolute, or relative to the location directory. */
  readonly path: string
  readonly data: Uint8Array
}

export class NotFoundError extends Schema.TaggedError<NotFoundError>()("FileSystem.NotFoundError", {
  path: RelativePath,
}) {}

export class DocumentConflict extends Schema.TaggedError<DocumentConflict>()("FileSystem.DocumentConflict", {
  path: RelativePath,
}) {}

export class DocumentUnsupported extends Schema.TaggedError<DocumentUnsupported>()("FileSystem.DocumentUnsupported", {
  path: RelativePath,
}) {}

/** A write the server could not make for a reason the client can act on; any other failure is a defect. */
export class WriteError extends Schema.TaggedError<WriteError>()("FileSystem.WriteError", {
  path: AbsolutePath,
  kind: Schema.Literals(["name-too-long", "no-space", "access-denied"]),
}) {}

export class DirectoryNotFoundError extends Schema.TaggedError<DirectoryNotFoundError>()(
  "FileSystem.DirectoryNotFoundError",
  {
    directory: AbsolutePath,
    cause: Schema.Defect(),
  },
) {
  override get message() {
    return `Directory not found: ${this.directory}`
  }
}

export class DirectoryAccessDeniedError extends Schema.TaggedError<DirectoryAccessDeniedError>()(
  "FileSystem.DirectoryAccessDeniedError",
  {
    directory: AbsolutePath,
    cause: Schema.Defect(),
  },
) {
  override get message() {
    return `Access denied to directory: ${this.directory}`
  }
}

export const Content = Schema.Struct({
  uri: Schema.String,
  name: Schema.String.pipe(Schema.optional),
  content: Schema.String,
  encoding: Schema.Literals(["utf8", "base64"]),
  mime: Schema.String,
}).annotate({ identifier: "FileSystem.Content" })
export type Content = typeof Content.Type

export interface ListInput {
  readonly path?: string
}

export { FindInput, Write }

export const DEFAULT_SEARCH_LIMIT = 100
export const DEFAULT_SEARCH_TIMEOUT_MS = 30_000

export class GlobInput extends Schema.Class<GlobInput>("FileSystem.GlobInput")({
  pattern: Schema.String,
  path: Schema.optionalKey(RelativePath),
  hidden: Schema.optionalKey(Schema.Boolean),
  limit: Schema.optionalKey(PositiveInt),
}) {}

export class GrepInput extends Schema.Class<GrepInput>("FileSystem.GrepInput")({
  pattern: Schema.String,
  path: Schema.optionalKey(RelativePath),
  include: Schema.optionalKey(Schema.String),
  literal: Schema.optionalKey(Schema.Boolean),
  caseSensitive: Schema.optionalKey(Schema.Boolean),
  limit: Schema.optionalKey(PositiveInt),
}) {}

export const Event = FileSystem.Event

export interface File {
  readonly mime: string
  readonly size: number
  readonly mtime: Option.Option<Date>
  readonly stream: (options?: {
    readonly offset?: number
    readonly bytesToRead?: number
  }) => Stream.Stream<Uint8Array, PlatformError.PlatformError>
}

export interface Interface {
  readonly read: (input: ReadInput) => Effect.Effect<File, NotFoundError>
  /** Fails with `NotFoundError` when the path is missing or is not a directory. */
  readonly list: (input?: ListInput) => Effect.Effect<Entry[], NotFoundError>
  readonly find: (input: FindInput) => Effect.Effect<Entry[]>
  /** Writes a file at an absolute path or one relative to the location; not confined to it. */
  readonly write: (input: WriteInput) => Effect.Effect<Write, WriteError>
  readonly document: (input: ReadInput) => Effect.Effect<FileSystem.Document, NotFoundError | DocumentUnsupported>
  readonly saveDocument: (
    input: FileSystem.SaveDocument,
  ) => Effect.Effect<FileSystem.Document, NotFoundError | DocumentUnsupported | DocumentConflict | Environment.Failed>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/FileSystem") {}

const baseLayer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const environment = yield* Environment.Service
    const fs = yield* FSUtil.Service
    const location = yield* Location.Service
    const search = yield* FileSystemSearch.Service
    const mutations = yield* FileMutation.Service
    // Directories outside the server host do not live on the host filesystem,
    // so a host realpath probe at boot would consult the wrong filesystem and
    // block construction when no matching local directory exists. Treat the
    // configured directory as canonical; host placements keep symlink
    // canonicalization. This skip is boot-only: resolve/read/list below still
    // access the host filesystem per operation (tracked in #44568).
    const root = environment.hostsServer
      ? yield* fs.realPath(location.directory).pipe(
          // Linux realpath succeeds on an unreadable directory, so probe readability explicitly.
          Effect.tap((real) => fs.access(real, { readable: true })),
          Effect.catch((cause): Effect.Effect<never, DirectoryNotFoundError | DirectoryAccessDeniedError> => {
            if (cause.reason._tag === "NotFound")
              return Effect.fail(new DirectoryNotFoundError({ directory: location.directory, cause }))
            if (FSUtil.isAccessDenied(cause))
              return Effect.fail(new DirectoryAccessDeniedError({ directory: location.directory, cause }))
            return Effect.die(cause)
          }),
        )
      : location.directory
    const resolve = Effect.fnUntraced(function* (input: RelativePath) {
      if (input.includes("\u0000")) return yield* Effect.fail(new NotFoundError({ path: input }))
      const absolute = path.resolve(location.directory, input)
      if (!FSUtil.contains(location.directory, absolute)) return yield* Effect.fail(new NotFoundError({ path: input }))
      const real = yield* fs.realPath(absolute).pipe(
        Effect.catchReason(
          "PlatformError",
          "NotFound",
          () => Effect.fail(new NotFoundError({ path: input })),
          (_, error) => Effect.die(error),
        ),
      )
      if (!FSUtil.contains(root, real)) return yield* Effect.fail(new NotFoundError({ path: input }))
      return { absolute, real, directory: location.directory }
    })
    const document = Effect.fn("FileSystem.document")(function* (input: ReadInput) {
      // A remote placement must not read a same-named file on the API server host (#44568).
      if (!environment.hostsServer) return yield* new DocumentUnsupported({ path: input.path })
      const target = yield* resolve(input.path)
      const info = yield* fs.stat(target.real).pipe(Effect.orDie)
      if (info.type !== "File") return yield* new NotFoundError({ path: input.path })
      if (Number(info.size) > 2 * 1024 * 1024) return yield* new DocumentUnsupported({ path: input.path })
      const bytes = yield* fs.readFile(target.real).pipe(Effect.orDie)
      if (bytes.length > 2 * 1024 * 1024 || !isUtf8(bytes) || bytes.includes(0))
        return yield* new DocumentUnsupported({ path: input.path })
      return {
        path: input.path,
        // ignoreBOM keeps the original marker; saving must preserve exact bytes.
        content: new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes),
        revision: createHash("sha256").update(bytes).digest("hex"),
      }
    })
    return Service.of({
      document,
      saveDocument: Effect.fn("FileSystem.saveDocument")(function* (input) {
        if (!environment.hostsServer) return yield* new DocumentUnsupported({ path: input.path })
        const target = yield* resolve(input.path)
        return yield* mutations.withLock([target.real])(
          Effect.gen(function* () {
            const current = yield* document(input)
            if (current.revision !== input.revision) return yield* new DocumentConflict({ path: input.path })
            const bytes = new TextEncoder().encode(input.content)
            if (bytes.length > 2 * 1024 * 1024 || bytes.includes(0))
              return yield* new DocumentUnsupported({ path: input.path })
            // Re-resolve under the lock so a renamed symlink cannot redirect a queued save.
            const checked = yield* resolve(input.path)
            if (checked.real !== target.real) return yield* new DocumentConflict({ path: input.path })
            // Stage on the same filesystem: a failed write must leave the original document intact.
            yield* Effect.scoped(
              Effect.gen(function* () {
                const info = yield* fs.stat(checked.real)
                const temporary = yield* fs.makeTempDirectoryScoped({
                  directory: path.dirname(checked.real),
                  prefix: ".rlzx-editor-",
                })
                const staged = path.join(temporary, "document")
                yield* fs.writeFile(staged, bytes, { mode: info.mode })
                yield* fs.chmod(staged, info.mode)
                if ((yield* document(input)).revision !== input.revision)
                  return yield* new DocumentConflict({ path: input.path })
                yield* fs.rename(staged, checked.real)
              }),
            ).pipe(Effect.catchTag("PlatformError", Effect.die))
            return {
              path: input.path,
              content: input.content,
              revision: createHash("sha256").update(bytes).digest("hex"),
            }
          }),
        )
      }),
      find: search.find,
      read: Effect.fn("FileSystem.read")(function* (input) {
        const target = yield* resolve(input.path)
        const info = yield* fs.stat(target.real).pipe(
          Effect.catchReason(
            "PlatformError",
            "NotFound",
            () => Effect.fail(new NotFoundError({ path: input.path })),
            (_, error) => Effect.die(error),
          ),
        )
        if (info.type !== "File") return yield* Effect.fail(new NotFoundError({ path: input.path }))
        return {
          mime: FSUtil.mimeType(target.real),
          size: Number(info.size),
          mtime: info.mtime,
          stream: (options) => fs.stream(target.real, options),
        }
      }),
      list: Effect.fn("FileSystem.list")(function* (input = {}) {
        // Navigation can leave the cwd without activating another Location.
        const directory = path.resolve(location.directory, input.path ?? ".")
        const missing = new NotFoundError({ path: RelativePath.make(input.path ?? ".") })
        const info = yield* fs.stat(directory).pipe(
          Effect.catchReason(
            "PlatformError",
            "NotFound",
            () => Effect.fail(missing),
            (_, error) => Effect.die(error),
          ),
        )
        if (info.type !== "Directory") return yield* missing
        return yield* fs.readDirectoryEntries(directory).pipe(
          Effect.orDie,
          Effect.map((items) =>
            items
              .flatMap((item) => {
                if (item.type !== "File" && item.type !== "Directory") return []
                const type = item.type === "Directory" ? "directory" : "file"
                const absolute = path.join(directory, item.name)
                const relative = path.relative(location.directory, absolute) || "."
                return [
                  Entry.make({
                    path: RelativePath.make(relative + (type === "directory" ? path.sep : "")),
                    type,
                  }),
                ]
              })
              .sort((a, b) => (a.type === b.type ? a.path.localeCompare(b.path) : a.type === "directory" ? -1 : 1)),
          ),
        )
      }),
      // Unlike read, write reaches outside the location so clients can stage files in the
      // server tmp directory, which the model is already told to prefer and permitted to access.
      write: Effect.fn("FileSystem.write")(function* (input) {
        const target = path.resolve(location.directory, input.path)
        // Locking resolves the path first, so a name over the limit can fail there as a defect, not as a PlatformError.
        const refuse = (error: unknown) => {
          const kind = writeFailureKind(error)

          return kind ? Effect.fail(new WriteError({ path: AbsolutePath.make(target), kind })) : Effect.die(error)
        }
        yield* mutations
          .withLock([target])(fs.writeWithDirs(target, input.data))
          .pipe(Effect.catch(refuse), Effect.catchDefect(refuse))
        return Write.make({ path: AbsolutePath.make(target) })
      }),
    })
  }),
)

export const node = makeLocationNode({
  service: Service,
  layer: baseLayer,
  deps: [Environment.node, FSUtil.node, Location.node, FileSystemSearch.node, FileMutation.node],
})

// Node reports a name over the filesystem's limit as an unclassified error, so the errno code decides.
function writeFailureKind(error: unknown): WriteError["kind"] | undefined {
  if (isPlatformError(error) && FSUtil.isAccessDenied(error)) return "access-denied"
  const cause = isPlatformError(error) ? error.reason.cause : error
  const code = Predicate.hasProperty(cause, "code") ? cause.code : undefined

  if (code === "EACCES") return "access-denied"
  if (code === "ENAMETOOLONG") return "name-too-long"
  if (code === "ENOSPC" || code === "EDQUOT") return "no-space"
}

function isPlatformError(error: unknown): error is PlatformError.PlatformError {
  return Predicate.isTagged(error, "PlatformError")
}
