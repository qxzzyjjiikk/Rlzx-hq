import fs from "node:fs/promises"
import path from "node:path"
import { expect } from "bun:test"
import { OpenCode } from "@opencode/client"
import { Effect, Schedule } from "effect"
import { tmpdirScoped } from "../../core/test/fixture/tmpdir"
import { it } from "../../core/test/lib/effect"
import { startServer } from "./fixture/server"

it.live(
  "build API executes reviewed scripts, retains evidence and downloads fresh artifacts",
  () =>
    Effect.gen(function* () {
      const tmp = yield* tmpdirScoped("rlzx-build-api-")
      const project = path.join(tmp.path, "project")
      const config = path.join(tmp.path, "config")
      yield* Effect.promise(async () => {
        await fs.mkdir(project)
        await fs.mkdir(config)
        await fs.writeFile(
          path.join(config, "opencode.json"),
          JSON.stringify({
            experimental: { build_center: true },
            permissions: [{ action: "shell", resource: "*", effect: "allow" }],
          }),
        )
        await fs.writeFile(
          path.join(project, "package.json"),
          JSON.stringify({
            packageManager: "bun@1.4.4",
            scripts: {
              build: "bun run make.ts",
              "build:fail": "bun -e 'process.exit(7)'",
              "build:wait": "bun -e 'await Bun.sleep(60000)'",
            },
          }),
        )
        await fs.writeFile(
          path.join(project, "make.ts"),
          "await Bun.write('dist/result.txt', 'real artifact'); console.log('BUILD COMPLETED')",
        )
        await fs.mkdir(path.join(project, "dist"))
        await fs.writeFile(path.join(project, "dist", "old.txt"), "old artifact")
      })
      const server = yield* startServer(config)
      const api = OpenCode.make({ baseUrl: server.base, headers: server.headers })
      const location = { directory: project }
      const session = yield* Effect.promise(() => api.session.create({ location }))
      const profiles = yield* Effect.promise(() => api.experimental.build.profiles({ location }))
      const profile = profiles.data.find((item) => item.id === "build")
      if (!profile) throw new Error("Build profile missing")
      const input = {
        location,
        sessionID: session.id,
        profileID: profile.id,
        revision: profile.revision,
        trusted: true,
        timeout: 15_000,
      }
      yield* Effect.promise(async () => {
        await expect(api.experimental.build.start({ ...input, trusted: false })).rejects.toMatchObject({
          _tag: "InvalidRequestError",
        })
        await expect(api.experimental.build.start({ ...input, revision: "stale" })).rejects.toMatchObject({
          _tag: "InvalidRequestError",
        })
      })
      const started = yield* Effect.promise(() => api.experimental.build.start(input))
      const settled = yield* Effect.promise(() => api.experimental.build.list({ location })).pipe(
        Effect.repeat({
          while: (value) => value.data.some((item) => item.id === started.data.id && item.status === "running"),
          schedule: Schedule.spaced("20 millis"),
        }),
      )
      const run = settled.data.find((item) => item.id === started.data.id)
      expect(run?.status).toBe("passed")
      expect(run?.exit).toBe(0)
      expect(run?.artifacts.map((item) => item.name)).toEqual([path.join("dist", "result.txt")])
      const artifact = run?.artifacts[0]
      if (!artifact) throw new Error("Artifact missing")
      const bytes = yield* Effect.promise(() =>
        api.experimental.build.artifact({ location, id: started.data.id, artifactID: artifact.id }),
      )
      expect(new TextDecoder().decode(bytes)).toBe("real artifact")
      const ranged = yield* Effect.promise(async () => {
        const url = new URL(`/api/experimental/build/${started.data.id}/artifact/${artifact.id}`, server.base)
        url.searchParams.set("location[directory]", project)
        const response = await fetch(url, { headers: { ...server.headers, range: "bytes=0-3" } })
        return { status: response.status, body: await response.text(), range: response.headers.get("content-range") }
      })
      expect(ranged).toEqual({ status: 206, body: "real", range: "bytes 0-3/13" })
      const log = yield* Effect.promise(() => api.experimental.build.output({ location, id: started.data.id }))
      expect(log.data.output).toContain("BUILD COMPLETED")
      yield* Effect.promise(() => fs.symlink(project, path.join(project, "linked-source"), "junction"))
      const incomplete = yield* Effect.promise(() => api.experimental.build.list({ location }))
      expect(incomplete.data.find((item) => item.id === started.data.id)?.status).toBe("stale")
      yield* Effect.promise(() => fs.unlink(path.join(project, "linked-source")))
      const rebuilt = yield* Effect.promise(() => api.experimental.build.start(input))
      const rebuiltResult = yield* Effect.promise(() => api.experimental.build.list({ location })).pipe(
        Effect.repeat({
          while: (value) => value.data.some((item) => item.id === rebuilt.data.id && item.status === "running"),
          schedule: Schedule.spaced("20 millis"),
        }),
      )
      expect(rebuiltResult.data.find((item) => item.id === rebuilt.data.id)?.status).toBe("passed")
      const failedProfile = profiles.data.find((item) => item.id === "build:fail")
      if (!failedProfile) throw new Error("Failure profile missing")
      const failed = yield* Effect.promise(() =>
        api.experimental.build.start({ ...input, profileID: failedProfile.id }),
      )
      const failure = yield* Effect.promise(() => api.experimental.build.list({ location })).pipe(
        Effect.repeat({
          while: (value) => value.data.some((item) => item.id === failed.data.id && item.status === "running"),
          schedule: Schedule.spaced("20 millis"),
        }),
      )
      expect(failure.data.find((item) => item.id === failed.data.id)).toMatchObject({
        status: "failed",
        exit: 7,
        artifacts: [],
      })
      const waiting = yield* Effect.promise(() => api.experimental.build.start({ ...input, profileID: "build:wait" }))
      yield* Effect.promise(async () => {
        await expect(api.experimental.build.start(input)).rejects.toMatchObject({ _tag: "InvalidRequestError" })
      })
      const cancelled = yield* Effect.promise(() => api.experimental.build.cancel({ location, id: waiting.data.id }))
      expect(cancelled.data.find((item) => item.id === waiting.data.id)?.status).toBe("cancelled")
      const timed = yield* Effect.promise(() =>
        api.experimental.build.start({ ...input, profileID: "build:wait", timeout: 1000 }),
      )
      const timeout = yield* Effect.promise(() => api.experimental.build.list({ location })).pipe(
        Effect.repeat({
          while: (value) => value.data.some((item) => item.id === timed.data.id && item.status === "running"),
          schedule: Schedule.spaced("20 millis"),
        }),
      )
      expect(timeout.data.find((item) => item.id === timed.data.id)?.status).toBe("timeout")
      yield* Effect.promise(() => fs.writeFile(path.join(project, "make.ts"), "// source changed"))
      const stale = yield* Effect.promise(() => api.experimental.build.list({ location }))
      expect(stale.data.find((item) => item.id === rebuilt.data.id)?.status).toBe("stale")
      const denied = path.join(tmp.path, "denied")
      yield* Effect.promise(async () => {
        await fs.mkdir(denied)
        await fs.writeFile(
          path.join(denied, "package.json"),
          JSON.stringify({ scripts: { build: "echo must-not-run" } }),
        )
        await fs.writeFile(
          path.join(denied, "opencode.json"),
          JSON.stringify({ permissions: [{ action: "shell", resource: "*", effect: "deny" }] }),
        )
      })
      const deniedLocation = { directory: denied }
      const deniedSession = yield* Effect.promise(() =>
        api.session.create({
          location: deniedLocation,
          permissions: [{ action: "shell", resource: "*", effect: "deny" }],
        }),
      )
      const deniedProfiles = yield* Effect.promise(() => api.experimental.build.profiles({ location: deniedLocation }))
      const deniedProfile = deniedProfiles.data[0]
      if (!deniedProfile) throw new Error("Denied profile missing")
      yield* Effect.promise(async () => {
        await expect(
          api.experimental.build.start({
            ...input,
            location: deniedLocation,
            sessionID: deniedSession.id,
            profileID: deniedProfile.id,
            revision: deniedProfile.revision,
          }),
        ).rejects.toMatchObject({ _tag: "ForbiddenError" })
        await expect(api.experimental.build.start({ ...input, sessionID: deniedSession.id })).rejects.toMatchObject({
          _tag: "InvalidRequestError",
        })
        await expect(
          api.experimental.build.output({ location: deniedLocation, id: started.data.id }),
        ).rejects.toMatchObject({ _tag: "InvalidRequestError" })
      })
      const unauthorized = yield* Effect.promise(() => fetch(new URL("/api/experimental/build", server.base)))
      expect(unauthorized.status).toBe(401)
    }),
  30_000,
)

