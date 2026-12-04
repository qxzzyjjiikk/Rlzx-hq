import type { Plugin } from "@opencode/plugin"
import { Option, Schema } from "effect"
import { dirname, extname, join, relative, resolve } from "node:path"
import { lstat } from "node:fs/promises"
import { digest, inside, inventory, scopedPath } from "./repository"
import { readSource, sourceInfo } from "./source"
import { Facts, languages, syntax } from "./syntax"

const Record = Schema.Struct({
  parserVersion: Schema.Literal("code-facts-1-ts6-wasm0.3.1"),
  path: Schema.String,
  version: Schema.String,
  hash: Schema.String,
  storedAt: Schema.Number,
  totalSymbols: Schema.Number,
  totalImports: Schema.Number,
  facts: Facts,
})
type Record = typeof Record.Type
type Request = {
  path?: string
  query?: string
  budget?: number
  limit?: number
  offset?: number
  scanOffset?: number
  signal?: AbortSignal
  authorize?: (files: readonly string[]) => Promise<void>
}
const maxFiles = 1024
const maxRecords = 4096
const maxBytes = 8 * 1024 * 1024
const recordBytes = 64 * 1024
const generated = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "out",
  "target",
  "coverage",
  ".next",
  ".cache",
  ".turbo",
  ".venv",
  "__pycache__",
])
const decode = Schema.decodeUnknownOption(Record)

