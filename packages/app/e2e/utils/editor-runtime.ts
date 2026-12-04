// Real document transport for workspace-editor.spec.ts; other app data uses the normal UI fixture.
import { ServerProcess } from "../../../server/src/process"
import { HttpServer } from "effect/http"
import { Effect } from "effect"
import { join } from "node:path"

const root = process.argv[2]
await Effect.runPromise(
  Effect.scoped(
    Effect.gen(function* () {
      const server = yield* ServerProcess.start<never, never>({
        hostname: "127.0.0.1",
        port: 0,
        password: "editor-test-only",
        app: { version: "2.4.1" },
        database: { path: ":memory:" },
        config: { directory: join(root, "config"), project: false, claude: false },
        models: { fetch: false },
        fs: { filewatcher: false },
      })
      yield* Effect.promise(() =>
        Bun.write(join(root, "ready.json"), JSON.stringify({ base: HttpServer.formatAddress(server.address) })),
      )
      yield* Effect.never
    }),
  ),
)
