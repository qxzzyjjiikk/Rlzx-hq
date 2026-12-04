import { expect, test } from "bun:test"
import { createEditorState, editorCanSave, editorDirty, transitionEditor } from "./editor-machine"

const document = { path: "file.ts", content: "initial", revision: "revision-1" }
const ready = () => transitionEditor(createEditorState(), { type: "load.done", attempt: 0, document })

test("a save acknowledges only the submitted text, preserving edits typed in flight", () => {
  const edited = transitionEditor(ready(), { type: "edited", content: "submitted" })
  const saving = transitionEditor(edited, { type: "save.started" })
  const typed = transitionEditor(saving, { type: "edited", content: "later typing" })
  const saved = transitionEditor(typed, {
    type: "save.done",
    attempt: 1,
    document: { ...document, content: "submitted", revision: "revision-2" },
  })
  expect(saved).toMatchObject({ status: "ready", content: "later typing", document: { revision: "revision-2" } })
  expect(editorDirty(saved)).toBe(true)
  expect(editorCanSave(saved)).toBe(true)
})

test("conflict retains the draft and prevents subsequent writes", () => {
  const edited = transitionEditor(ready(), { type: "edited", content: "draft" })
  const saving = transitionEditor(edited, { type: "save.started" })
  const conflict = transitionEditor(saving, { type: "save.failed", attempt: 1, conflict: true })
  expect(conflict).toMatchObject({ status: "conflict", content: "draft" })
  expect(editorCanSave(conflict)).toBe(false)
  expect(transitionEditor(conflict, { type: "save.started" })).toBe(conflict)
})

test("restoring a draft after an external change retains its original base revision", () => {
  const restored = transitionEditor(createEditorState(), {
    type: "load.done",
    attempt: 0,
    document: { ...document, revision: "external" },
    draft: { content: "my draft", revision: "original" },
  })
  expect(restored).toMatchObject({ status: "conflict", document: { revision: "original" }, content: "my draft" })
  expect(editorCanSave(restored)).toBe(false)
})

test("late loads and saves cannot acknowledge a newer request", () => {
  const loading = transitionEditor(ready(), { type: "load.started" })
  expect(transitionEditor(loading, { type: "load.done", attempt: 0, document })).toBe(loading)
  const edited = transitionEditor(ready(), { type: "edited", content: "draft" })
  const saving = transitionEditor(edited, { type: "save.started" })
  expect(transitionEditor(saving, { type: "save.done", attempt: 0, document })).toBe(saving)
})

test("connection errors keep unsaved text and permit a deliberate retry", () => {
  const saving = transitionEditor(transitionEditor(ready(), { type: "edited", content: "draft" }), {
    type: "save.started",
  })
  const failed = transitionEditor(saving, { type: "save.failed", attempt: 1, conflict: false })
  expect(failed).toMatchObject({ status: "error", content: "draft" })
  expect(editorCanSave(failed)).toBe(true)
  expect(transitionEditor(failed, { type: "save.started" })).toMatchObject({ status: "saving", attempt: 2 })
})
