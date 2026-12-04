import type { OpenCodeClient } from "@opencode/client"

type Run = Awaited<ReturnType<OpenCodeClient["experimental"]["build"]["list"]>>["data"][number]

export type Data = {
  profiles: readonly Run["profile"][]
  runs: readonly Run[]
  profileID: string
  runID: string
  trusted: boolean
  log: string
  cursor: number
  logSize: number
}

export type State = { attempt: number; data: Data } & (
  | { status: "ready" }
  | { status: "busy"; operation: "refresh" | "start" | "cancel" }
  | { status: "error"; message: string }
)

export type Event =
  | { type: "request"; operation: "refresh" | "start" | "cancel" }
  | {
      type: "done"
      attempt: number
      profiles: readonly Run["profile"][]
      runs: readonly Run[]
      log: string
      cursor: number
      logSize: number
      runID: string
    }
  | { type: "failed"; attempt: number; message: string }
  | { type: "profile"; id: string }
  | { type: "run"; id: string }
  | { type: "trust"; value: boolean }

export const initial = (): State => ({
  status: "ready",
  attempt: 0,
  data: { profiles: [], runs: [], profileID: "", runID: "", trusted: false, log: "", cursor: 0, logSize: 0 },
})

export function transition(state: State, event: Event): State {
  if (event.type === "request") {
    if (state.status === "busy") return state

    return { status: "busy", operation: event.operation, data: state.data, attempt: state.attempt + 1 }
  }

  if (event.type === "done") {
    if (state.status !== "busy" || state.attempt !== event.attempt) return state
    const profile = event.profiles.find((item) => item.id === state.data.profileID) ?? event.profiles[0]
    const previous = state.data.profiles.find((item) => item.id === profile?.id)

    return {
      status: "ready",
      attempt: state.attempt,
      data: {
        profiles: event.profiles,
        runs: event.runs,
        profileID: profile?.id ?? "",
        runID: event.runID,
        trusted: !!profile && profile.revision === previous?.revision && state.data.trusted,
        log: event.log,
        cursor: event.cursor,
        logSize: event.logSize,
      },
    }
  }

  if (event.type === "failed") {
    if (state.status !== "busy" || state.attempt !== event.attempt) return state

    return { status: "error", attempt: state.attempt, data: state.data, message: event.message }
  }

  if (state.status === "busy") return state

  if (event.type === "profile") return { ...state, data: { ...state.data, profileID: event.id, trusted: false } }

  if (event.type === "run")
    return { ...state, data: { ...state.data, runID: event.id, log: "", cursor: 0, logSize: 0 } }

  return { ...state, data: { ...state.data, trusted: event.value } }
}
