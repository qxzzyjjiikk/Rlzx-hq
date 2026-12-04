import { createSignal, onCleanup, onMount, Show, untrack } from "solid-js"
import { Button } from "@opencode/ui/button"
import { Loader } from "@opencode/ui/loader"
import { createKeyed, Style, usePlugin, type MountedSession, type SessionScreen } from "@opencode/plugin/gui"
import type File from "./index"
import type { EditorSurface } from "./editor-surface"
import { createEditorState, editorCanSave, editorDirty, transitionEditor, type EditorEvent } from "./editor-machine"
import styles from "./editor.css?inline"
import { Predicate } from "effect"

export default function FileEditor(props: { session: MountedSession; screen: SessionScreen; path: string }) {
  const ctx = usePlugin<typeof File>()
  ctx.add(Style, styles)
  const drafts = ctx.stores.drafts(props.session)
  const [state, setState] = createSignal(createEditorState())
  const [surface, setSurface] = createSignal<EditorSurface>()
  const [surfaceFailed, setSurfaceFailed] = createSignal(false)
  const dispatch = (event: EditorEvent) => setState((value) => transitionEditor(value, event))
  const controller = new AbortController()
  const dirty = () => editorDirty(state())
  const loaded = () => {
    const value = state()
    return "document" in value ? value : undefined
  }
  const autosave = () => ctx.stores.editor.value?.autosave ?? true
  const remember = () => {
    const value = untrack(loaded)
    if (!value) return
    drafts.update((draft) => {
      if (!editorDirty(value)) delete draft.files[props.path]
      else draft.files[props.path] = { content: value.content, revision: value.document.revision }
    })
  }
  const load = async () => {
    if (!props.session.location || !drafts.ready()) return
    dispatch({ type: "load.started" })
    const attempt = state().attempt
    const draft = drafts.value?.files[props.path]
    await props.session.server.client.experimental.file
      .document({ location: props.session.location, path: props.path }, { signal: controller.signal })
      .then((result) => dispatch({ type: "load.done", attempt, document: result.data, draft }))
      .catch(() => {
        if (!controller.signal.aborted) dispatch({ type: "load.failed", attempt })
      })
  }
  const save = async () => {
    const value = untrack(loaded)
    const location = props.session.location
    if (!value || !location || !editorCanSave(value)) return
    dispatch({ type: "save.started" })
    const attempt = state().attempt
    await props.session.server.client.experimental.file
      .saveDocument(
        {
          location,
          path: props.path,
          content: value.content,
          revision: value.document.revision,
        },
        { signal: controller.signal },
      )
      .then((result) => {
        if (controller.signal.aborted) return
        dispatch({ type: "save.done", attempt, document: result.data })
        remember()
        void props.screen.file.sync(props.path, { force: true })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        dispatch({
          type: "save.failed",
          attempt,
          conflict: Predicate.isTagged(error, "ConflictError"),
        })
      })
  }
  createKeyed(
    () => drafts.ready() && props.session.location && JSON.stringify(props.session.location),
    () => {
      void load()
    },
  )
  createKeyed(
    () => autosave() && state().status === "ready" && dirty() && state(),
    () => {
      const timer = setTimeout(() => {
        void save()
      }, 1000)
      onCleanup(() => clearTimeout(timer))
    },
  )
  createKeyed(
    () => dirty() && state(),
    () => {
      const timer = setTimeout(remember, 300)
      onCleanup(() => clearTimeout(timer))
    },
  )
  const beforeUnload = (event: BeforeUnloadEvent) => {
    if (dirty()) {
      event.preventDefault()
      event.returnValue = ""
    }
  }
  onMount(() => window.addEventListener("beforeunload", beforeUnload))
  onCleanup(() => {
    remember()
    controller.abort()
    window.removeEventListener("beforeunload", beforeUnload)
  })

  const mount = (root: HTMLDivElement) => {
    const value = untrack(loaded)
    if (!value) return
    const life: { disposed: boolean; surface?: EditorSurface } = { disposed: false }
    const mobile = matchMedia("(pointer: coarse)").matches || matchMedia("(max-width: 767px)").matches
    void (mobile ? import("./editor-mobile") : import("./editor-desktop"))
      .then((module) => {
        if (life.disposed) return
        life.surface = module.mount({
          root,
          path: props.path,
          content: value.content,
          label: ctx.t("editor.code"),
          change: (content) => dispatch({ type: "edited", content }),
          save: () => {
            void save()
          },
        })
        setSurface(life.surface)
      })
      .catch(() => {
        if (!life.disposed) setSurfaceFailed(true)
      })
    onCleanup(() => {
      life.disposed = true
      life.surface?.dispose()
      setSurface(undefined)
    })
  }
  const reload = () => {
    if (dirty() && !window.confirm(ctx.t("editor.discard"))) return
    drafts.update((draft) => {
      delete draft.files[props.path]
    })
    setSurfaceFailed(false)
    void load()
  }
  const download = () => {
    const value = loaded()
    if (!value) return
    const url = URL.createObjectURL(new Blob([value.content], { type: "text/plain;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = props.path.split(/[\\/]/).at(-1) ?? "draft.txt"
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
  return (
    <section data-slot="workspace-editor" data-prevent-autofocus aria-label={ctx.t("editor.code")}>
      <div data-slot="editor-toolbar">
        <Button
          size="small"
          disabled={!editorCanSave(state())}
          onClick={() => {
            void save()
          }}
        >
          {ctx.t("editor.save")}
        </Button>
        <Button size="small" variant="ghost" disabled={!surface()} onClick={() => surface()?.undo()}>
          {ctx.t("editor.undo")}
        </Button>
        <Button size="small" variant="ghost" disabled={!surface()} onClick={() => surface()?.redo()}>
          {ctx.t("editor.redo")}
        </Button>
        <Button size="small" variant="ghost" disabled={!surface()} onClick={() => surface()?.find()}>
          {ctx.t("editor.find")}
        </Button>
        <label>
          <input
            type="checkbox"
            checked={autosave()}
            onChange={(event) =>
              ctx.stores.editor.update((draft) => {
                draft.autosave = event.currentTarget.checked
              })
            }
          />
          {ctx.t("editor.autosave")}
        </label>
        <span role="status" aria-live="polite">
          {ctx.t(`editor.${state().status === "ready" ? (dirty() ? "modified" : "saved") : state().status}`)}
        </span>
      </div>
      <Show when={state().status === "conflict" || state().status === "error" || surfaceFailed()}>
        <div role="alert" data-slot="editor-alert">
          {ctx.t(
            surfaceFailed()
              ? "editor.unavailable"
              : state().status === "conflict"
                ? "editor.conflictHelp"
                : "editor.errorHelp",
          )}
          <Button size="small" variant="ghost" onClick={download}>
            {ctx.t("editor.download")}
          </Button>
          <Button size="small" variant="ghost" onClick={reload}>
            {ctx.t("editor.reload")}
          </Button>
        </div>
      </Show>
      <Show
        when={loaded()}
        fallback={
          <div data-slot="editor-loading">
            <Show
              when={state().status === "loading"}
              fallback={
                <Button
                  onClick={() => {
                    void load()
                  }}
                >
                  {ctx.t("editor.retry")}
                </Button>
              }
            >
              <Loader />
            </Show>
          </div>
        }
      >
        {/* The document stays mounted through edits and saves; changing status must retain undo history and focus. */}
        <div data-slot="editor-surface" ref={mount} />
      </Show>
    </section>
  )
}
