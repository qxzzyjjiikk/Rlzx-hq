import { Build } from "@opencode/core/build"
import { Session } from "@opencode/core/session"
import { Global } from "@opencode/util/global"
import { ForbiddenError, InvalidRequestError } from "@opencode/protocol/errors"
import { Effect } from "effect"
import { HttpServerResponse } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "../api"
import { response } from "../location"
import { ByteRange } from "../range"

const errors = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  effect.pipe(
    Effect.catchIf(
      (error): error is Extract<E, Build.Failed> => error instanceof Build.Failed,
      (error) => Effect.fail(new InvalidRequestError({ message: error.message })),
    ),
  )

export const BuildHandler = HttpApiBuilder.group(Api, "server.build", (handlers) =>
  Effect.gen(function* () {
    const global = yield* Global.Service
    const sessions = yield* Session.Service
    const provide = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      effect.pipe(Effect.provideService(Global.Service, global), Effect.provideService(Session.Service, sessions))
    return handlers
      .handle("build.profiles", () => response(provide(errors(Build.profiles()))))
      .handle("build.list", () => response(provide(errors(Build.list()))))
      .handle("build.start", (ctx) =>
        response(
          provide(errors(Build.start(ctx.payload))).pipe(
            Effect.catchTag("Permission.BlockedError", (error) =>
              Effect.fail(new ForbiddenError({ message: error.message })),
            ),
            Effect.catchTag("Permission.CorrectedError", (error) =>
              Effect.fail(new ForbiddenError({ message: error.message })),
            ),
            Effect.catchTag("Session.NotFoundError", () =>
              Effect.fail(new InvalidRequestError({ message: "Session not found" })),
            ),
          ),
        ),
      )
      .handle("build.cancel", (ctx) => response(provide(errors(Build.cancel(ctx.params.id)))))
      .handle("build.output", (ctx) => response(provide(errors(Build.output(ctx.params.id, ctx.query.cursor)))))
      .handleRaw("build.artifact", (ctx) =>
        provide(
          errors(
            Effect.gen(function* () {
              const result = yield* Build.artifact(ctx.params.id, ctx.params.artifactID)
              const headers = {
                "content-type": "application/octet-stream",
                "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(result.file.name.split(/[\\/]/).at(-1) ?? "artifact")}`,
                "cache-control": "private, no-store",
                "x-content-sha256": result.file.sha256,
                "accept-ranges": "bytes",
              }
              const range = ByteRange.parse(ctx.request.headers.range, result.bytes.byteLength)
              if (range === "unsatisfiable")
                return HttpServerResponse.empty({
                  status: 416,
                  headers: { ...headers, "content-range": `bytes */${result.bytes.byteLength}` },
                })
              if (range)
                return HttpServerResponse.uint8Array(result.bytes.subarray(range.start, range.end + 1), {
                  status: 206,
                  headers: {
                    ...headers,
                    "content-range": `bytes ${range.start}-${range.end}/${result.bytes.byteLength}`,
                  },
                })
              return HttpServerResponse.uint8Array(result.bytes, { headers })
            }),
          ),
        ),
      )
  }),
)
