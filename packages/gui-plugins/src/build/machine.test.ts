import { expect, test } from "bun:test"
import { initial, transition, type Event } from "./machine"

const profile = {
  id: "build",
  command: "bun run build",
  script: "vite build",
  before: "",
  after: "",
  revision: "first",
  manager: "bun",
}

const result = (attempt: number): Event => ({
  type: "done",
  attempt,
  profiles: [profile],
  runs: [],
  log: "",
  cursor: 0,
  logSize: 0,
  runID: "",
})

test("build requests are claimed synchronously and old results cannot overwrite a retry", () => {
  const loading = transition(initial(), { type: "request", operation: "refresh" })
  expect(transition(loading, { type: "request", operation: "start" })).toBe(loading)
  const failed = transition(loading, { type: "failed", attempt: loading.attempt, message: "offline" })
  const retry = transition(failed, { type: "request", operation: "refresh" })
  expect(transition(retry, result(loading.attempt))).toBe(retry)
  expect(transition(retry, result(retry.attempt)).status).toBe("ready")
})

test("build script approval is revoked when the profile revision changes", () => {
  const loading = transition(initial(), { type: "request", operation: "refresh" })
  const ready = transition(loading, result(loading.attempt))
  const approved = transition(ready, { type: "trust", value: true })
  const refreshing = transition(approved, { type: "request", operation: "refresh" })

  const changed = transition(refreshing, {
    type: "done",
    attempt: refreshing.attempt,
    profiles: [{ ...profile, revision: "changed" }],
    runs: [],
    log: "",
    cursor: 0,
    logSize: 0,
    runID: "",
  })

  expect(changed.data.trusted).toBe(false)
})
