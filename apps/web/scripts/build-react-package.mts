// Builds @fabricator-ui/composite with one stylesheet or @fabricator-ui/react:
// every component, hook and library item, as typed ESM with one stylesheet
// per source file. Writes the manifest's exports and dependencies, so a new
// or changed registry item reaches the package with `bun run react:build`.

import { existsSync, readFileSync } from "node:fs"
import { cp, mkdir, rename, rm, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"
import ts from "@typescript/typescript6"

import { COMPOSITE_CSS } from "@/registry/fabricator/composite-theme"

import compositeManifest from "../../../packages/composite/package.json" with { type: "json" }
import reactManifest from "../../../packages/react/package.json" with { type: "json" }
import web from "../package.json" with { type: "json" }
import { getPageBase } from "./html-package/page-css"
import {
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
  buildPackageStyles,
  buildPackageStylesheets,
  buildPackageTailwindTheme,
  CSS_LAYER_ORDER,
  renderCss,
} from "./package-styles"
import { transformPackageSource } from "./react-package-source"

const webRoot = path.resolve(import.meta.dirname, "..")
const repo = path.resolve(webRoot, "../..")
const registry = path.join(webRoot, "public/r/styles/icons-fabricator/base")
const composite = Bun.argv.includes("--composite")
const manifest = composite ? compositeManifest : reactManifest
const packageRoot = path.join(
  repo,
  composite ? "packages/composite" : "packages/react"
)
const staged = path.join(packageRoot, ".dist-react-package")
const source = path.join(staged, "src")
const output = path.join(staged, "out")
const BASE_STYLES = "styles.css"
const TAILWIND_THEME = "tailwind.css"
// An app's page base (body font, colours, borders), for apps without their own.
const PAGE_BASE = "base.css"
const ICONS = "@fabricator-ui/icons"
const THEME = "@fabricator-ui/theme"
const PEERS = new Set(Object.keys(manifest.peerDependencies))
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
  // Composite ships separately. Its supporting files are private.
  const catalog = composite
    ? ["composite"]
    : (await readPackageCatalog(registry)).filter(
        (name) => name !== "composite"
      )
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
  for (const [filename, value] of files) {
    const result = transformPackageSource(filename, value, names)
    for (const dependency of result.dependencies)
      if (!PEERS.has(toPackageName(dependency)))
        dependencies.add(toPackageName(dependency))
    transformed.set(filename, result.content)
    candidates.set(filename, result.candidates)
  }

  const unprefixed = await findUnprefixedClasses(transformed)
  if (unprefixed.size) throw new Error(formatUnprefixedClasses(unprefixed))

  const stylesheets = composite
    ? null
    : await buildPackageStylesheets(candidates)
  const entries: string[] = []
  for (const [filename, content] of transformed) {
    const entry = path.join(source, filename)
    await mkdir(path.dirname(entry), { recursive: true })
    await writeFile(
      entry,
      stylesheets && candidates.get(filename)?.length
        ? withStyles(filename, content, stylesheets.files.has(filename))
        : content
    )
    entries.push(entry)
  }
  if (composite) {
    const declared = Object.keys(compositeManifest.dependencies)
    for (const dependency of dependencies) {
      if (!declared.includes(dependency))
        throw new Error(`Undeclared dependency ${dependency}`)
    }
    for (const dependency of declared) {
      if (!dependencies.has(dependency))
        throw new Error(`Unused dependency ${dependency}`)
    }
    if (
      Object.keys(compositeManifest.exports).sort().join() !== ".,./styles.css"
    )
      throw new Error("Composite must export only its root and stylesheet")
  }
  emitTypeScript(entries)
  if (stylesheets) {
    await writeFile(path.join(output, BASE_STYLES), stylesheets.base)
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
    const nextManifest = {
      ...manifest,
      exports,
      dependencies: Object.fromEntries(
        [...dependencies].sort().map((name) => [name, dependencyVersion(name)])
      ),
    }
    await writeFile(
      path.join(packageRoot, "package.json"),
      `${JSON.stringify(nextManifest, null, 2)}\n`
    )
  } else {
    // Surface and scroll masks read --spacing. Let the app's theme win.
    const all = [...new Set([...candidates.values()].flat())].sort()
    const css = await buildPackageStyles(all, {
      extraCss: {
        "@layer theme": {
          ":where(:root)": { "--spacing": "var(--fab-spacing, 0.25rem)" },
        },
        "@layer base": COMPOSITE_CSS,
      },
    })
    await writeFile(path.join(output, BASE_STYLES), css)
    // Strict consumers can import the stylesheet without a global *.css shim.
    await writeFile(path.join(output, "styles.css.d.ts"), "export {}\n")
  }
  for (const notice of ["LICENSE.md", "NOTICE.md"])
    await cp(path.join(repo, notice), path.join(output, notice))

  const dist = path.join(packageRoot, "dist")
  await rm(dist, { recursive: true, force: true })
  await rename(output, dist)
  console.log(
    stylesheets
      ? `Built ${manifest.name}: ${catalog.length} items, ${subpaths.size} exports, ${stylesheets.files.size} stylesheets in ${stylesheets.layers} layers`
      : `Built ${manifest.name}`
  )
} finally {
  await rm(staged, { recursive: true, force: true })
}
