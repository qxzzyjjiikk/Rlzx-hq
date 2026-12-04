import { basicSetup } from "codemirror"
import { EditorState } from "@codemirror/state"
import { EditorView, keymap } from "@codemirror/view"
import { undo, redo } from "@codemirror/commands"
import { openSearchPanel } from "@codemirror/search"
import { javascript } from "@codemirror/lang-javascript"
import { json } from "@codemirror/lang-json"
import { html } from "@codemirror/lang-html"
import { css } from "@codemirror/lang-css"
import { python } from "@codemirror/lang-python"
import type { EditorSurface, SurfaceInput } from "./editor-surface"

export function mount(input: SurfaceInput): EditorSurface {
  const extension = input.path.split(".").at(-1)?.toLowerCase()
  const language =
    extension === "ts" || extension === "tsx" || extension === "js" || extension === "jsx"
      ? javascript({ typescript: extension.startsWith("ts"), jsx: extension.endsWith("x") })
      : extension === "json"
        ? json()
        : extension === "html"
          ? html()
          : extension === "css"
            ? css()
            : extension === "py"
              ? python()
              : []
  const view = new EditorView({
    parent: input.root,
    state: EditorState.create({
      doc: input.content,
      extensions: [
        basicSetup,
        language,
        EditorState.lineSeparator.of(input.content.includes("\r\n") ? "\r\n" : "\n"),
        keymap.of([
          {
            key: "Mod-s",
            run: () => {
              input.save()
              return true
            },
          },
        ]),
        EditorView.contentAttributes.of({ "aria-label": input.label }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) input.change(update.state.doc.toString())
        }),
        EditorView.theme({
          "&": {
            height: "100%",
            backgroundColor: "var(--v2-background-bg-layer-01)",
            color: "var(--v2-text-text-base)",
          },
          ".cm-scroller": { overflow: "auto", fontFamily: "var(--font-family-mono)", fontSize: "13px" },
          ".cm-content": { caretColor: "var(--v2-text-text-base)" },
          ".cm-gutters": { backgroundColor: "var(--v2-background-bg-layer-01)", color: "var(--v2-text-text-weak)" },
          ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "var(--v2-background-bg-layer-02)" },
        }),
      ],
    }),
  })
  return {
    dispose: () => view.destroy(),
    focus: () => view.focus(),
    undo: () => {
      undo(view)
    },
    redo: () => {
      redo(view)
    },
    find: () => {
      openSearchPanel(view)
    },
  }
}
