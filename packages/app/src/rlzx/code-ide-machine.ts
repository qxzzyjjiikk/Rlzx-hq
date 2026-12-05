/**
 * The "Code IDE" entry: pick a folder, create an empty session for it, focus that session, then open its file tree and
 * terminal. Each step is an event, a stale result from an older attempt is ignored, and every failure is a state the
 * user is told about, so the entry can never stay busy.
 */

export const CODE_IDE_OPEN_TIMEOUT_MS = 8_000

export type CodeIdeState =
  | { readonly status: "idle"; readonly attempt: number }
  | { readonly status: "picking"; readonly attempt: number }
  | { readonly status: "creating"; readonly attempt: number; readonly directory: string }
  | { readonly status: "opening"; readonly attempt: number; readonly sessionID: string }
  | { readonly status: "failed"; readonly attempt: number; readonly reason: CodeIdeFailure }

export type CodeIdeFailure = "create" | "open"

export type CodeIdeEvent =
  | { readonly type: "requested" }
  | { readonly type: "directory.picked"; readonly attempt: number; readonly directory: string }
  | { readonly type: "picker.cancelled"; readonly attempt: number }
  | { readonly type: "session.created"; readonly attempt: number; readonly sessionID: string }
  | { readonly type: "create.failed"; readonly attempt: number }
  | { readonly type: "session.ready"; readonly attempt: number }
  | { readonly type: "open.timeout"; readonly attempt: number }

export type CodeIdeEffect =
  | { readonly type: "directory.pick"; readonly attempt: number }
  | { readonly type: "session.create"; readonly attempt: number; readonly directory: string }
  | { readonly type: "session.focus"; readonly sessionID: string }
  | { readonly type: "timer.start"; readonly attempt: number; readonly timeoutMs: number }
  | { readonly type: "timer.clear" }
  | { readonly type: "panels.open" }
  | { readonly type: "failure.notify"; readonly reason: CodeIdeFailure }

export type CodeIdeTransition = { readonly state: CodeIdeState; readonly effects: readonly CodeIdeEffect[] }

export const INITIAL_CODE_IDE_STATE: CodeIdeState = Object.freeze({ status: "idle", attempt: 0 })

const NONE: readonly CodeIdeEffect[] = []

/** While a request is in flight a second click does nothing. */
export const codeIdeBusy = (state: CodeIdeState) =>
  state.status === "picking" || state.status === "creating" || state.status === "opening"

export function transitionCodeIde(state: CodeIdeState, event: CodeIdeEvent): CodeIdeTransition {
  if (event.type === "requested") {
    if (codeIdeBusy(state)) return { state, effects: NONE }
    const attempt = state.attempt + 1

    return { state: { status: "picking", attempt }, effects: [{ type: "directory.pick", attempt }] }
  }

  // Every other event belongs to one attempt; a late result from an older one changes nothing.
  if (event.attempt !== state.attempt) return { state, effects: NONE }

  switch (event.type) {
    case "directory.picked":
      if (state.status !== "picking") return { state, effects: NONE }

      return {
        state: { status: "creating", attempt: state.attempt, directory: event.directory },
        effects: [{ type: "session.create", attempt: state.attempt, directory: event.directory }],
      }

    case "picker.cancelled":
      if (state.status !== "picking") return { state, effects: NONE }

      return { state: { status: "idle", attempt: state.attempt }, effects: NONE }

    case "session.created":
      if (state.status !== "creating") return { state, effects: NONE }

      return {
        state: { status: "opening", attempt: state.attempt, sessionID: event.sessionID },
        effects: [
          { type: "session.focus", sessionID: event.sessionID },
          { type: "timer.start", attempt: state.attempt, timeoutMs: CODE_IDE_OPEN_TIMEOUT_MS },
        ],
      }

    case "create.failed":
      if (state.status !== "creating") return { state, effects: NONE }

      return {
        state: { status: "failed", attempt: state.attempt, reason: "create" },
        effects: [{ type: "failure.notify", reason: "create" }],
      }

    case "session.ready":
      if (state.status !== "opening") return { state, effects: NONE }

      return {
        state: { status: "idle", attempt: state.attempt },
        effects: [{ type: "timer.clear" }, { type: "panels.open" }],
      }

    case "open.timeout":
      if (state.status !== "opening") return { state, effects: NONE }

      // The session exists and is focused; only its panels did not open, so say so and let the user open them.
      return {
        state: { status: "failed", attempt: state.attempt, reason: "open" },
        effects: [{ type: "failure.notify", reason: "open" }],
      }
  }
}
