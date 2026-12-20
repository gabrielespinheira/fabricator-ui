// `fabcli eject <component>`: one component's editable source in a
// package app, for when it needs to change. The registry serves the latest
// release, so the app's package must be that version. The source imports
// every other Fabricator part from the package, so only these files are local.
// The app's own imports stay as they are; eject lists the ones to change.

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import { devNull } from "node:os"
import path from "node:path"
import { toPackageImports, toScopedName } from "@fabricator-ui/setup"
import { Command } from "commander"
import { z } from "zod"

import cliPackage from "../../package.json" with { type: "json" }
import {
  findPackageStylesheet,
  getComponentPackage,
  getPackageOnlyDirectory,
  readComponentPackage,
  usesTailwind,
} from "../setup/package-install"
import { packageComponentsDir } from "../setup/package-shell"
import { detectFramework } from "../utils/frameworks"
import { highlight, logger } from "../utils/logger"
import { readPackageJson } from "../utils/native"
import { buildAddArgs, detectPackageManager } from "../utils/package-manager"
import { getAppPackages } from "../utils/package-scope"
import { runLogged } from "../utils/process"
import { DEFAULT_STYLE, fabricatorItemUrl, getBaseUrl } from "../utils/urls"
import { findWorkspaceRoot } from "../utils/workspace"
import { fail, resolveCwd } from "./shared"

export type EjectOptions = {
  cwd?: string
  force?: boolean
  dryRun?: boolean
}

const EJECTABLE = new Set(["registry:ui", "registry:component"])
const SOURCE_EXTENSIONS = /\.(?:[cm]?[jt]sx?)$/
const SKIPPED_DIRECTORIES = new Set([
  "node_modules",
  ".next",
  ".expo",
  ".turbo",
  "dist",
  "build",
  "out",
  "ios",
  "android",
])

const registryItem = z.object({
  type: z.string(),
  dependencies: z.array(z.string()).optional(),
  files: z.array(z.object({ path: z.string(), content: z.string() })),
})

/** Where the registry serves an item for this app's platform. */
export function getEjectUrl(baseUrl: string, name: string, isNative: boolean) {
  return isNative
    ? `${baseUrl}/r/fabricator/native/${name}.json`
    : fabricatorItemUrl(baseUrl, DEFAULT_STYLE, name)
}

/** An npm dependency's name, without its version: `cn@1.0.0` → `cn`. */
function dependencyName(spec: string) {
  const at = spec.lastIndexOf("@")
  return at > 0 ? spec.slice(0, at) : spec
}

/**
 * The npm packages a source file imports (`@base-ui/react/button` →
 * `@base-ui/react`). The registry item lists only what copy-in's `init`
 * doesn't install, and an isolated install (Bun or pnpm workspaces) hides the
 * component package's own dependencies from the app.
 */
export function importedPackages(source: string) {
  const names = new Set<string>()
  const specifiers = source.matchAll(
    /(?:\bfrom|^\s*import|\bimport\s*\()\s*["']([^"']+)["']/gm
  )
  for (const [, specifier = ""] of specifiers) {
    if (/^(?:[.~#/]|@\/|node:)/.test(specifier)) continue
    const parts = specifier.split("/")
    names.add(
      specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!
    )
  }
  return names
}

/** The files an item writes, flat in one folder, importing the rest from the package. */
export function toEjectedFiles(
  item: z.infer<typeof registryItem>,
  packageName: string,
  directory: string
) {
  const names = item.files.map((file) =>
    path.posix.basename(file.path).replace(/\.[^.]+$/, "")
  )
  const local = new Set(names)
  return item.files.map((file) => ({
    target: path.join(directory, path.posix.basename(file.path)),
    content: toPackageImports(file.content, packageName, local),
  }))
}

function listSourceFiles(directory: string, files: string[] = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      const isSkipped =
        entry.name.startsWith(".") || SKIPPED_DIRECTORIES.has(entry.name)
      if (!isSkipped) listSourceFiles(full, files)
    } else if (SOURCE_EXTENSIONS.test(entry.name)) files.push(full)
  }
  return files
}

/** Whether the app's tsconfig maps `@/*`, so imports can use the alias. */
function hasAtAlias(appDir: string) {
  const tsconfig = path.join(appDir, "tsconfig.json")
  return (
    existsSync(tsconfig) && /"@\/\*"\s*:/.test(readFileSync(tsconfig, "utf8"))
  )
}

/**
 * Every import of the package's component in the app's own source, with the
 * specifier to use instead.
 */
export function findImportsToChange(
  appDir: string,
  subpath: string,
  ejected: string
) {
  const specifier = new RegExp(
    `(["'])${subpath.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}\\1`
  )
  const alias = hasAtAlias(appDir)
  const fromRoot = path
    .relative(
      existsSync(path.join(appDir, "src")) ? path.join(appDir, "src") : appDir,
      ejected
    )
    .split(path.sep)
    .join("/")
    .replace(/\.tsx?$/, "")
  return listSourceFiles(appDir)
    .filter((file) => file !== ejected)
    .flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, index) => {
          if (!specifier.test(line)) return []
          let replacement = alias ? `@/${fromRoot}` : ""
          if (!replacement) {
            replacement = path
              .relative(path.dirname(file), ejected)
              .split(path.sep)
              .join("/")
              .replace(/\.tsx?$/, "")
            if (!replacement.startsWith(".")) replacement = `./${replacement}`
          }
          return [
            {
              file: path.relative(appDir, file),
              line: index + 1,
              from: subpath,
              to: replacement,
            },
          ]
        })
    )
}

