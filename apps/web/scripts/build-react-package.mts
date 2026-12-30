// Builds @fabricator-ui/react from the Fabricator Icons registry payloads:
// every component, hook and library item, as typed ESM with one stylesheet
// per source file. Writes the manifest's exports, dependencies and optional
// peers, so a new or changed registry item reaches the package with
// `bun run react:build`.

import { existsSync, readFileSync } from "node:fs"
import { cp, mkdir, rename, rm, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"
import ts from "@typescript/typescript6"

import manifest from "../../../packages/react/package.json" with { type: "json" }
import web from "../package.json" with { type: "json" }
import {
  getCodeFontFaces,
  getHandFontFace,
} from "../registry/fabricator/package-fonts"
import { copyCodeFonts, copyHandFonts } from "./code-font-files"
import { getPageBase } from "./html-package/page-css"
import {
  isSharedEngine,
  OPTIONAL_PEERS,
  readPackageCatalog,
  toPackageName,
  toPackageSubpaths,
} from "./package-catalog"
import {
  findUnprefixedClasses,
  formatUnprefixedClasses,
} from "./package-class-check"
import { readPackageRegistryFiles } from "./package-registry-files"
import {
  buildPackageStylesheets,
  buildPackageTailwindTheme,
  CSS_LAYER_ORDER,
  renderCss,
} from "./package-styles"
import { transformPackageSource } from "./react-package-source"

const webRoot = path.resolve(import.meta.dirname, "..")
const repo = path.resolve(webRoot, "../..")
const registry = path.join(webRoot, "public/r/styles/icons-themed/base")
const packageRoot = path.join(repo, "packages/react")
const staged = path.join(packageRoot, ".dist-react-package")
const source = path.join(staged, "src")
const output = path.join(staged, "out")
const BASE_STYLES = "styles.css"
const TAILWIND_THEME = "tailwind.css"
// An app's page base (body font, colours, borders), for apps without their own.
const PAGE_BASE = "base.css"
const ICONS = "@fabricator-ui/icons"
const THEME = "@fabricator-ui/theme"
/** Peers every app installs: React. The optional ones are written below. */
const REQUIRED_PEERS = Object.fromEntries(
  Object.entries(manifest.peerDependencies).filter(
    ([name]) => !OPTIONAL_PEERS.has(name)
  )
)
const VERSIONS: Record<string, string> = {
  ...web.devDependencies,
  ...web.dependencies,
}

function emitTypeScript(entries: string[]) {
  const program = ts.createProgram(entries, {
    target: ts.ScriptTarget.ES2022,
    lib: ["lib.es2023.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
    module: ts.ModuleKind.NodeNext,
    jsx: ts.JsxEmit.ReactJSX,
    declaration: true,
    rootDir: source,
    outDir: output,
    strict: true,
    skipLibCheck: true,
    verbatimModuleSyntax: true,
    noUncheckedSideEffectImports: false,
    noEmitOnError: true,
  })
  const result = program.emit()
  if (result.emitSkipped) {
    throw new Error(
      ts.formatDiagnosticsWithColorAndContext(result.diagnostics, {
        getCanonicalFileName: (name) => name,
        getCurrentDirectory: () => repo,
        getNewLine: () => "\n",
      })
    )
  }
}

/** Side-effect imports for a file's stylesheets, after its directives. */
function withStyles(filename: string, content: string, hasOwn: boolean) {
  const base = path.posix.relative(path.posix.dirname(filename), BASE_STYLES)
  const imports = [
    `import "${base.startsWith(".") ? base : `./${base}`}"`,
    ...(hasOwn
      ? [
          `import "./${path.posix.basename(filename).replace(/\.tsx?$/, ".css")}"`,
        ]
      : []),
  ]
  const directives =
    /^(?:\s*(?:\/\/[^\n]*|"[^"\n]*"|'[^'\n]*');?[ \t]*\n)*/.exec(
      content
    )?.[0] ?? ""
  return `${directives}${imports.join("\n")}\n${content.slice(directives.length)}`
}

/** The version the site builds with, pinned: the package ships what was tested. */
function dependencyVersion(name: string) {
  if (name === ICONS || name === THEME) return "workspace:*"
  if (!VERSIONS[name])
    throw new Error(
      `${name} is imported by a packaged item but missing from apps/web/package.json`
    )
  return installed(name)
}

function installed(name: string) {
  const require = createRequire(path.join(webRoot, "package.json"))
  for (const directory of require.resolve.paths(name) ?? []) {
    const filename = path.join(directory, name, "package.json")
    if (existsSync(filename))
      return JSON.parse(readFileSync(filename, "utf8")).version as string
  }
  throw new Error(`${name} is not installed in apps/web`)
}

await rm(staged, { recursive: true, force: true })
try {
  const catalog = await readPackageCatalog(registry)
  const files = await readPackageRegistryFiles(
    registry,
    "registry/base-fabricator/",
    [...catalog, "index"]
  )
  const subpaths = toPackageSubpaths(files.keys())
  const names = new Set(files.keys())
  const transformed = new Map<string, string>()
  const candidates = new Map<string, string[]>()
  const dependencies = new Set<string>()
  const optionalPeers = new Set<string>()
  for (const [filename, value] of files) {
    const result = transformPackageSource(filename, value, names)
    for (const dependency of result.dependencies) {
      const name = toPackageName(dependency)
      if (OPTIONAL_PEERS.has(name)) optionalPeers.add(name)
      else if (!(name in REQUIRED_PEERS)) dependencies.add(name)
    }
    transformed.set(filename, result.content)
    candidates.set(filename, result.candidates)
  }

  const unprefixed = await findUnprefixedClasses(transformed)
  if (unprefixed.size) throw new Error(formatUnprefixedClasses(unprefixed))

  const stylesheets = await buildPackageStylesheets(candidates)
  const entries: string[] = []
  for (const [filename, content] of transformed) {
    const stylesheet = stylesheets.files.get(filename)
    const entry = path.join(source, filename)
    await mkdir(path.dirname(entry), { recursive: true })
    await writeFile(
      entry,
      candidates.get(filename)?.length
        ? withStyles(filename, content, Boolean(stylesheet))
        : content
    )
    entries.push(entry)
  }
  emitTypeScript(entries)
  // The code font and the Canvas's handwriting travel with the styles: an app
  // has nothing to import, and a browser downloads one only when it's drawn.
  await writeFile(
    path.join(output, BASE_STYLES),
    `${stylesheets.base}\n${getCodeFontFaces("./fonts")}\n${getHandFontFace("./fonts")}\n`
  )
  await copyCodeFonts(path.join(output, "fonts"), "web")
  await copyHandFonts(path.join(output, "fonts"), "web")
  await writeFile(
    path.join(output, TAILWIND_THEME),
    await buildPackageTailwindTheme()
  )
  await writeFile(
    path.join(output, PAGE_BASE),
    `${CSS_LAYER_ORDER}\n${renderCss({ "@layer base": getPageBase() })}\n`
  )
  for (const [filename, stylesheet] of stylesheets.files)
    await writeFile(
      path.join(output, filename.replace(/\.tsx?$/, ".css")),
      stylesheet
    )
  for (const notice of ["LICENSE.md", "NOTICE.md"])
    await cp(path.join(repo, notice), path.join(output, notice))

  const exports: Record<string, unknown> = {}
  for (const [subpath, filename] of [...subpaths].sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    const built = filename.replace(/\.tsx?$/, "")
    exports[subpath] = {
      types: `./dist/${built}.d.ts`,
      default: `./dist/${built}.js`,
    }
  }
  exports[`./${BASE_STYLES}`] = `./dist/${BASE_STYLES}`
  exports[`./${TAILWIND_THEME}`] = `./dist/${TAILWIND_THEME}`
  exports[`./${PAGE_BASE}`] = `./dist/${PAGE_BASE}`
  const optional = [...optionalPeers].sort()
  const nextManifest = {
    ...manifest,
    exports,
    dependencies: Object.fromEntries(
      [...dependencies]
        .sort()
        .map((name) => [
          name,
          `${isSharedEngine(name) ? "^" : ""}${dependencyVersion(name)}`,
        ])
    ),
    peerDependencies: {
      ...REQUIRED_PEERS,
      ...Object.fromEntries(
        optional.map((name) => [name, `^${dependencyVersion(name)}`])
      ),
    },
    peerDependenciesMeta: Object.fromEntries(
      optional.map((name) => [name, { optional: true }])
    ),
  }
  await writeFile(
    path.join(packageRoot, "package.json"),
    `${JSON.stringify(nextManifest, null, 2)}\n`
  )

  const dist = path.join(packageRoot, "dist")
  await rm(dist, { recursive: true, force: true })
  await rename(output, dist)
  console.log(
    `Built ${manifest.name}: ${catalog.length} items, ${subpaths.size} exports, ${stylesheets.files.size} stylesheets in ${stylesheets.layers} layers`
  )
} finally {
  await rm(staged, { recursive: true, force: true })
}