/** Versioned derived facts in native KV. No new database, source edits or executable knowledge. */
export function createCodeIndex(root: string, storage: Plugin.Context["storage"]) {
  const prefix = `workspace/${digest(root)}/code-index/v1/`
  let queue = Promise.resolve()
  const serialize = <T>(run: () => Promise<T>) => {
    const result = queue.then(run)
    queue = result.then(
      () => undefined,
      () => undefined,
    )
    return result
  }
  const load = async (signal?: AbortSignal) => {
    const records = new Map<string, { key: string; value: Record; bytes: number }>()
    let after: string | undefined
    let bytes = 0
    do {
      signal?.throwIfAborted()
      const page = await storage.scan({ prefix, after, limit: 100 })
      for (const entry of page.entries) {
        const record = Option.getOrUndefined(decode(entry.value))
        const size = Buffer.byteLength(JSON.stringify(entry.value))
        if (
          !record ||
          size > recordBytes ||
          !inside(root, resolve(root, record.path)) ||
          entry.key !== prefix + digest(record.path)
        ) {
          await storage.remove(entry.key)
          continue
        }
        records.set(record.path, { key: entry.key, value: record, bytes: size })
        bytes += size
      }
      after = page.next
      if (records.size > maxRecords || bytes > maxBytes) {
        for (const item of records.values()) {
          if (records.size <= maxRecords && bytes <= maxBytes) break
          await storage.remove(item.key)
          records.delete(item.value.path)
          bytes -= item.bytes
        }
      }
    } while (after)
    return records
  }

  return {
    map(input: Request = {}) {
      return serialize(async () => {
        input.signal?.throwIfAborted()
        const query = input.query?.trim() ?? ""
        const budget = input.budget ?? 6000
        const limit = input.limit ?? 20
        const offset = input.offset ?? 0
        const scanOffset = input.scanOffset ?? 0
        if (Buffer.byteLength(query) > 256 || !Number.isInteger(budget) || budget < 1024 || budget > 16_384)
          throw new Error("Map requires a query of at most 256 UTF-8 bytes and a 1024–16384 byte budget")
        if (
          !Number.isInteger(limit) ||
          limit < 1 ||
          limit > 60 ||
          !Number.isSafeInteger(offset) ||
          offset < 0 ||
          !Number.isSafeInteger(scanOffset) ||
          scanOffset < 0
        )
          throw new Error("Map requires limit 1–60, offset >= 0 and scanOffset >= 0")
        const scope = await scopedPath(root, input.path ?? ".")
        if (!(await lstat(scope)).isDirectory()) throw new Error("Map scope must be a directory")
        const listed = await inventory(scope, input.signal)
        const visible = new Set(listed.files.map((file) => relative(root, join(scope, file)).replaceAll("\\", "/")))
        const eligible = [...visible]
          .filter((file) => languages[extname(file)] && !file.split(/[\\/]/).some((part) => generated.has(part)))
          .sort()
        const cache = await load(input.signal)
        for (const [file, entry] of cache) {
          if (inside(scope, resolve(root, file)) && !visible.has(file)) {
            await storage.remove(entry.key)
            cache.delete(file)
          }
        }
        let retained = [...cache.values()].reduce((total, item) => total + item.bytes, 0)
        const eviction = [...cache.values()].sort(
          (a, b) => a.value.storedAt - b.value.storedAt || a.value.path.localeCompare(b.value.path),
        )
        const selected: Record[] = []
        const seen = new Set<string>()
        let fileReads = 0
        let bytesRead = 0
        let parserRuns = 0
        let cacheHits = 0
        let unavailable = 0
        let processed = 0
        let aliases = 0
        let bounded = false
        const deadline = performance.now() + 10_000
        for (const file of eligible.slice(scanOffset, scanOffset + maxFiles)) {
          input.signal?.throwIfAborted()
          if (performance.now() >= deadline) {
            bounded = true
            break
          }
          const info = await sourceInfo(root, file).catch(() => undefined)
          if (!info || !inside(scope, info.file)) {
            unavailable++
            processed++
            continue
          }
          await input.authorize?.([info.file])
          const path = relative(root, info.file).replaceAll("\\", "/")
          if (seen.has(path)) {
            aliases++
            processed++
            continue
          }
          seen.add(path)
          const previous = cache.get(path)
          if (previous?.value.version === info.version) {
            selected.push(previous.value)
            cacheHits++
            processed++
            continue
          }
          if (bytesRead + info.size > maxBytes) {
            bounded = true
            break
          }
          if (previous) {
            await storage.remove(previous.key)
            retained -= previous.bytes
            cache.delete(path)
          }
          try {
            fileReads++
            const source = await readSource(root, path, input.signal, {
              budget: maxBytes - bytesRead,
              onRead: (count) => {
                bytesRead += count
              },
            })
            parserRuns++
            const parsed = await syntax(info.file, source.text, input.signal)
            const value = {
              parserVersion: "code-facts-1-ts6-wasm0.3.1" as const,
              path,
              version: source.version,
              hash: source.hash,
              storedAt: Date.now(),
              totalSymbols: parsed.symbols.length,
              totalImports: parsed.imports.length,
              facts: {
                ...parsed,
                symbols: [...parsed.symbols],
                imports: [...parsed.imports],
                exports: [...parsed.exports],
              },
            }
            while (Buffer.byteLength(JSON.stringify(value)) > recordBytes) {
              value.facts.truncated = true
              const longest = [value.facts.symbols, value.facts.imports, value.facts.exports].sort(
                (a, b) => b.length - a.length,
              )[0]
              if (!longest.length) throw new Error("Index metadata is too large")
              longest.splice(Math.floor(longest.length / 2))
            }
            const bytes = Buffer.byteLength(JSON.stringify(value))
            while (cache.size && (cache.size >= maxRecords || retained + bytes > maxBytes)) {
              const oldest = eviction.shift()
              if (!oldest) break
              if (cache.get(oldest.value.path) !== oldest) continue
              await storage.remove(oldest.key)
              retained -= oldest.bytes
              cache.delete(oldest.value.path)
            }
            const key = prefix + digest(path)
            await storage.set(key, value)
            const entry = { key, value, bytes }
            cache.set(path, entry)
            eviction.push(entry)
            retained += bytes
            selected.push(value)
          } catch {
            input.signal?.throwIfAborted()
            unavailable++
          }
          processed++
        }
        input.signal?.throwIfAborted()
        const java = javaCandidates(visible)
        const terms = [
          ...new Set(
            query
              .replace(/([a-z])([A-Z])/g, "$1 $2")
              .toLowerCase()
              .match(/[\p{L}\p{N}_]+/gu) ?? [],
          ),
        ].slice(0, 16)
        const index = selected
          .map((record) => {
            const links = [
              ...record.facts.imports,
              ...record.facts.exports.flatMap((entry) => (entry.module ? [{ ...entry, module: entry.module }] : [])),
            ]
            const edges = links.map((entry) => ({
              module: entry.module,
              line: entry.line,
              ...dependencyCandidates(record.path, record.facts.language, entry.module, visible, java),
            }))
            const score = terms.reduce(
              (total, term) =>
                total +
                (record.path.toLowerCase().includes(term) ? 6 : 0) +
                record.facts.symbols.filter((symbol) => symbol.name.toLowerCase().includes(term)).length * 8 +
                links.filter((entry) => entry.module.toLowerCase().includes(term)).length * 3,
              0,
            )
            const symbols = [...record.facts.symbols]
              .sort(
                (a, b) =>
                  Number(terms.some((term) => b.name.toLowerCase().includes(term))) -
                    Number(terms.some((term) => a.name.toLowerCase().includes(term))) || a.line - b.line,
              )
              .slice(0, 8)
            return {
              path: record.path,
              language: record.facts.language,
              hash: record.hash,
              syntaxErrors: record.facts.syntaxErrors,
              symbols,
              totalSymbols: record.totalSymbols,
              symbolsOmitted: record.totalSymbols - symbols.length,
              edges: edges.slice(0, 6),
              totalEdges: edges.length,
              edgesOmitted: edges.length - Math.min(6, edges.length),
              factsTruncated: record.facts.truncated,
              score,
            }
          })
          .filter((entry) => !query || entry.score > 0)
          .sort((a, b) => b.score - a.score || b.totalEdges - a.totalEdges || a.path.localeCompare(b.path))
        const results = index.slice(offset, offset + limit)
        const nextScanOffset = scanOffset + processed < eligible.length ? scanOffset + processed : null
        const output = {
          method: "AST declarations and conservative import path candidates; not LSP or embeddings",
          scope: relative(root, scope) || ".",
          fingerprint: digest(selected.map((record) => `${record.path}\0${record.hash}`).join("\0")),
          complete:
            listed.complete &&
            scanOffset === 0 &&
            nextScanOffset === null &&
            !bounded &&
            !unavailable &&
            java.complete &&
            !selected.some((record) => record.facts.truncated),
          coverage: {
            visiblePaths: visible.size,
            eligibleFiles: eligible.length,
            scanOffset,
            processed,
            unavailable,
            aliases,
            bounded,
            resolverBounded: !java.complete,
            nextScanOffset,
          },
          stats: {
            fileReads,
            bytesRead,
            parserRuns,
            cacheHits,
            persistedRecords: cache.size,
            persistedBytes: retained,
          },
          matchedFiles: index.length,
          results,
          nextOffset: offset + results.length < index.length ? offset + results.length : null,
          budgetBytes: budget,
          limitations:
            "Only this scan page is current. Path candidates are not proven symbol/type/runtime dependencies; package aliases, Go modules, Rust crate roots, build flags and language search paths may be unresolved. Credentials/generated/oversized files are excluded; fingerprints are not atomic repository snapshots.",
        }
        while (Buffer.byteLength(JSON.stringify(output)) > budget && results.length) {
          results.pop()
          output.nextOffset = offset + results.length
        }
        if (Buffer.byteLength(JSON.stringify(output)) > budget || (index.length > offset && !results.length))
          throw new Error("Map budget cannot fit the next whole result; increase the budget")
        return output
      })
    },
    clear(signal?: AbortSignal) {
      return serialize(async () => {
        const entries = await load(signal)
        for (const entry of entries.values()) {
          signal?.throwIfAborted()
          await storage.remove(entry.key)
        }
        return { removed: entries.size, sourceChanged: false, scope: "current-workspace-derived-index-only" }
      })
    },
  }
}

