import { expect, test } from "bun:test"
import { syntax } from "./syntax"
import { createSymbolIndex } from "./symbols"
import { createRelationshipIndex } from "./relations"
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"

test("real grammars find multilingual declarations/imports and ignore comments and string lookalikes", async () => {
  const cases = [
    {
      file: "source.py",
      text: '# class Fake:\nfrom .dep import value\nclass Runner:\n    def run(self): return "def fake():"\n',
      language: "python",
      names: ["Runner", "run"],
      module: ".dep",
    },
    {
      file: "source.go",
      text: 'package source\nimport "fmt"\n// func Fake() {}\nfunc Run() {}\nfunc Δοκιμή() {}\n',
      language: "go",
      names: ["Run", "Δοκιμή"],
      module: "fmt",
    },
    {
      file: "source.rs",
      text: "// pub fn fake() {}\nmod dep;\npub fn run() {}\nstruct Runner {}\n",
      language: "rust",
      names: ["dep", "run", "Runner"],
      module: "dep",
    },
    {
      file: "Runner.java",
      text: 'package app;\nimport app.Dep;\npublic class Runner { @Note("public") private void hidden() {} public void run() {} }',
      language: "java",
      names: ["Runner", "hidden", "run"],
      module: "app.Dep",
    },
  ]
  for (const sample of cases) {
    const facts = await syntax(sample.file, sample.text)
    expect(facts.language).toBe(sample.language)
    expect(facts.syntaxErrors).toBe(false)
    expect(facts.symbols.map((entry) => entry.name)).toEqual(sample.names)
    expect(facts.imports[0].module).toBe(sample.module)
    if (sample.language === "go") expect(facts.symbols[1].exported).toBe(true)
    if (sample.language === "java") expect(facts.symbols.find((entry) => entry.name === "hidden")?.exported).toBe(false)
    if (sample.language === "python") expect(facts.symbols[0].exported).toBeNull()
  }
  expect((await syntax("broken.py", "def broken(:\n")).syntaxErrors).toBe(true)
  await expect(syntax("other.txt", "anything")).rejects.toThrow("support")
})

test("symbols and relations check current canonical permissions on cached reads and exclude credential source", async () => {
  const root = await mkdtemp(join(tmpdir(), "rlzx-syntax-permission-"))
  try {
    await writeFile(join(root, "dep.ts"), "export const ready = true\n")
    await writeFile(join(root, "source.ts"), 'import {ready} from "./dep"\nexport function run() { return ready }\n')
    await symlink(join(root, "source.ts"), join(root, "alias.ts"))
    const symbols = createSymbolIndex(root)
    const relations = createRelationshipIndex(root)
    const reads: string[] = []
    const allow = async (files: readonly string[]) => {
      reads.push(...files)
    }
    await symbols("alias.ts", 0, 60, undefined, allow)
    expect((await symbols("source.ts", 0, 60, undefined, allow)).cacheHit).toBe(true)
    expect(reads).toEqual([join(root, "source.ts"), join(root, "source.ts")])
    await relations("source.ts", ["dep.ts"], 0, 60, undefined, allow)
    const deny = async () => {
      throw new Error("read denied")
    }
    await expect(symbols("source.ts", 0, 60, undefined, deny)).rejects.toThrow("denied")
    await expect(relations("source.ts", ["dep.ts"], 0, 60, undefined, deny)).rejects.toThrow("denied")
    await writeFile(join(root, "secret.ts"), 'export const key = "ccsk-abcdefghijklmnop"\n')
    await expect(symbols("secret.ts")).rejects.toThrow("credential")
    await expect(relations("secret.ts", [])).rejects.toThrow("credential")
    await writeFile(join(root, "source.py"), "open('must-not-run', 'w').write('executed')\ndef real(): return 1\n")
    expect((await symbols("source.py")).symbols.map((entry) => entry.name)).toEqual(["real"])
    expect(await Bun.file(join(root, "must-not-run")).exists()).toBe(false)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
