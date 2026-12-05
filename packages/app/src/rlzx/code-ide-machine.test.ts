import { describe, expect, test } from "bun:test"
import {
  CODE_IDE_OPEN_TIMEOUT_MS,
  INITIAL_CODE_IDE_STATE,
  codeIdeBusy,
  transitionCodeIde,
  type CodeIdeEvent,
  type CodeIdeState,
} from "./code-ide-machine"

const run = (events: CodeIdeEvent[], from: CodeIdeState = INITIAL_CODE_IDE_STATE) =>
  events.reduce(
    (acc, event) => {
      const next = transitionCodeIde(acc.state, event)

      return { state: next.state, effects: [...acc.effects, ...next.effects] }
    },
    { state: from, effects: [] as readonly unknown[] },
  )

describe("Code IDE flow", () => {
  test("picks a folder, creates the session, focuses it, then opens the panels", () => {
    const { state, effects } = run([
      { type: "requested" },
      { type: "directory.picked", attempt: 1, directory: "/work/app" },
      { type: "session.created", attempt: 1, sessionID: "ses_1" },
      { type: "session.ready", attempt: 1 },
    ])

    expect(state).toEqual({ status: "idle", attempt: 1 })
    expect(effects).toEqual([
      { type: "directory.pick", attempt: 1 },
      { type: "session.create", attempt: 1, directory: "/work/app" },
      { type: "session.focus", sessionID: "ses_1" },
      { type: "timer.start", attempt: 1, timeoutMs: CODE_IDE_OPEN_TIMEOUT_MS },
      { type: "timer.clear" },
      { type: "panels.open" },
    ])
  })

  test("a second click while busy does nothing", () => {
    for (const events of [
      [{ type: "requested" }],
      [
        { type: "requested" },
        { type: "directory.picked", attempt: 1, directory: "/a" },
      ],
      [
        { type: "requested" },
        { type: "directory.picked", attempt: 1, directory: "/a" },
        { type: "session.created", attempt: 1, sessionID: "s" },
      ],
    ] satisfies CodeIdeEvent[][]) {
      const busy = run(events)
      const again = transitionCodeIde(busy.state, { type: "requested" })

      expect(codeIdeBusy(busy.state)).toBe(true)
      expect(again.state).toBe(busy.state)
      expect(again.effects).toEqual([])
    }
  })

  test("cancelling the picker returns to idle and a new request starts a new attempt", () => {
    const cancelled = run([{ type: "requested" }, { type: "picker.cancelled", attempt: 1 }])

    expect(cancelled.state).toEqual({ status: "idle", attempt: 1 })
    expect(transitionCodeIde(cancelled.state, { type: "requested" }).state).toEqual({ status: "picking", attempt: 2 })
  })

  test("a failed create is reported and does not block the next try", () => {
    const failed = run([
      { type: "requested" },
      { type: "directory.picked", attempt: 1, directory: "/a" },
      { type: "create.failed", attempt: 1 },
    ])

    expect(failed.state).toEqual({ status: "failed", attempt: 1, reason: "create" })
    expect(failed.effects.at(-1)).toEqual({ type: "failure.notify", reason: "create" })
    expect(codeIdeBusy(failed.state)).toBe(false)
    expect(transitionCodeIde(failed.state, { type: "requested" }).state.status).toBe("picking")
  })

  test("the panels timing out is reported once the session is open", () => {
    const timedOut = run([
      { type: "requested" },
      { type: "directory.picked", attempt: 1, directory: "/a" },
      { type: "session.created", attempt: 1, sessionID: "s" },
      { type: "open.timeout", attempt: 1 },
    ])

    expect(timedOut.state).toEqual({ status: "failed", attempt: 1, reason: "open" })
    expect(timedOut.effects.at(-1)).toEqual({ type: "failure.notify", reason: "open" })
  })

  test("results from an older attempt and out-of-order events are ignored", () => {
    const second = run([
      { type: "requested" },
      { type: "picker.cancelled", attempt: 1 },
      { type: "requested" },
    ])

    for (const event of [
      { type: "directory.picked", attempt: 1, directory: "/old" },
      { type: "session.created", attempt: 1, sessionID: "old" },
      { type: "session.ready", attempt: 2 },
      { type: "open.timeout", attempt: 2 },
      { type: "create.failed", attempt: 2 },
    ] satisfies CodeIdeEvent[]) {
      const next = transitionCodeIde(second.state, event)

      expect(next.state).toBe(second.state)
      expect(next.effects).toEqual([])
    }
  })
})
