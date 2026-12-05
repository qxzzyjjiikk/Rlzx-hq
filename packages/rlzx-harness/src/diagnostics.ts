import {
  createLanguageService,
  findConfigFile,
  flattenDiagnosticMessageText,
  getDefaultLibFilePath,
  OperationCanceledException,
  parseJsonConfigFileContent,
  readConfigFile,
  sys,
  transpileModule,
  DiagnosticCategory,
  ScriptTarget,
  type Diagnostic as CompilerDiagnostic,
  type LanguageService,
} from "typescript"
import { statSync } from "node:fs"
import { dirname, resolve, sep } from "node:path"
import { sensitivePath } from "./source"

/**
 * Compiler errors a model just introduced, shown right after the edit that caused them.
 *
 * Only errors that are new are reported: the same file is checked before and after the edit, and what was already
 * there is ignored, so a repository with old errors never sends the model after problems it did not create. Syntax
 * errors are always available and cheap. Type errors need the whole program, so they live behind their own switch
 * and a warm per-project language service.
 */

export type Diagnostic = { code: number; message: string; line: number; column: number }

export const maxDiagnostics = 20
const maxMessage = 300
const scripts = /\.(?:[cm]?[jt]s|[jt]sx)$/

export const diagnosable = (file: string) => scripts.test(file)

const convert = (item: CompilerDiagnostic): Diagnostic[] => {
  if (item.category !== DiagnosticCategory.Error || !item.file || item.start === undefined) return []
  const at = item.file.getLineAndCharacterOfPosition(item.start)
  const message = flattenDiagnosticMessageText(item.messageText, "\n")
  return [
    {
      code: item.code,
      message: message.length > maxMessage ? `${message.slice(0, maxMessage)}…` : message,
      line: at.line + 1,
      column: at.character + 1,
    },
  ]
}

/** Syntax errors of one file's text. No program, no other file read. */
export function syntaxDiagnostics(file: string, text: string): Diagnostic[] {
  const out = transpileModule(text, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: { target: ScriptTarget.ESNext, noLib: true, isolatedModules: true },
  })
  return (out.diagnostics ?? []).flatMap(convert)
}

/**
 * What the edit added. Errors are matched by code and message, not by line, so lines that moved do not count as new;
 * if the file already had two of an error and now has three, the surplus one is new.
 */
export function newDiagnostics(before: readonly Diagnostic[], after: readonly Diagnostic[]): Diagnostic[] {
  const remaining = new Map<string, number>()
  for (const item of before) remaining.set(`${item.code}\0${item.message}`, (remaining.get(`${item.code}\0${item.message}`) ?? 0) + 1)
  return after.filter((item) => {
    const key = `${item.code}\0${item.message}`
    const left = remaining.get(key) ?? 0
    if (left > 0) {
      remaining.set(key, left - 1)
      return false
    }
    return true
  })
}

/** The note appended to the edit result. `shown` files are the ones checked, so the model knows what was looked at. */
export function formatDiagnostics(found: ReadonlyArray<{ file: string; items: readonly Diagnostic[] }>) {
  const lines = found.flatMap((entry) => entry.items.map((item) => `${entry.file}:${item.line}:${item.column} TS${item.code}: ${item.message}`))
  if (!lines.length) return undefined
  const shown = lines.slice(0, maxDiagnostics)
  return [
    `[RLZX diagnostics] This edit introduced ${lines.length === 1 ? "1 compiler error" : `${lines.length} compiler errors`}. Errors that were already in the file are not listed.`,
    ...shown,
    ...(lines.length > shown.length ? [`… and ${lines.length - shown.length} more`] : []),
  ].join("\n")
}

export function percentile(values: readonly number[], fraction: number) {
  if (!values.length) return undefined
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(fraction * sorted.length))]!
}

type Project = { service: LanguageService; names: Set<string>; arm: (limit: number) => void }

