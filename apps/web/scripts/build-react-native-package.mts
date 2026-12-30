// Builds @fabricator-ui/react-native from the native registry: every
// component, hook and library item, as source Metro compiles, with Uniwind
// CSS. Writes the manifest's exports and dependencies. Packages with native
// code become optional peers, so an app links only the modules its imports
// need; `fabricator.peers` lists them per export for the CLI. The AI SDK is an
// optional peer too (`OPTIONAL_PEERS`).

import { existsSync, readFileSync } from "node:fs"
import { cp, mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"

import { toNativeStylesheet } from "@/registry/fabricator/native-theme"

import manifest from "../../../packages/react-native/package.json" with { type: "json" }
import {
  isSharedEngine,
  OPTIONAL_PEERS,
  readPackageCatalog,
  toPackageName,
  toPackageSubpaths,
} from "./package-catalog"
import { readPackageRegistryFiles } from "./package-registry-files"
import { transformPackageSource } from "./react-package-source"

const web = path.resolve(import.meta.dirname, "..")
const repo = path.resolve(web, "../..")
const registry = path.join(web, "public/r/native-themed")
const packageRoot = path.join(repo, "packages/react-native")
/** A source of newly used dependencies that the package does not install yet. */
const testedApp = path.join(repo, "demos/react-native")
/** Our own packages with native code. */
const NATIVE_WORKSPACE = new Set([
  "@fabricator-ui/editor-native",
  "@fabricator-ui/sweep-native",
])
const WORKSPACE = new Set([
  "@fabricator-ui/code-editor-native",
  "@fabricator-ui/icons-react-native",
  ...NATIVE_WORKSPACE,
])
/** Peers every app installs: the React Native runtime the components are built on. */
const REQUIRED_PEERS = new Set(
  Object.keys(manifest.peerDependencies).filter(
    (name) =>
      !(
        manifest.peerDependenciesMeta as
          Record<string, { optional?: boolean }> | undefined
      )?.[name]?.optional
  )
)

function findInstalled(name: string) {
  for (const root of [packageRoot, testedApp, web]) {
    const require = createRequire(path.join(root, "package.json"))
    for (const directory of require.resolve.paths(name) ?? []) {
      const folder = path.join(directory, name)
      if (existsSync(path.join(folder, "package.json"))) return folder
    }
  }
  throw new Error(
    `${name} is imported by a packaged native item but could not be resolved from packages/react-native, demos/react-native, or apps/web`
  )
}

function version(name: string) {
  if (WORKSPACE.has(name)) return "workspace:*"
  return JSON.parse(
    readFileSync(path.join(findInstalled(name), "package.json"), "utf8")
  ).version as string
}

/** Native code means a rebuild of the app binary: iOS or Android sources, or an Expo module. */
function hasNativeCode(name: string) {
  if (NATIVE_WORKSPACE.has(name)) return true
  if (WORKSPACE.has(name)) return false
  const folder = findInstalled(name)
  return ["ios", "android", "expo-module.config.json"].some((entry) =>
    existsSync(path.join(folder, entry))
  )
}

/**
 * The type packages an item installs with its source (`@types/d3-shape`). The
 * package ships TypeScript, which an app's own type check reads.
 */
function getTypePackages(name: string) {
  const item: { dependencies?: string[] } = JSON.parse(
    readFileSync(path.join(registry, `${name}.json`), "utf8")
  )
  return (item.dependencies ?? [])
    .filter((dependency) => dependency.startsWith("@types/"))
    .map((dependency) => dependency.replace(/@[^@/]+$/, ""))
}

const catalog = await readPackageCatalog(registry)
const files = await readPackageRegistryFiles(
  registry,
  "registry/native/",
  catalog
)
const subpaths = toPackageSubpaths(files.keys())
const paths = new Set(files.keys())
const staging = await mkdtemp(path.join(packageRoot, ".dist-native-"))
try {
  const imports = new Map<string, { files: string[]; packages: string[] }>()
  const used = new Set(catalog.flatMap(getTypePackages))
  for (const [filename, source] of files) {
    const { content, dependencies } = transformPackageSource(
      filename,
      source,
      paths,
      "native"
    )
    const local = [
      ...content.matchAll(/(?:from|import)\s+["'](\.{1,2}\/[^"']+)["']/g),
    ].flatMap(([, target = ""]) => {
      const resolved = path.posix.join(path.posix.dirname(filename), target)
      return [".tsx", ".ts"]
        .map((extension) => `${resolved}${extension}`)
        .filter((candidate) => paths.has(candidate))
    })
    const packages = dependencies.map(toPackageName)
    packages.forEach((name) => used.add(name))
    imports.set(filename, { files: local, packages })
    const target = path.join(staging, filename)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, content)
  }

  const dependencies: Record<string, string> = {}
  const optionalPeers: Record<string, string> = {}
  for (const name of [...used].sort()) {
    if (REQUIRED_PEERS.has(name)) continue
    if (OPTIONAL_PEERS.has(name) || hasNativeCode(name))
      optionalPeers[name] = version(name)
    else
      dependencies[name] = `${isSharedEngine(name) ? "^" : ""}${version(name)}`
  }

  // Each export's optional peers, through every file it imports.
  function closure(filename: string, seen = new Set<string>()) {
    if (seen.has(filename)) return seen
    seen.add(filename)
    for (const next of imports.get(filename)?.files ?? []) closure(next, seen)
    return seen
  }
  const peers: Record<string, string[]> = {}
  for (const [subpath, filename] of subpaths) {
    const needed = new Set<string>()
    for (const file of closure(filename))
      for (const name of imports.get(file)?.packages ?? [])
        if (name in optionalPeers) needed.add(name)
    if (needed.size) peers[subpath] = [...needed].sort()
  }

  await writeFile(
    path.join(staging, "styles.css"),
    `@source "./";\n\n${toNativeStylesheet()}`
  )
  for (const notice of ["LICENSE.md", "NOTICE.md"]) {
    await cp(path.join(repo, notice), path.join(staging, notice))
  }

  const requiredPeers = Object.fromEntries(
    Object.entries(manifest.peerDependencies).filter(([name]) =>
      REQUIRED_PEERS.has(name)
    )
  )
  const requiredTested = Object.fromEntries(
    Object.entries(manifest.devDependencies).filter(([name]) =>
      REQUIRED_PEERS.has(name)
    )
  )
  const nextManifest = {
    ...manifest,
    exports: {
      ...Object.fromEntries(
        [...subpaths]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([subpath, filename]) => [subpath, `./dist/${filename}`])
      ),
      "./styles.css": "./dist/styles.css",
    },
    dependencies,
    peerDependencies: {
      ...requiredPeers,
      ...Object.fromEntries(
        Object.entries(optionalPeers).map(([name, tested]) => [
          name,
          tested.startsWith("workspace:")
            ? tested
            : `${OPTIONAL_PEERS.has(name) ? "^" : ">="}${tested}`,
        ])
      ),
    },
    peerDependenciesMeta: Object.fromEntries(
      Object.keys(optionalPeers).map((name) => [name, { optional: true }])
    ),
    // The tested versions: required peers first, then the optional ones.
    devDependencies: { ...requiredTested, ...optionalPeers },
    fabricator: { peers },
  }
  await writeFile(
    path.join(packageRoot, "package.json"),
    `${JSON.stringify(nextManifest, null, 2)}\n`
  )

  const dist = path.join(packageRoot, "dist")
  await rm(dist, { recursive: true, force: true })
  await rename(staging, dist)
  console.log(
    `Built ${manifest.name}: ${catalog.length} items, ${subpaths.size} exports, ${Object.keys(optionalPeers).length} optional peers`
  )
} finally {
  await rm(staging, { recursive: true, force: true })
}
