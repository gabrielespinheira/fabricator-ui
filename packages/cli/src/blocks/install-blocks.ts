// Writes blocks into an app with everything they import, for `create`, `init`
// and `add`. A package app imports components from the package; a copy-in app
// through its aliases, once the registry has copied them.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import type { Framework } from "@fabricator-ui/setup"

import nativePackage from "../../../react-native/package.json" with { type: "json" }
import reactPackage from "../../../react/package.json" with { type: "json" }
import cliPackage from "../../package.json" with { type: "json" }
import { hasPackageExport } from "../setup/package-install"
import { nativePackageDependencies } from "../setup/package-native"
import { readComponentsJson } from "../utils/config"
import { importedPackages } from "../utils/imports"
import { THEMED_ICONS } from "../utils/names"
import { isReactNativeProject, readPackageJson } from "../utils/native"
import { getAppPackages } from "../utils/package-scope"
import { getUiPackageDir } from "../utils/workspace"
import {
  type BlockImports,
  type BlockItem,
  fetchBlock,
  getBlockRoute,
  getSourceImports,
  toBlockFiles,
} from "./block-files"
import type { BlockPage } from "./block-routes"

/** The folder an app keeps its source in: what `@/` points at. */
export function getSourceRoot(appDir: string, framework?: Framework) {
  if (framework === "react-router") return "app"
  if (framework === "laravel") return "resources/js"
  return existsSync(path.join(appDir, "src")) ? "src" : ""
}

export function getBlockImports(appDir: string): BlockImports {
  const config = readComponentsJson(appDir)
  if (config.exists && "config" in config)
    return getSourceImports(config.config)
  const names = getAppPackages(appDir)
  return {
    kind: "package",
    packageName: isReactNativeProject(readPackageJson(appDir))
      ? names.reactNative
      : names.react,
  }
}

/**
 * A package app's blocks draw the theme's icon style, unless the icons it has
 * are from before 0.14 and can't. Icons not installed yet come at this version.
 */
export function getPackageIcons(appDir: string) {
  const { icons, iconsReactNative } = getAppPackages(appDir)
  const name = isReactNativeProject(readPackageJson(appDir))
    ? iconsReactNative
    : icons
  return hasPackageExport(appDir, name, "./themed") === false
    ? "fabricator"
    : THEMED_ICONS
}

/** The registry items a copy-in app needs before its blocks can import them. */
export async function getBlockItems(
  baseUrl: string,
  names: readonly string[],
  isNative: boolean
) {
  const items = await Promise.all(
    names.map((name) => fetchBlock(baseUrl, name, { isNative }))
  )
  return [...new Set(items.flatMap((item) => item.registryDependencies ?? []))]
}

const TESTED_VERSIONS: Record<string, string> = {
  ...nativePackage.devDependencies,
  ...nativePackage.dependencies,
  ...reactPackage.dependencies,
}

function getVersion(name: string, appDir: string) {
  const ui = getUiPackageDir(appDir)
  const shared = ui && readPackageJson(ui)?.dependencies?.[name]
  if (shared) return shared
  if (/^@(?:fabricator-ui|fab-js)\//.test(name)) return cliPackage.version
  const tested = TESTED_VERSIONS[name]
  return tested && !tested.startsWith("workspace:") ? tested : "latest"
}

/** What `sources` import that the app doesn't declare yet, at tested versions. */
export function getMissingDependencies(appDir: string, sources: string[]) {
  const pkg = readPackageJson(appDir)
  const declared = { ...pkg?.dependencies, ...pkg?.devDependencies }
  const isNative = isReactNativeProject(pkg)
  const names = new Set(
    sources.flatMap((source) => [...importedPackages(source)])
  )
  const packageName = getAppPackages(appDir).reactNative
  // The native modules behind the components: optional peers of the package.
  const subpaths = sources.flatMap((source) =>
    [...source.matchAll(/from ["']([^"']+)["']/g)].flatMap(([, module = ""]) =>
      module.startsWith(`${packageName}/`)
        ? [`.${module.slice(packageName.length)}`]
        : []
    )
  )
  const peers =
    isNative && subpaths.length > 0 ? nativePackageDependencies(subpaths) : {}
  const wanted = {
    ...peers,
    ...Object.fromEntries(
      [...names].map((name) => [name, getVersion(name, appDir)])
    ),
  }
  return Object.fromEntries(
    Object.entries(wanted)
      .filter(([name]) => !declared[name])
      .sort(([a], [b]) => a.localeCompare(b))
  )
}

export function addDependencies(
  appDir: string,
  dependencies: Record<string, string>
) {
  if (Object.keys(dependencies).length === 0) return
  const file = path.join(appDir, "package.json")
  const manifest: { dependencies?: Record<string, string> } = JSON.parse(
    readFileSync(file, "utf8")
  )
  const next = Object.entries({ ...manifest.dependencies, ...dependencies })
  writeFileSync(
    file,
    `${JSON.stringify(
      {
        ...manifest,
        dependencies: Object.fromEntries(
          next.sort(([a], [b]) => a.localeCompare(b))
        ),
      },
      null,
      2
    )}\n`
  )
}

export type WrittenBlock = {
  name: string
  /** Undefined for a native block, whose item names no address. */
  page: BlockPage | undefined
  /** Where it is, relative to the app. */
  folder: string
  files: string[]
  dependencies: Record<string, string>
}

export type WriteOptions = {
  baseUrl: string
  framework: Framework | undefined
  /** Replace files the app already has. */
  force?: boolean | undefined
  /** Only says what it would write. */
  dryRun?: boolean | undefined
  /** Changes each file before it's written; undefined leaves it out. */
  transform?: (file: { path: string; content: string }) => string | undefined
}

/** Writes one block to blocks/<name>/. Files already there stay, unless forced. */
export async function writeBlock(
  appDir: string,
  name: string,
  { baseUrl, framework, force, dryRun, transform }: WriteOptions
): Promise<WrittenBlock> {
  const isNative = isReactNativeProject(readPackageJson(appDir))
  const imports = getBlockImports(appDir)
  const item: BlockItem = await fetchBlock(baseUrl, name, {
    isNative,
    iconLibrary:
      imports.kind === "source" ? imports.iconLibrary : getPackageIcons(appDir),
  })
  const folder = path.posix.join(
    getSourceRoot(appDir, framework),
    "blocks",
    name
  )
  const files = toBlockFiles(item, imports).flatMap((file) => {
    const content = transform ? transform(file) : file.content
    return content === undefined
      ? []
      : [{ path: path.posix.join(folder, file.path), content }]
  })
  for (const file of files) {
    const target = path.join(appDir, file.path)
    if (dryRun || (existsSync(target) && !force)) continue
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, file.content)
  }
  const route = getBlockRoute(item)
  return {
    name,
    folder,
    page: route ? { route, file: `${folder}/page.tsx` } : undefined,
    files: files.map((file) => file.path),
    dependencies: getMissingDependencies(
      appDir,
      files.map((file) => file.content)
    ),
  }
}