/**
 * Type errors of one file from a language service that stays warm between edits, one per tsconfig. The first check of a
 * project builds its program and is the slow one; later checks only revisit what changed.
 *
 * Reads are limited to the project root (plus the compiler's own libraries) and skip credential-like files, so this
 * never reaches a file the harness would not read and never asks the user for anything. A check that runs past the
 * deadline is cancelled and reports nothing.
 */
export function createSemantic(root: string, options: { timeoutMs?: number } = {}) {
  const timeout = options.timeoutMs ?? 3000
  const projects = new Map<string, Project | undefined>()
  const durations: number[] = []
  const libraries = dirname(getDefaultLibFilePath({}))
  const inside = (file: string) => {
    const full = resolve(file)
    return (full === root || full.startsWith(root + sep) || full.startsWith(libraries + sep)) && !sensitivePath(full)
  }
  const read = (file: string) => (inside(file) ? sys.readFile(file) : undefined)
  const exists = (file: string) => inside(file) && sys.fileExists(file)

  const load = (file: string): Project | undefined => {
    const config = findConfigFile(dirname(file), sys.fileExists, "tsconfig.json")
    if (!config || !inside(config)) return undefined
    if (projects.has(config)) return projects.get(config)
    const raw = readConfigFile(config, read)
    if (raw.error) {
      projects.set(config, undefined)
      return undefined
    }
    const parsed = parseJsonConfigFileContent(raw.config, { ...sys, readFile: read, fileExists: exists }, dirname(config))
    const names = new Set(parsed.fileNames.filter(inside))
    let deadline = Number.POSITIVE_INFINITY
    const service = createLanguageService({
      getCompilationSettings: () => ({ ...parsed.options, noEmit: true }),
      getScriptFileNames: () => [...names],
      getScriptVersion: (name) => {
        try {
          return String(statSync(name).mtimeMs)
        } catch {
          return "0"
        }
      },
      getScriptSnapshot: (name) => {
        const text = read(name)
        return text === undefined ? undefined : { getText: (start, end) => text.slice(start, end), getLength: () => text.length, getChangeRange: () => undefined }
      },
      getCurrentDirectory: () => dirname(config),
      getDefaultLibFileName: (settings) => getDefaultLibFilePath(settings),
      fileExists: exists,
      readFile: read,
      directoryExists: (path) => inside(path) && sys.directoryExists(path),
      getDirectories: (path) => (inside(path) ? sys.getDirectories(path) : []),
      readDirectory: (path, extensions, exclude, include, depth) =>
        inside(path) ? sys.readDirectory(path, extensions, exclude, include, depth) : [],
      realpath: (path) => (inside(path) ? (sys.realpath?.(path) ?? path) : path),
      useCaseSensitiveFileNames: () => sys.useCaseSensitiveFileNames,
      getCancellationToken: () => ({
        isCancellationRequested: () => Date.now() > deadline,
        throwIfCancellationRequested() {
          if (Date.now() > deadline) throw new OperationCanceledException()
        },
      }),
    })
    const project = { service, names, arm: (limit: number) => void (deadline = limit) }
    projects.set(config, project)
    return project
  }

  return {
    durations,
    /** Type errors of `file`, or undefined when there is no project for it, it is outside the root, or the check ran out of time. */
    async diagnostics(file: string): Promise<Diagnostic[] | undefined> {
      const full = resolve(root, file)
      if (!inside(full)) return undefined
      const project = load(full)
      if (!project) return undefined
      project.names.add(full)
      const started = performance.now()
      project.arm(Date.now() + timeout)
      try {
        return project.service.getSemanticDiagnostics(full).flatMap(convert)
      } catch (error) {
        if (error instanceof OperationCanceledException) return undefined
        throw error
      } finally {
        project.arm(Number.POSITIVE_INFINITY)
        durations.push(performance.now() - started)
        if (durations.length > 200) durations.shift()
      }
    },
    dispose() {
      for (const project of projects.values()) project?.service.dispose()
      projects.clear()
    },
  }
}