it.live(
  "build history and artifacts survive server restart without replaying interrupted commands",
  () =>
    Effect.gen(function* () {
      const tmp = yield* tmpdirScoped("rlzx-build-restart-")
      const project = path.join(tmp.path, "project")
      const config = path.join(tmp.path, "config")
      yield* Effect.promise(async () => {
        await fs.mkdir(project)
        await fs.mkdir(config)
        await fs.writeFile(
          path.join(config, "opencode.json"),
          JSON.stringify({
            experimental: { build_center: true },
            permissions: [{ action: "shell", resource: "*", effect: "allow" }],
          }),
        )
        await fs.writeFile(
          path.join(project, "package.json"),
          JSON.stringify({
            packageManager: "bun@1.4.4",
            scripts: { build: "bun run make.ts", "build:wait": "bun run wait.ts" },
          }),
        )
        await fs.writeFile(path.join(project, "make.ts"), "await Bun.write('dist/result.txt', 'retained artifact')")
        await fs.writeFile(
          path.join(project, "wait.ts"),
          "const previous = await Bun.file('out/attempts.txt').text().catch(() => ''); await Bun.write('out/attempts.txt', previous + '1'); console.log('WAIT_STARTED'); await Bun.sleep(10000)",
        )
      })
      const location = { directory: project }
      const before = yield* Effect.scoped(
        Effect.gen(function* () {
          const server = yield* startServer(config)
          const api = OpenCode.make({ baseUrl: server.base, headers: server.headers })
          const session = yield* Effect.promise(() => api.session.create({ location }))
          const profiles = yield* Effect.promise(() => api.experimental.build.profiles({ location }))
          const profile = profiles.data.find((item) => item.id === "build")
          if (!profile) throw new Error("Build profile missing")
          const input = {
            location,
            sessionID: session.id,
            profileID: profile.id,
            revision: profile.revision,
            trusted: true,
            timeout: 15_000,
          }
          const completed = yield* Effect.promise(() => api.experimental.build.start(input))
          const history = yield* Effect.promise(() => api.experimental.build.list({ location })).pipe(
            Effect.repeat({
              while: (value) => value.data.some((item) => item.id === completed.data.id && item.status === "running"),
              schedule: Schedule.spaced("20 millis"),
            }),
          )
          const passed = history.data.find((item) => item.id === completed.data.id)
          expect(passed?.status).toBe("passed")
          const artifact = passed?.artifacts[0]
          if (!artifact) throw new Error("Artifact missing")
          const waiting = yield* Effect.promise(() =>
            api.experimental.build.start({ ...input, profileID: "build:wait" }),
          )
          yield* Effect.promise(() => api.experimental.build.output({ location, id: waiting.data.id })).pipe(
            Effect.repeat({
              while: (value) => !value.data.output.includes("WAIT_STARTED"),
              schedule: Schedule.spaced("20 millis"),
            }),
          )
          return { completed: completed.data.id, interrupted: waiting.data.id, artifact: artifact.id }
        }),
      )
      const restarted = yield* startServer(config)
      const api = OpenCode.make({ baseUrl: restarted.base, headers: restarted.headers })
      const history = yield* Effect.promise(() => api.experimental.build.list({ location }))
      expect(history.data.find((item) => item.id === before.completed)?.status).toBe("passed")
      expect(history.data.find((item) => item.id === before.interrupted)?.status).toBe("interrupted")
      const bytes = yield* Effect.promise(() =>
        api.experimental.build.artifact({ location, id: before.completed, artifactID: before.artifact }),
      )
      expect(new TextDecoder().decode(bytes)).toBe("retained artifact")
      const attempts = yield* Effect.promise(() => fs.readFile(path.join(project, "out/attempts.txt"), "utf8"))
      expect(attempts).toBe("1")
      const repeated = yield* Effect.promise(() => api.experimental.build.list({ location }))
      expect(repeated.data.map((item) => item.status)).toEqual(["interrupted", "passed"])
    }),
  30_000,
)
