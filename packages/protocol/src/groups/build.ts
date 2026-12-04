import { Build } from "@opencode/schema/build"
import { Shell } from "@opencode/schema/shell"
import { Location } from "@opencode/schema/location"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api"
import { ForbiddenError, InvalidRequestError } from "../errors.js"
import { LocationQuery, locationQueryOpenApi } from "./location.js"

const description =
  "Experimental: may change without compatibility guarantees. Runs through the native shell service in this location."
const errors = [InvalidRequestError, ForbiddenError] as const

export const BuildGroup = HttpApiGroup.make("server.build")
  .add(
    HttpApiEndpoint.get("build.profiles", "/api/experimental/build/profiles", {
      query: LocationQuery,
      success: Location.response(Schema.Array(Build.Profile)),
      error: errors,
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.build.profiles",
          summary: "Discover build scripts",
          description,
        }),
      ),
  )
  .add(
    HttpApiEndpoint.get("build.list", "/api/experimental/build", {
      query: LocationQuery,
      success: Location.response(Schema.Array(Build.Run)),
      error: errors,
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({ identifier: "experimental.build.list", summary: "List build runs", description }),
      ),
  )
  .add(
    HttpApiEndpoint.post("build.start", "/api/experimental/build", {
      query: LocationQuery,
      payload: Build.Start,
      success: Location.response(Build.Run),
      error: errors,
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({ identifier: "experimental.build.start", summary: "Start a reviewed build", description }),
      ),
  )
  .add(
    HttpApiEndpoint.post("build.cancel", "/api/experimental/build/:id/cancel", {
      params: { id: Shell.ID },
      query: LocationQuery,
      success: Location.response(Schema.Array(Build.Run)),
      error: errors,
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({ identifier: "experimental.build.cancel", summary: "Cancel a build", description }),
      ),
  )
  .add(
    HttpApiEndpoint.get("build.output", "/api/experimental/build/:id/output", {
      params: { id: Shell.ID },
      query: Schema.Struct({ ...LocationQuery.fields, cursor: Shell.OutputInput.fields.cursor }),
      success: Location.response(Shell.Output),
      error: errors,
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({ identifier: "experimental.build.output", summary: "Read build logs", description }),
      ),
  )
  .add(
    HttpApiEndpoint.get("build.artifact", "/api/experimental/build/:id/artifact/:artifactID", {
      params: { id: Shell.ID, artifactID: Schema.String },
      query: LocationQuery,
      success: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array()),
      error: errors,
    })
      .annotateMerge(locationQueryOpenApi)
      .annotateMerge(
        OpenApi.annotations({
          identifier: "experimental.build.artifact",
          summary: "Download build artifact",
          description,
        }),
      ),
  )
