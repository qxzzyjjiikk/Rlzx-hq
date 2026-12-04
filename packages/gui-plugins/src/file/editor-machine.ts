export type Document = { path: string; content: string; revision: string }
export type Draft = { content: string; revision: string }
export type EditorState =
  | { status: "loading" | "unavailable"; attempt: number }
  | { status: "ready" | "saving" | "conflict" | "error"; attempt: number; document: Document; content: string }

export type EditorEvent =
  | { type: "load.started" }
  | { type: "load.done"; attempt: number; document: Document; draft?: Draft }
  | { type: "load.failed"; attempt: number }
  | { type: "edited"; content: string }
  | { type: "save.started" }
  | { type: "save.done"; attempt: number; document: Document }
  | { type: "save.failed"; attempt: number; conflict: boolean }

export const createEditorState = (): EditorState => ({ status: "loading", attempt: 0 })
export const editorDirty = (state: EditorState) => "document" in state && state.content !== state.document.content
export const editorCanSave = (state: EditorState) =>
  "document" in state && state.status !== "saving" && state.status !== "conflict" && editorDirty(state)

export function transitionEditor(state: EditorState, event: EditorEvent): EditorState {
  if (event.type === "load.started") return { status: "loading", attempt: state.attempt + 1 }
  if (event.type === "load.done") {
    if (state.status !== "loading" || state.attempt !== event.attempt) return state
    return {
      status: event.draft && event.draft.revision !== event.document.revision ? "conflict" : "ready",
      attempt: state.attempt,
      document:
        event.draft && event.draft.revision !== event.document.revision
          ? { ...event.document, revision: event.draft.revision }
          : event.document,
      content: event.draft?.content ?? event.document.content,
    }
  }
  if (event.type === "load.failed")
    return state.status === "loading" && state.attempt === event.attempt ? { ...state, status: "unavailable" } : state
  if (!("document" in state)) return state
  if (event.type === "edited") return { ...state, content: event.content }
  if (event.type === "save.started")
    return editorCanSave(state) ? { ...state, status: "saving", attempt: state.attempt + 1 } : state
  if (state.status !== "saving" || state.attempt !== event.attempt) return state
  if (event.type === "save.failed") return { ...state, status: event.conflict ? "conflict" : "error" }
  return { ...state, status: "ready", document: event.document }
}
