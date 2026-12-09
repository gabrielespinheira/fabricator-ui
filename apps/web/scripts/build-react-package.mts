import { cp, mkdir, rename, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { REACT_PACKAGE_COMPONENTS } from "@fabricator-ui/setup"
import ts from "@typescript/typescript6"

import manifest from "../../../packages/react/package.json" with { type: "json" }
import { readPackageRegistryFiles } from "./package-registry-files"
import { buildPackageStyles } from "./package-styles"
import { transformPackageSource } from "./react-package-source"

const web = path.resolve(import.meta.dirname, "..")
const repo = path.resolve(web, "../..")
const registry = path.join(web, "public/r/styles/icons-fabricator/base")
const packageRoot = path.join(repo, "packages/react")
const staged = path.join(packageRoot, ".dist-react-package")
const source = path.join(staged, "src")
const output = path.join(staged, "out")

function emitTypeScript(entries: string[]) {
  const program = ts.createProgram(entries, {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    jsx: ts.JsxEmit.ReactJSX,
    declaration: true,
    rootDir: source,
    outDir: output,
    strict: true,
    skipLibCheck: true,
    verbatimModuleSyntax: true,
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

await rm(staged, { recursive: true, force: true })
try {
  const files = await readPackageRegistryFiles(
    registry,
    "registry/base-fabricator/",
    [...REACT_PACKAGE_COMPONENTS, "index"]
  )
  const names = new Set(files.keys())
  const candidates = new Set<string>()
  const entries: string[] = []
  const usedDependencies = new Set<string>()
  const declaredDependencies = Object.keys(manifest.dependencies)
  for (const [filename, value] of files) {
    const transformed = transformPackageSource(filename, value, names)
    for (const dependency of transformed.dependencies) {
      if (Object.hasOwn(manifest.peerDependencies, dependency)) continue
      if (!declaredDependencies.includes(dependency))
        throw new Error(`Undeclared dependency ${dependency} in ${filename}`)
      usedDependencies.add(dependency)
    }
    transformed.candidates.forEach((candidate) => candidates.add(candidate))
    const entry = path.join(source, filename)
    await mkdir(path.dirname(entry), { recursive: true })
    await writeFile(entry, transformed.content)
    entries.push(entry)
  }
  for (const dependency of declaredDependencies) {
    if (!usedDependencies.has(dependency))
      throw new Error(`Unused dependency ${dependency}`)
  }
  const exports = Object.keys(manifest.exports)
    .filter((name) => name !== "./styles.css")
    .sort()
  if (
    exports.join() !==
    REACT_PACKAGE_COMPONENTS.map((name) => `./${name}`)
      .sort()
      .join()
  ) {
    throw new Error("React package exports and supported components differ")
  }
  emitTypeScript(entries)
  await writeFile(
    path.join(output, "styles.css"),
    await buildPackageStyles([...candidates].sort())
  )
  for (const notice of ["LICENSE.md", "NOTICE.md"])
    await cp(path.join(repo, notice), path.join(output, notice))
  const dist = path.join(packageRoot, "dist")
  await rm(dist, { recursive: true, force: true })
  await rename(output, dist)
  console.log(`Built ${manifest.name} (${exports.length} components)`)
} finally {
  await rm(staged, { recursive: true, force: true })
}
