/// <reference path="./wasm.d.ts" />
import { Parser, Language } from "@vscode/tree-sitter-wasm"
import type { Node } from "@vscode/tree-sitter-wasm"
import core from "@vscode/tree-sitter-wasm/wasm/tree-sitter.wasm" with { type: "file" }
import python from "@vscode/tree-sitter-wasm/wasm/tree-sitter-python.wasm" with { type: "file" }
import go from "@vscode/tree-sitter-wasm/wasm/tree-sitter-go.wasm" with { type: "file" }
import rust from "@vscode/tree-sitter-wasm/wasm/tree-sitter-rust.wasm" with { type: "file" }
import java from "@vscode/tree-sitter-wasm/wasm/tree-sitter-java.wasm" with { type: "file" }
import { isAbsolute } from "node:path"
import { fileURLToPath } from "node:url"
import type { Facts } from "./syntax"

const asset = (file: string) => (isAbsolute(file) ? file : fileURLToPath(new URL(file, import.meta.url)))
const initialized = Parser.init({ locateFile: () => asset(core) })
const grammars = new Map<string, Promise<Language>>()
const files: Readonly<Record<string, string>> = { python, go, rust, java }
const namedChildren = (node: Node) => node.namedChildren.filter((child): child is Node => child !== null)
const children = (node: Node) => node.children.filter((child): child is Node => child !== null)
const declarations: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  python: { function_definition: "function", class_definition: "class" },
  go: {
    function_declaration: "function",
    method_declaration: "method",
    type_spec: "type",
    var_spec: "variable",
    const_spec: "constant",
  },
  rust: {
    function_item: "function",
    struct_item: "struct",
    enum_item: "enum",
    trait_item: "trait",
    type_item: "type",
    const_item: "constant",
    static_item: "variable",
    mod_item: "module",
  },
  java: {
    class_declaration: "class",
    interface_declaration: "interface",
    enum_declaration: "enum",
    record_declaration: "record",
    method_declaration: "method",
    constructor_declaration: "constructor",
  },
}

/** Parse source as data; no interpreter, project script, language server or model call. */
export async function treeFacts(text: string, language: string, signal?: AbortSignal): Promise<Facts> {
  await initialized
  signal?.throwIfAborted()
  const file = files[language]
  if (!file) throw new Error("Unsupported grammar")
  let grammar = grammars.get(language)
  if (!grammar) {
    grammar = Language.load(asset(file))
    grammars.set(language, grammar)
  }
  const parser = new Parser()
  try {
    parser.setLanguage(await grammar)
    parser.setTimeoutMicros(100_000)
    const tree = parser.parse(text)
    if (!tree) throw new Error("Syntax parser exhausted its time budget")
    try {
      const symbols: Facts["symbols"][number][] = []
      const imports: Facts["imports"][number][] = []
      const pending = [tree.rootNode]
      let visited = 0
      let truncated = false
      while (pending.length) {
        signal?.throwIfAborted()
        if (++visited > 100_000 || symbols.length + imports.length >= 4096) {
          truncated = true
          break
        }
        const node = pending.pop()!
        const kind = declarations[language][node.type]
        const name = kind ? node.childForFieldName("name") : null
        if (name && name.text.length <= 256) {
          const exported =
            language === "python"
              ? null
              : language === "go"
                ? /^\p{Lu}/u.test(name.text)
                : language === "rust"
                  ? namedChildren(node).some((child) => child.type === "visibility_modifier" && child.text === "pub")
                  : namedChildren(node).some(
                      (child) =>
                        child.type === "modifiers" && children(child).some((modifier) => modifier.type === "public"),
                    )
          symbols.push({ name: name.text, kind, line: name.startPosition.row + 1, exported })
        }
        imports.push(...importFacts(node, language))
        pending.push(...namedChildren(node).toReversed())
      }
      return {
        language,
        parser: "Tree-sitter WASM 0.3.1",
        syntaxErrors: tree.rootNode.hasError,
        truncated,
        symbols,
        imports,
        exports: [],
      }
    } finally {
      tree.delete()
    }
  } finally {
    parser.delete()
  }
}

function importFacts(node: Node, language: string): Facts["imports"][number][] {
  const line = node.startPosition.row + 1
  if (language === "python" && node.type === "import_statement")
    return namedChildren(node)
      .filter((child) => child.type === "dotted_name" || child.type === "aliased_import")
      .map((child) => ({
        module: (child.childForFieldName("name") ?? child).text,
        names: [],
        line,
      }))
  if (language === "python" && node.type === "import_from_statement") {
    const module = node.childForFieldName("module_name")
    return module
      ? [
          {
            module: module.text,
            names: namedChildren(node)
              .filter((child) => child.id !== module.id && ["dotted_name", "aliased_import"].includes(child.type))
              .map((child) => (child.childForFieldName("name") ?? child).text),
            line,
          },
        ]
      : []
  }
  if (language === "go" && node.type === "import_spec") {
    const module = node.childForFieldName("path")
    return module ? [{ module: module.text.slice(1, -1), names: [], line }] : []
  }
  if (language === "rust" && node.type === "mod_item" && !node.childForFieldName("body")) {
    const name = node.childForFieldName("name")
    return name ? [{ module: name.text, names: [], line }] : []
  }
  if (language === "rust" && node.type === "use_declaration") {
    const argument = node.childForFieldName("argument")
    return argument ? [{ module: argument.text, names: [], line }] : []
  }
  if (language === "java" && node.type === "import_declaration") {
    const module = namedChildren(node).find(
      (child) => child.type === "scoped_identifier" || child.type === "identifier",
    )
    return module ? [{ module: module.text, names: [], line }] : []
  }
  return []
}
