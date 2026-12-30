// Builds @fabricator-ui/theme from the foundation modules in
// registry/fabricator: the theme API (theme.ts), the native theme
// (native-theme.ts) and the typefaces (package-fonts.ts), with every module
// they import, as typed ESM. The modules stay pure: an import of React, the DOM,
// a package or the website fails the build. The code font and the handwriting of
// a hand-drawn Canvas ship here too, for projects that own their components: a
// stylesheet each for the web and the static cuts React Native takes.

import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import ts from "@typescript/typescript6"

import manifest from "../../../packages/theme/package.json" with { type: "json" }
import {
  CODE_FONT_STACK,
  getCodeFontFaces,
  getHandFontFace,
} from "../registry/fabricator/package-fonts"
import { copyCodeFonts, copyHandFonts } from "./code-font-files"

const webRoot = path.resolve(import.meta.dirname, "..")
const repo = path.resolve(webRoot, "../..")
const fabricator = path.join(webRoot, "registry/fabricator")
const packageRoot = path.join(repo, "packages/theme")
const staged = path.join(packageRoot, ".dist-theme-package")
const source = path.join(staged, "src")
const output = path.join(staged, "out")

/** Subpath → module in registry/fabricator. */
const ENTRIES = {
  ".": "theme.ts",
  "./native": "native-theme.ts",
  "./fonts": "package-fonts.ts",
} as const

/** Loads the code font and draws `font-mono` in it. An unlayered `--font-mono` wins. */
const CODE_FONT_STYLES = "code-font.css"

/** Loads the handwriting; a hand-drawn Canvas names it. */
const HAND_FONT_STYLES = "hand-font.css"

const LOCAL = "@/registry/fabricator/"
const LOCAL_SPECIFIER = /(["'])@\/registry\/fabricator\/([^"']+)\1/g

/** A module's imports, each checked: only other foundation modules. */
function readImports(filename: string, content: string) {
  const imports: string[] = []
  for (const { fileName: specifier } of ts.preProcessFile(content, true, true)
    .importedFiles) {
    if (!specifier.startsWith(LOCAL))
      throw new Error(
        `${path.relative(webRoot, filename)} imports ${specifier}. @fabricator-ui/theme takes only modules in registry/fabricator, so the theme stays free of React, the DOM and packages.`
      )
    imports.push(path.join(fabricator, `${specifier.slice(LOCAL.length)}.ts`))
  }
  return imports
}

/** Every module the entries reach, by absolute path. */
async function readClosure() {
  const files = new Map<string, string>()
  const queue = Object.values(ENTRIES).map((entry) =>
    path.join(fabricator, entry)
  )
  while (queue.length > 0) {
    const filename = queue.pop()!
    if (files.has(filename)) continue
    const content = await readFile(filename, "utf8")
    files.set(filename, content)
    queue.push(...readImports(filename, content))
  }
  return files
}

/** `@/registry/fabricator/x` → `./x.js`, relative to the importing module. */
function toRelativeImports(filename: string, content: string) {
  return content.replace(LOCAL_SPECIFIER, (_, quote, module: string) => {
    let relative = path.relative(
      path.dirname(filename),
      path.join(fabricator, module)
    )
    if (!relative.startsWith(".")) relative = `./${relative}`
    return `${quote}${relative}.js${quote}`
  })
}

function emitTypeScript(entries: string[]) {
  const program = ts.createProgram(entries, {
    target: ts.ScriptTarget.ES2022,
    // No DOM: the theme runs anywhere, React Native and servers included.
    lib: ["lib.es2023.d.ts"],
    types: [],
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    declaration: true,
    rootDir: source,
    outDir: output,
    strict: true,
    skipLibCheck: true,
    verbatimModuleSyntax: true,
    noEmitOnError: true,
  })
  const result = program.emit()
  const diagnostics = [
    ...ts.getPreEmitDiagnostics(program),
    ...result.diagnostics,
  ]
  if (result.emitSkipped || diagnostics.length > 0) {
    throw new Error(
      ts.formatDiagnosticsWithColorAndContext(diagnostics, {
        getCanonicalFileName: (name) => name,
        getCurrentDirectory: () => repo,
        getNewLine: () => "\n",
      })
    )
  }
}

await rm(staged, { recursive: true, force: true })
try {
  const files = await readClosure()
  const entries: string[] = []
  for (const [filename, content] of files) {
    const target = path.join(source, path.relative(fabricator, filename))
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, toRelativeImports(filename, content))
    entries.push(target)
  }
  // The one web API the theme uses, which browsers, Node, Bun and React Native
  // all have. Declared here so the check still rejects the rest of the DOM.
  const globals = path.join(source, "globals.d.ts")
  await writeFile(
    globals,
    [
      "declare class URLSearchParams {",
      "  constructor(init?: string | Record<string, string>)",
      "  get(name: string): string | null",
      "  set(name: string, value: string): void",
      "  has(name: string): boolean",
      "  [Symbol.iterator](): IterableIterator<[string, string]>",
      "  toString(): string",
      "}",
      "",
    ].join("\n")
  )
  entries.push(globals)
  // NodeNext reads the module format from the nearest package.json.
  await writeFile(
    path.join(staged, "package.json"),
    JSON.stringify({ type: "module" })
  )
  emitTypeScript(entries)
  for (const notice of ["LICENSE.md", "NOTICE.md"])
    await writeFile(
      path.join(output, notice),
      await readFile(path.join(repo, notice))
    )

  await copyCodeFonts(path.join(output, "fonts"), "all")
  await writeFile(
    path.join(output, CODE_FONT_STYLES),
    `${getCodeFontFaces("./fonts")}\n@layer base{:root{--font-mono:${CODE_FONT_STACK}}}\n`
  )

  await copyHandFonts(path.join(output, "fonts"), "all")
  await writeFile(
    path.join(output, HAND_FONT_STYLES),
    `${getHandFontFace("./fonts")}\n`
  )

  const modules = Object.fromEntries(
    Object.entries(ENTRIES).map(([subpath, entry]) => {
      const built = entry.replace(/\.ts$/, "")
      return [
        subpath,
        { types: `./dist/${built}.d.ts`, default: `./dist/${built}.js` },
      ]
    })
  )
  const exports = {
    ...modules,
    [`./${CODE_FONT_STYLES}`]: `./dist/${CODE_FONT_STYLES}`,
    [`./${HAND_FONT_STYLES}`]: `./dist/${HAND_FONT_STYLES}`,
    "./fonts/*": "./dist/fonts/*",
  }
  await writeFile(
    path.join(packageRoot, "package.json"),
    `${JSON.stringify({ ...manifest, exports }, null, 2)}\n`
  )
  const dist = path.join(packageRoot, "dist")
  await rm(dist, { recursive: true, force: true })
  await rename(output, dist)
  console.log(
    `Built ${manifest.name}: ${files.size} modules, ${Object.keys(exports).length} exports`
  )
} finally {
  await rm(staged, { recursive: true, force: true })
}
