/**
 * The alien on the new-session screen in the RLZX theme. It lands from its UFO, greets, then idles; poking it makes it
 * dance for a moment. Typing and the hour change how it looks without being phases of their own (see `alienMood`).
 */
export type AlienPhase = "arriving" | "greeting" | "idle" | "dancing"

export type AlienState = { phase: AlienPhase; attempt: number }

export type AlienEvent = { type: "timer.elapsed"; attempt: number } | { type: "poked" } | { type: "disposed" }

export type AlienEffect = { type: "timer.start"; attempt: number; ms: number } | { type: "timer.stop" }

export const ALIEN_PHASE_MS = { arriving: 1800, greeting: 2600, dancing: 3200 } as const

export const INITIAL_ALIEN_STATE: AlienState = { phase: "arriving", attempt: 1 }

export function transitionAlien(state: AlienState, event: AlienEvent): { state: AlienState; effects: AlienEffect[] } {
  if (event.type === "disposed") return { state, effects: [{ type: "timer.stop" }] }

  if (event.type === "poked") {
    if (state.phase !== "idle" && state.phase !== "greeting") return { state, effects: [] }

    return enter(state, "dancing")
  }

  if (event.attempt !== state.attempt) return { state, effects: [] }
  if (state.phase === "arriving") return enter(state, "greeting")
  if (state.phase === "greeting" || state.phase === "dancing") return enter(state, "idle")

  return { state, effects: [] }
}

function enter(state: AlienState, phase: AlienPhase) {
  const next = { phase, attempt: state.attempt + 1 }

  return {
    state: next,
    effects: [
      phase === "idle"
        ? ({ type: "timer.stop" } as const)
        : ({ type: "timer.start", attempt: next.attempt, ms: ALIEN_PHASE_MS[phase] } as const),
    ],
  }
}

export type AlienMood = "arrive" | "greet" | "idle" | "dance" | "listen" | "sleepy"

/** Late at night the alien gets sleepy, from 22:00 until 04:59. */
export function isNight(hour: number) {
  return hour >= 22 || hour < 5
}

export function alienMood(state: AlienState, input: { typing: boolean; hour: number }): AlienMood {
  if (input.typing) return "listen"
  if (state.phase === "arriving") return "arrive"
  if (state.phase === "dancing") return "dance"
  if (isNight(input.hour)) return "sleepy"
  if (state.phase === "greeting") return "greet"

  return "idle"
}

export type AlienGreeting = "morning" | "afternoon" | "evening"

export function alienGreeting(hour: number): AlienGreeting {
  if (hour < 12) return "morning"
  if (hour < 17) return "afternoon"

  return "evening"
}
