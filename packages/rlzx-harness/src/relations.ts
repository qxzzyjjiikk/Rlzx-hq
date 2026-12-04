import { createHash } from "node:crypto"
import { extname, relative, resolve, sep } from "node:path"
import {
  createProgram,
  createSourceFile,
  isIdentifier,
  isImportClause,
  isImportDeclaration,
  isImportSpecifier,
  isNamedImports,
  ModuleKind,
  ModuleResolutionKind,
  resolveModuleName,
  ScriptTarget,
  SymbolFlags,
} from "typescript"
import type { CompilerHost, CompilerOptions, Identifier, Node, Symbol as TSSymbol } from "typescript"
import { inside, scopedPath } from "./repository"
import { readSource, sourceInfo } from "./source"

const supported = new Set([".ts", ".tsx", ".js", ".jsx"])
type Position = { path: string; line: number }
type Relation = {
  importedAs: string
  module: string
  from: Position
  definition: Position | null
  references: Position[]
}
type Parsed = { path: string; scope: string[]; fingerprint: string; imports: Relation[] }
type Cache = Map<string, { fingerprint: string; parsed: Parsed }>
const cacheLimit = 8
const entryLimit = 512 * 1024

const page = (parsed: Parsed, offset: number, limit: number, cacheHit: boolean) => ({
  path: parsed.path,
  scope: [...parsed.scope],
  fingerprint: parsed.fingerprint,
  source: "TypeScript Program and TypeChecker",
  resolution: "selected-files-only",
  cacheHit,
  // Never give callers a mutable reference to the shared cache.
  imports: parsed.imports.slice(offset, offset + limit).map((item) => ({
    ...item,
    from: { ...item.from },
    definition: item.definition ? { ...item.definition } : null,
    references: item.references.map((reference) => ({ ...reference })),
  })),
  totalImports: parsed.imports.length,
  nextOffset: offset + limit < parsed.imports.length ? offset + limit : null,
  limitations:
    "Only named/default relative imports among explicit TS/JS files are resolved; namespace, side-effect, package and dynamic imports, type libraries and unselected files are excluded. References are within selected files only.",
})

/** Small location-local LRU: every call still reads and hashes selected files before reuse. */
export function createRelationshipIndex(root: string) {
  const cached: Cache = new Map()
  return (
    path: string,
    related: readonly string[],
    offset = 0,
    limit = 60,
    signal?: AbortSignal,
    authorize?: (files: readonly string[]) => Promise<void>,
  ) => analyze(root, path, related, offset, limit, signal, cached, authorize)
}

/** Resolve symbols only among explicitly selected workspace files; compiler host has no disk access. */
export function relations(
  root: string,
  path: string,
  related: readonly string[],
  offset = 0,
  limit = 60,
  signal?: AbortSignal,
  authorize?: (files: readonly string[]) => Promise<void>,
) {
  return analyze(root, path, related, offset, limit, signal, undefined, authorize)
}

