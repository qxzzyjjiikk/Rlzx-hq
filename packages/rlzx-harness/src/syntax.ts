import { Schema } from "effect"
import { extname } from "node:path"

export const languages: Readonly<Record<string, string>> = {
  ".ts": "typescript",
  ".tsx": "typescript",
  ".mts": "typescript",
  ".cts": "typescript",
  ".js": "javascript",
  ".jsx": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".py": "python",
  ".go": "go",
  ".rs": "rust",
  ".java": "java",
}
export const SymbolEntry = Schema.Struct({
  name: Schema.String,
  kind: Schema.String,
  line: Schema.Number,
  exported: Schema.NullOr(Schema.Boolean),
})
export const ImportEntry = Schema.Struct({
  module: Schema.String,
  names: Schema.Array(Schema.String),
  line: Schema.Number,
})
export const ExportEntry = Schema.Struct({
  module: Schema.optionalKey(Schema.String),
  names: Schema.Array(Schema.String),
  line: Schema.Number,
})
export const Facts = Schema.Struct({
  language: Schema.String,
  parser: Schema.String,
  syntaxErrors: Schema.NullOr(Schema.Boolean),
  truncated: Schema.Boolean,
  symbols: Schema.Array(SymbolEntry),
  imports: Schema.Array(ImportEntry),
  exports: Schema.Array(ExportEntry),
})
export type Facts = typeof Facts.Type

export async function syntax(file: string, text: string, signal?: AbortSignal): Promise<Facts> {
  signal?.throwIfAborted()
  const language = languages[extname(file)]
  if (!language) throw new Error("Symbols support TypeScript and JavaScript, Python, Go, Rust and Java files only")
  if (language === "typescript" || language === "javascript") {
    const { typescriptFacts } = await import("./typescript")
    return typescriptFacts(file, text, language)
  }
  const { treeFacts } = await import("./treesitter")
  return treeFacts(text, language, signal)
}
