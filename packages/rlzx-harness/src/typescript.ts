import {
  createSourceFile,
  forEachChild,
  isClassDeclaration,
  isEnumDeclaration,
  isExportDeclaration,
  isFunctionDeclaration,
  isImportDeclaration,
  isInterfaceDeclaration,
  isNamedExports,
  isTypeAliasDeclaration,
  isVariableStatement,
  ScriptKind,
  ScriptTarget,
  SyntaxKind,
} from "typescript"
import { extname } from "node:path"
import type { Facts } from "./syntax"

/** Existing selected-file compiler parser, shared with the repository map. */
export function typescriptFacts(file: string, text: string, language: string): Facts {
  const kind =
    extname(file) === ".tsx"
      ? ScriptKind.TSX
      : extname(file) === ".jsx"
        ? ScriptKind.JSX
        : language === "typescript"
          ? ScriptKind.TS
          : ScriptKind.JS
  const source = createSourceFile(file, text, ScriptTarget.Latest, true, kind)
  const symbols: Facts["symbols"][number][] = []
  const imports: Facts["imports"][number][] = []
  const exports: Facts["exports"][number][] = []
  const line = (start: number) => source.getLineAndCharacterOfPosition(start).line + 1
  const exposed = (node: { modifiers?: readonly { kind: SyntaxKind }[] }) =>
    node.modifiers?.some((modifier) => modifier.kind === SyntaxKind.ExportKeyword) ?? false
  forEachChild(source, (node) => {
    const start = line(node.getStart(source))
    if (isImportDeclaration(node)) {
      const clause = node.importClause
      const names = clause?.name ? [clause.name.text] : []
      if (clause?.namedBindings) {
        if ("name" in clause.namedBindings) names.push(clause.namedBindings.name.text)
        else names.push(...clause.namedBindings.elements.map((entry) => entry.name.text))
      }
      imports.push({ module: node.moduleSpecifier.getText(source).slice(1, -1), names, line: start })
    }
    if (isExportDeclaration(node))
      exports.push({
        ...(node.moduleSpecifier ? { module: node.moduleSpecifier.getText(source).slice(1, -1) } : {}),
        names:
          node.exportClause && isNamedExports(node.exportClause)
            ? node.exportClause.elements.map((entry) => entry.name.text)
            : [],
        line: start,
      })
    if (isFunctionDeclaration(node) && node.name)
      symbols.push({ name: node.name.text, kind: "function", line: start, exported: exposed(node) })
    if (isClassDeclaration(node) && node.name)
      symbols.push({ name: node.name.text, kind: "class", line: start, exported: exposed(node) })
    if (isInterfaceDeclaration(node))
      symbols.push({ name: node.name.text, kind: "interface", line: start, exported: exposed(node) })
    if (isTypeAliasDeclaration(node))
      symbols.push({ name: node.name.text, kind: "type", line: start, exported: exposed(node) })
    if (isEnumDeclaration(node))
      symbols.push({ name: node.name.text, kind: "enum", line: start, exported: exposed(node) })
    if (isVariableStatement(node))
      symbols.push(
        ...node.declarationList.declarations.flatMap((declaration) =>
          declaration.name.kind === SyntaxKind.Identifier
            ? [{ name: declaration.name.getText(source), kind: "variable", line: start, exported: exposed(node) }]
            : [],
        ),
      )
  })
  return { language, parser: "TypeScript syntax tree", syntaxErrors: null, truncated: false, symbols, imports, exports }
}