async function analyze(
  root: string,
  path: string,
  related: readonly string[],
  offset: number,
  limit: number,
  signal?: AbortSignal,
  cached?: Cache,
  authorize?: (files: readonly string[]) => Promise<void>,
) {
  signal?.throwIfAborted()
  if (related.length > 16) throw new Error("Select at most 16 related files")
  const paths = [...new Set([path, ...related])]
  const selectedFiles = await Promise.all(
    paths.map(async (item) => {
      const file = await scopedPath(root, item)
      if (!supported.has(extname(file))) throw new Error("Relationships support TypeScript and JavaScript files only")
      return sourceInfo(root, file)
    }),
  )
  if (selectedFiles.reduce((sum, file) => sum + file.size, 0) > 1024 * 1024)
    throw new Error("Relationship scope exceeds 1 MiB")
  await authorize?.(selectedFiles.map((file) => file.file))
  const entries: Array<readonly [string, string]> = []
  let bytesRead = 0
  for (const file of selectedFiles) {
    const source = await readSource(root, file.file, signal, {
      budget: 1024 * 1024 - bytesRead,
      onRead: (bytes) => {
        bytesRead += bytes
      },
    })
    entries.push([file.file, source.text])
  }
  const files = new Map(entries)
  if (entries.reduce((sum, [, source]) => sum + Buffer.byteLength(source), 0) > 1024 * 1024)
    throw new Error("Relationship scope exceeds 1 MiB")
  signal?.throwIfAborted()
  const fingerprint = createHash("sha256")
    .update(entries.map(([file, content]) => `${file}\0${content}\0`).join(""))
    .digest("hex")
  const key = entries.map(([file]) => file).join("\0")
  const previous = cached?.get(key)
  if (previous?.fingerprint === fingerprint) {
    cached!.delete(key)
    cached!.set(key, previous)
    return page(previous.parsed, offset, limit, true)
  }
  if (previous) cached?.delete(key)
  const selected = entries[0][0]
  const options: CompilerOptions = {
    allowJs: true,
    noLib: true,
    noResolve: true,
    types: [],
    target: ScriptTarget.ES2022,
    module: ModuleKind.ESNext,
    moduleResolution: ModuleResolutionKind.Bundler,
  }
  const host: CompilerHost = {
    getSourceFile: (file, languageVersion) => {
      const source = files.get(file)
      return source === undefined ? undefined : createSourceFile(file, source, languageVersion, true)
    },
    getDefaultLibFileName: () => "",
    writeFile: () => {},
    getCurrentDirectory: () => root,
    getDirectories: () => [],
    fileExists: (file) => files.has(file),
    readFile: (file) => files.get(file),
    directoryExists: (directory) =>
      inside(root, resolve(directory)) &&
      [...files.keys()].some((file) => file.startsWith(`${resolve(directory)}${sep}`)),
    getCanonicalFileName: (file) => file,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => "\n",
    resolveModuleNames: (names, containingFile) =>
      names.map((name) => {
        if (!name.startsWith(".")) return undefined
        const resolved = resolveModuleName(name, containingFile, options, host).resolvedModule
        return resolved && files.has(resolved.resolvedFileName) ? resolved : undefined
      }),
  }
  // TypeScript documents Program and TypeChecker for symbol identity:
  // https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API#type-checker-apis
  const program = createProgram([...files.keys()], options, host)
  const checker = program.getTypeChecker()
  const source = program.getSourceFile(selected)!
  const location = (node: Node) => ({
    path: relative(root, node.getSourceFile().fileName),
    line: node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1,
  })
  const target = (node: Identifier) => {
    const symbol = checker.getSymbolAtLocation(node)
    return symbol && symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
  }
  const references = new Map<TSSymbol, { path: string; line: number }[]>()
  const visit = (node: Node) => {
    signal?.throwIfAborted()
    if (
      isIdentifier(node) &&
      !isImportSpecifier(node.parent) &&
      !isImportClause(node.parent) &&
      !("name" in node.parent && node.parent.name === node)
    ) {
      const symbol = target(node)
      if (symbol) {
        const found = references.get(symbol)
        if (found) found.push(location(node))
        else references.set(symbol, [location(node)])
      }
    }
    node.forEachChild(visit)
  }
  for (const file of program.getSourceFiles()) visit(file)
  const imports: Relation[] = source.statements.filter(isImportDeclaration).flatMap((statement) => {
    const binding = statement.importClause?.namedBindings
    const names = [
      ...(statement.importClause?.name ? [statement.importClause.name] : []),
      ...(binding && isNamedImports(binding) ? binding.elements.map((element) => element.name) : []),
    ]
    return names.map((name) => {
      const symbol = target(name)
      const declaration = symbol?.declarations?.find((node) => files.has(node.getSourceFile().fileName))
      return {
        importedAs: name.text,
        module: statement.moduleSpecifier.getText(source).slice(1, -1),
        from: location(name),
        definition: declaration ? location(declaration) : null,
        references: declaration && symbol ? (references.get(symbol) ?? []) : [],
      }
    })
  })
  const parsed: Parsed = {
    path: relative(root, selected),
    scope: [...files.keys()].map((file) => relative(root, file)),
    fingerprint,
    imports,
  }
  if (cached && Buffer.byteLength(JSON.stringify(imports)) <= entryLimit) {
    cached.delete(key)
    if (cached.size >= cacheLimit) cached.delete(cached.keys().next().value!)
    cached.set(key, { fingerprint, parsed })
  }
  return page(parsed, offset, limit, false)
}