function dependencyCandidates(
  file: string,
  language: string,
  module: string,
  visible: ReadonlySet<string>,
  java: ReturnType<typeof javaCandidates>,
) {
  const base = dirname(file)
  const candidates =
    language === "typescript" || language === "javascript"
      ? module.startsWith(".")
        ? [
            join(base, module),
            ...[".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs", ".d.ts"].flatMap((suffix) => [
              join(base, module + suffix),
              join(base, module, "index" + suffix),
            ]),
            ...(/\.[cm]?js$/.test(module)
              ? [join(base, module.replace(/\.[cm]?js$/, ".ts")), join(base, module.replace(/\.[cm]?js$/, ".tsx"))]
              : []),
          ]
        : []
      : language === "python"
        ? (() => {
            const dots = module.match(/^\.+/)?.[0].length ?? 0
            const anchor = dots ? join(base, ...Array.from({ length: Math.max(0, dots - 1) }, () => "..")) : "."
            const target = join(anchor, module.slice(dots).replaceAll(".", "/"))
            return [target + ".py", join(target, "__init__.py")]
          })()
        : language === "java"
          ? java.complete
            ? (java.paths.get(module.replaceAll(".", "/") + ".java") ?? [])
            : []
          : language === "rust" && !module.includes("::")
            ? [join(base, module + ".rs"), join(base, module, "mod.rs")]
            : []
  const paths = [...new Set(candidates.map((path) => path.replaceAll("\\", "/")))].filter((path) => visible.has(path))
  return {
    candidates: paths.slice(0, 4),
    resolution: paths.length === 1 ? "single-path-candidate" : paths.length ? "ambiguous" : "unresolved",
    candidatesOmitted: Math.max(0, paths.length - 4),
  }
}

/** Bound suffix indexing once, rather than rescanning every repository path for every Java import. */
function javaCandidates(visible: ReadonlySet<string>) {
  const paths = new Map<string, string[]>()
  for (const file of visible) {
    if (!file.endsWith(".java")) continue
    const parts = file.split("/")
    for (let i = 0; i < parts.length; i++) {
      const key = parts.slice(i).join("/")
      const entries = paths.get(key)
      if (entries) entries.push(file)
      else {
        if (paths.size >= 8192) return { paths, complete: false }
        paths.set(key, [file])
      }
    }
  }
  return { paths, complete: true }
}
