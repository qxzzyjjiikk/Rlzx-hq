import { expect, test } from "bun:test"
import { localServer, pairingUrl, serverUrls, transitionServer, type ServerState } from "./server-machine"

const ready = (): ServerState =>
  transitionServer(
    { type: "loading", attempt: 1 },
    {
      type: "loaded",
      attempt: 1,
      current: "http://localhost:4096",
      urls: ["http://192.168.1.8:4096", "https://team.example.test"],
    },
  )

test("server URLs come from actual endpoints, deduplicate and exclude credentials and wildcard binds", () => {
  expect(
    serverUrls("http://localhost:4096/", [
      "http://localhost:4096",
      "http://0.0.0.0:4096",
      "http://[::]:4096",
      "http://192.168.1.8:4096",
      "https://user:secret@example.test",
      "https://example.test/?token=secret",
      "javascript:alert(1)",
    ]),
  ).toEqual(["http://localhost:4096", "http://192.168.1.8:4096"])
})

test.each(["http://localhost:1", "http://sub.localhost:2", "http://127.0.0.2:3", "http://[::1]:4"])(
  "labels loopback %s as this computer only",
  (url) => expect(localServer(url)).toBe(true),
)

test.each(["http://192.168.1.8:4096", "https://team.example.test", "http://100.64.0.1:4096"])(
  "retains network address %s",
  (url) => expect(localServer(url)).toBe(false),
)

test("loading failures, refresh and disposal settle or reject obsolete work", () => {
  let state: ServerState = { type: "loading", attempt: 1 }
  state = transitionServer(state, { type: "failed", attempt: 1 })
  expect(state.type).toBe("error")
  state = transitionServer(state, { type: "load" })
  expect(transitionServer(state, { type: "loaded", attempt: 1, current: "https://old.test", urls: [] })).toBe(state)
  state = transitionServer(state, { type: "dispose" })
  expect(transitionServer(state, { type: "loaded", attempt: 2, current: "https://new.test", urls: [] }).type).toBe(
    "disposed",
  )
})

test("pairing uses the selected real address and expires without exposing a saved password", () => {
  let state = ready()
  expect(pairingUrl(state)).toBeUndefined()
  state = transitionServer(state, { type: "pair" })
  state = transitionServer(state, { type: "paired", attempt: 2, code: "one_time-123", expiresAt: 10_000 })
  state = transitionServer(state, { type: "select", url: "http://192.168.1.8:4096" })
  expect(pairingUrl(state)).toBe("http://192.168.1.8:4096/auth/connect/one_time-123")
  expect(transitionServer(state, { type: "select", url: "https://not-advertised.test" })).toBe(state)
  state = transitionServer(state, { type: "expired", now: 10_000 })
  expect(pairingUrl(state)).toBeUndefined()
})

test("pending pairing is not duplicated, and stale or invalid completions cannot create links", () => {
  let state = transitionServer(ready(), { type: "pair" })
  expect(transitionServer(state, { type: "pair" })).toBe(state)
  expect(transitionServer(state, { type: "paired", attempt: 1, code: "old", expiresAt: 10_000 })).toBe(state)
  state = transitionServer(state, { type: "paired", attempt: 2, code: "../../bad", expiresAt: 10_000 })
  expect(state.type === "ready" && state.pairing.type).toBe("error")
  state = transitionServer(state, { type: "pair" })
  state = transitionServer(state, { type: "pair.failed", attempt: 3 })
  expect(state.type === "ready" && state.pairing.type).toBe("error")
  expect(pairingUrl(state)).toBeUndefined()
})
