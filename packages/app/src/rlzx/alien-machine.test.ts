import { describe, expect, test } from "bun:test"
import {
  ALIEN_PHASE_MS,
  INITIAL_ALIEN_STATE,
  alienGreeting,
  alienMood,
  isNight,
  transitionAlien,
  type AlienEvent,
  type AlienState,
} from "./alien-machine"

function run(events: AlienEvent[], from: AlienState = INITIAL_ALIEN_STATE) {
  return events.reduce((state, event) => transitionAlien(state, event).state, from)
}

describe("alien phases", () => {
  test("lands, greets, then idles as each timer elapses", () => {
    const arrived = transitionAlien(INITIAL_ALIEN_STATE, { type: "timer.elapsed", attempt: 1 })

    expect(arrived.state.phase).toBe("greeting")
    expect(arrived.effects).toEqual([{ type: "timer.start", attempt: 2, ms: ALIEN_PHASE_MS.greeting }])

    const idle = transitionAlien(arrived.state, { type: "timer.elapsed", attempt: 2 })

    expect(idle.state.phase).toBe("idle")
    expect(idle.effects).toEqual([{ type: "timer.stop" }])
  })

  test("ignores a timer from an earlier attempt", () => {
    const poked = run([{ type: "timer.elapsed", attempt: 1 }, { type: "poked" }])

    expect(poked.phase).toBe("dancing")
    // The greeting's timer (attempt 2) fires after the poke started attempt 3.
    expect(run([{ type: "timer.elapsed", attempt: 2 }], poked)).toBe(poked)
  })

  test("a poke is ignored while landing and while already dancing", () => {
    expect(transitionAlien(INITIAL_ALIEN_STATE, { type: "poked" }).state).toBe(INITIAL_ALIEN_STATE)

    const dancing = run([{ type: "timer.elapsed", attempt: 1 }, { type: "poked" }])

    expect(transitionAlien(dancing, { type: "poked" }).state).toBe(dancing)
  })

  test("a dance ends back at idle and can be repeated", () => {
    const idle = run([
      { type: "timer.elapsed", attempt: 1 },
      { type: "poked" },
      { type: "timer.elapsed", attempt: 3 },
    ])

    expect(idle.phase).toBe("idle")
    expect(transitionAlien(idle, { type: "poked" }).state.phase).toBe("dancing")
  })

  test("disposing stops the timer", () => {
    expect(transitionAlien(INITIAL_ALIEN_STATE, { type: "disposed" }).effects).toEqual([{ type: "timer.stop" }])
  })
})

describe("alien mood", () => {
  const idle: AlienState = { phase: "idle", attempt: 9 }

  test("typing wins over every phase", () => {
    expect(alienMood(INITIAL_ALIEN_STATE, { typing: true, hour: 3 })).toBe("listen")
    expect(alienMood({ phase: "dancing", attempt: 4 }, { typing: true, hour: 12 })).toBe("listen")
  })

  test("sleepy only once it has settled, and only at night", () => {
    expect(alienMood(idle, { typing: false, hour: 23 })).toBe("sleepy")
    expect(alienMood(idle, { typing: false, hour: 2 })).toBe("sleepy")
    expect(alienMood(idle, { typing: false, hour: 12 })).toBe("idle")
    expect(alienMood(INITIAL_ALIEN_STATE, { typing: false, hour: 23 })).toBe("arrive")
    expect(alienMood({ phase: "dancing", attempt: 4 }, { typing: false, hour: 23 })).toBe("dance")
  })

  test("night is 22:00 to 04:59 and the greeting follows the day", () => {
    expect([21, 22, 4, 5].map(isNight)).toEqual([false, true, true, false])
    expect([5, 11, 12, 16, 17, 23].map(alienGreeting)).toEqual([
      "morning",
      "morning",
      "afternoon",
      "afternoon",
      "evening",
      "evening",
    ])
  })
})
