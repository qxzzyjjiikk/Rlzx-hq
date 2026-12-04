import { relative } from "node:path"
import { readSource, sourceInfo } from "./source"
import { syntax } from "./syntax"
import type { Facts } from "./syntax"

type Parsed = { facts: Facts; hash: string; bytes: number }

/** Selected-file syntax facts, shared with the durable repository map. */
export function createSymbolIndex(root: string) {
  const cached = new Map<string, Parsed>()
  let retained = 0
  return async (
    path: string,
    offset = 0,
    limit = 60,
    signal?: AbortSignal,
    authorize?: (files: readonly string[]) => Promise<void>,
  ) => {
    if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 200)
      throw new Error("Symbol page requires offset >= 0 and limit 1–200")
    signal?.throwIfAborted()
    const info = await sourceInfo(root, path, 1024 * 1024)
    await authorize?.([info.file])
    const source = await readSource(root, path, signal, { maximum: 1024 * 1024 })
    const previous = cached.get(info.file)
    const hit = previous?.hash === source.hash
    const facts = hit ? previous.facts : await syntax(info.file, source.text, signal)
    if (!hit) {
      const bytes = Buffer.byteLength(JSON.stringify(facts))
      if (previous) {
        retained -= previous.bytes
        cached.delete(info.file)
      }
      while (cached.size && (cached.size >= 128 || retained + bytes > 2 * 1024 * 1024)) {
        const key = cached.keys().next().value!
        retained -= cached.get(key)!.bytes
        cached.delete(key)
      }
      if (bytes <= 2 * 1024 * 1024) {
        cached.set(info.file, { facts, hash: source.hash, bytes })
        retained += bytes
      }
    }
    return {
      path: relative(root, info.file),
      language: facts.language,
      hash: source.hash,
      cacheHit: hit,
      source: facts.parser,
      resolution: "syntactic-only",
      syntaxErrors: facts.syntaxErrors,
      truncated: facts.truncated,
      symbols: facts.symbols.slice(offset, offset + limit).map((entry) => ({ ...entry })),
      totalSymbols: facts.symbols.length,
      imports: facts.imports.slice(offset, offset + limit).map((entry) => ({ ...entry, names: [...entry.names] })),
      totalImports: facts.imports.length,
      exports: facts.exports.slice(offset, offset + limit).map((entry) => ({ ...entry, names: [...entry.names] })),
      totalExports: facts.exports.length,
      nextOffset:
        offset + limit < Math.max(facts.symbols.length, facts.imports.length, facts.exports.length)
          ? offset + limit
          : null,
      limitations:
        "Syntax declarations/imports, not LSP, cross-file types or runtime resolution. Python exports are unknown; explicit visibility is language-specific. Common credential-bearing/invalid/changing source is excluded; reads and cache hits require current permission.",
    }
  }
}
