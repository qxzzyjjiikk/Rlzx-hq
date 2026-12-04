import { editor, KeyCode, KeyMod, type Environment } from "monaco-editor/esm/vs/editor/editor.api.js"
import "monaco-editor/esm/vs/editor/editor.all.js"
import "monaco-editor/esm/vs/language/typescript/monaco.contribution.js"
import "monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution.js"
import "monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution.js"
import "monaco-editor/esm/vs/basic-languages/python/python.contribution.js"
import "monaco-editor/esm/vs/basic-languages/html/html.contribution.js"
import "monaco-editor/esm/vs/basic-languages/css/css.contribution.js"
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker"
import TypeScriptWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker"
import type { EditorSurface, SurfaceInput } from "./editor-surface"

export function mount(input: SurfaceInput): EditorSurface {
  const environment: typeof self & { MonacoEnvironment?: Environment } = self
  environment.MonacoEnvironment = {
    getWorker: (_module, label) =>
      label === "typescript" || label === "javascript" ? new TypeScriptWorker() : new EditorWorker(),
  }
  const dark = () => getComputedStyle(input.root).colorScheme.includes("dark")
  const extension = input.path.split(".").at(-1)?.toLowerCase()
  const language =
    extension === "ts" || extension === "tsx"
      ? "typescript"
      : extension === "js" || extension === "jsx"
        ? "javascript"
        : extension === "py"
          ? "python"
          : extension === "html"
            ? "html"
            : extension === "css"
              ? "css"
              : "plaintext"
  const view = editor.create(input.root, {
    value: input.content,
    language,
    ariaLabel: input.label,
    automaticLayout: true,
    minimap: { enabled: true },
    scrollBeyondLastLine: false,
    fontFamily: getComputedStyle(input.root).getPropertyValue("--font-family-mono").trim(),
    fontSize: 13,
    theme: dark() ? "vs-dark" : "vs",
    tabSize: 2,
  })
  const change = view.onDidChangeModelContent(() => {
    const model = view.getModel()
    if (model) input.change(model.getValue(undefined, true))
  })
  view.addCommand(KeyMod.CtrlCmd | KeyCode.KeyS, input.save)
  const observer = new MutationObserver(() => editor.setTheme(dark() ? "vs-dark" : "vs"))
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme", "data-color-scheme", "style"],
  })
  return {
    dispose: () => {
      observer.disconnect()
      change.dispose()
      const model = view.getModel()
      view.dispose()
      model?.dispose()
    },
    focus: () => view.focus(),
    undo: () => view.trigger("keyboard", "undo", null),
    redo: () => view.trigger("keyboard", "redo", null),
    find: () => {
      void view.getAction("actions.find")?.run()
    },
  }
}