export async function eject(components: string[], options: EjectOptions) {
  const cwd = resolveCwd(options.cwd)
  const appDir = getPackageOnlyDirectory(cwd)
  if (!appDir)
    throw new Error(
      "eject works in an app that installs @fab-js/react or @fab-js/react-native (or their @fabricator-ui names). In a copy-in project the source is already yours."
    )
  if (components.length === 0) throw new Error("Name a component to eject.")
  const names = getAppPackages(appDir)
  const packageName = getComponentPackage(appDir)
  const isNative = packageName === names.reactNative
  const installed = readComponentPackage(appDir, packageName)
  if (installed.version !== cliPackage.version && !options.force)
    throw new Error(
      `The registry serves Fabricator UI ${cliPackage.version}, and this app has ${packageName}@${installed.version}. Run fabcli update first so the source matches, or pass --force.`
    )

  if (!isNative) {
    const framework = detectFramework(appDir)
    const stylesheet =
      framework === "next" || framework === "vite"
        ? findPackageStylesheet(appDir, framework)
        : undefined
    if (!stylesheet || !usesTailwind(readFileSync(stylesheet, "utf8")))
      throw new Error(
        `An ejected component styles itself with Tailwind CSS classes. Add Tailwind CSS 4 to this app, and in its stylesheet:\n@import "tailwindcss";\n@import "${names.reactTailwind}";`
      )
  }

  const baseUrl = getBaseUrl()
  const directory = path.join(appDir, packageComponentsDir(appDir), "ui")
  const writes: { target: string; content: string }[] = []
  // Package name → what to install: `@base-ui/react@1.9.0`.
  const dependencies = new Map<string, string>()
  const changes: ReturnType<typeof findImportsToChange> = []
  const ejected: Record<string, string> = {}
  for (const raw of components) {
    const name = raw.replace(/^@fabricator\//, "")
    if (!installed.subpaths.has(`./${name}`))
      throw new Error(
        `${packageName}@${installed.version} has no ${name}. Check the name.`
      )
    const response = await fetch(getEjectUrl(baseUrl, name, isNative), {
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok)
      throw new Error(`Could not load ${name} (${response.status}).`)
    const item = registryItem.parse(await response.json())
    if (!EJECTABLE.has(item.type))
      throw new Error(
        `${name} is a ${item.type.replace("registry:", "")}, not a component, so there's nothing to eject.`
      )
    const files = toEjectedFiles(item, packageName, directory)
    for (const file of files)
      if (existsSync(file.target) && !options.force)
        throw new Error(
          `${path.relative(appDir, file.target)} already exists. Pass --force to replace it.`
        )
    writes.push(...files)
    for (const declared of item.dependencies ?? []) {
      // The registry names @fabricator-ui/icons; the app's scope may differ.
      const dependency = toScopedName(dependencyName(declared), names.scope)
      if (!dependencies.has(dependency))
        dependencies.set(
          dependency,
          `${dependency}${declared.slice(dependencyName(declared).length)}`
        )
    }
    // At the versions the installed package was built and tested with.
    for (const file of files)
      for (const name of importedPackages(file.content)) {
        const version =
          installed.dependencies?.[name] ?? installed.devDependencies?.[name]
        if (version) dependencies.set(name, `${name}@${version}`)
        else if (!dependencies.has(name)) dependencies.set(name, name)
      }
    const main =
      files.find((file) => path.basename(file.target).startsWith(`${name}.`)) ??
      files[0]
    if (main)
      changes.push(
        ...findImportsToChange(appDir, `${packageName}/${name}`, main.target)
      )
    ejected[name] = installed.version
  }

  const declared = {
    ...readPackageJson(appDir)?.dependencies,
    ...readPackageJson(appDir)?.devDependencies,
  }
  const missing = [...dependencies.values()].filter(
    (spec) =>
      !declared[dependencyName(spec)] && dependencyName(spec) !== packageName
  )

  const verb = options.dryRun ? "Would write" : "Wrote"
  if (!options.dryRun) {
    mkdirSync(directory, { recursive: true })
    for (const file of writes) writeFileSync(file.target, file.content)
    if (missing.length) {
      const packageManager = detectPackageManager(
        findWorkspaceRoot(appDir) ?? appDir
      )
      logger.info(`Adding what the source imports: ${missing.join(", ")}.`)
      await runLogged(
        packageManager,
        buildAddArgs(packageManager, missing, { isExact: false }),
        {
          cwd: appDir,
          logFile: devNull,
        }
      )
    }
    const manifestFile = path.join(appDir, "package.json")
    const manifest = JSON.parse(readFileSync(manifestFile, "utf8"))
    manifest.fabricator = {
      ...manifest.fabricator,
      ejected: { ...manifest.fabricator?.ejected, ...ejected },
    }
    writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`)
  } else if (missing.length) {
    logger.info(`Would add: ${missing.join(", ")}.`)
  }
  for (const file of writes)
    logger.log(`${verb} ${path.relative(appDir, file.target)}`)
  if (changes.length === 0) {
    logger.log(
      "Nothing in the app imports it yet. Import it from the ejected file."
    )
    return
  }
  logger.log(
    `\nPoint these imports at the ejected file. Components inside ${packageName} keep using the package's copy.`
  )
  for (const change of changes)
    logger.log(
      `  ${highlight.info(`${change.file}:${change.line}`)}  ${change.from} → ${change.to}`
    )
}

export function createEjectCommand() {
  return new Command("eject")
    .description(
      "copy a component's source into a package app, to change it there"
    )
    .argument("<components...>", "component names, such as button")
    .option(
      "-c, --cwd <cwd>",
      "the working directory (default: current directory)"
    )
    .option(
      "-f, --force",
      "replace ejected files, or eject with another package version"
    )
    .option("--dry-run", "list what it would write and change")
    .action(async (components: string[], options: EjectOptions) => {
      try {
        await eject(components, options)
      } catch (error) {
        fail(error)
      }
    })
}
