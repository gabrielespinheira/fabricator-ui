import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { PACKAGE_SCOPES, parsePackageName } from "@fabricator-ui/setup"
import { z } from "zod"

import nativePackage from "../../../react-native/package.json" with { type: "json" }
import cliPackage from "../../package.json" with { type: "json" }
import { compareVersions } from "../update/packages"
import { detectFramework } from "../utils/frameworks"
import {
  findCssEntry,
  isExpoProject,
  isReactNativeProject,
  readPackageJson,
} from "../utils/native"
import {
  buildAddArgs,
  buildInstallArgs,
  detectPackageManager,
} from "../utils/package-manager"
import { getAppPackages } from "../utils/package-scope"
import { runLogged } from "../utils/process"
import { findWorkspaceRoot, listWorkspaceApps } from "../utils/workspace"
import {
  configureNativePackage,
  validateExpoPackageTarget,
} from "./package-native"
import { mountPackageWeb } from "./package-shell"
import { getThemeDependencies, writeThemeFile } from "./package-theme"
import type { SetupContext } from "./steps"

const installedManifest = z.object({ version: z.string() })

export function getPackageDeclaration(directory: string) {
  return readPackageJson(directory)?.dependencies?.[
    getComponentPackage(directory)
  ]
}

/** The app's component package, in the scope it installs (`@fab-js/react`). */
export function getComponentPackage(directory: string) {
  const names = getAppPackages(directory)
  return isExpoProject(readPackageJson(directory))
    ? names.reactNative
    : names.react
}

export function getPackageOnlyDirectory(cwd: string) {
  if (
    getPackageDeclaration(cwd) &&
    !existsSync(path.join(cwd, "components.json"))
  )
    return cwd
  if (findWorkspaceRoot(cwd) !== cwd) return undefined
  const targets = listWorkspaceApps(cwd, { includePackages: true })
  if (targets.length !== 1) return undefined
  const target = targets[0]?.dir
  return target &&
    getPackageDeclaration(target) &&
    !existsSync(path.join(target, "components.json"))
    ? target
    : undefined
}

export function findPackageTarget(cwd: string) {
  const app = readPackageJson(cwd)
  if (isExpoProject(app)) {
    validateExpoPackageTarget(cwd)
    return "expo"
  }
  const framework = detectFramework(cwd)
  if (
    (framework === "next" || framework === "vite") &&
    !isReactNativeProject(app) &&
    app?.dependencies?.react &&
    app.dependencies["react-dom"]
  ) {
    const react = resolveVersion(cwd, "react")
    const reactDom = resolveVersion(cwd, "react-dom")
    if (
      (react && !react.startsWith("19.")) ||
      (reactDom && !reactDom.startsWith("19.")) ||
      (react && reactDom && react !== reactDom)
    ) {
      throw new Error(
        "The Fabricator UI package requires matching React 19 and React DOM 19 versions."
      )
    }
    if (
      framework === "next" &&
      !["app", "src/app"].some((directory) =>
        existsSync(path.join(cwd, directory))
      )
    ) {
      throw new Error(
        "Package setup supports Next.js App Router projects. Import the package and stylesheet manually for another layout."
      )
    }
    return framework
  }
  if (findWorkspaceRoot(cwd) === cwd) {
    const apps = path.join(cwd, "apps")
    const candidates = existsSync(apps)
      ? readdirSync(apps).filter((name) => {
          const directory = path.join(apps, name)
          const target = detectFramework(directory)
          return (
            target === "next" ||
            target === "vite" ||
            isExpoProject(readPackageJson(directory))
          )
        })
      : []
    if (candidates.length)
      throw new Error(
        `Choose a React or Expo workspace with --cwd (${candidates.map((name) => `apps/${name}`).join(", ")}).`
      )
  }
  throw new Error(
    "Package setup supports Next.js App Router, Vite React and Expo projects. Run it in the app's directory."
  )
}

type PackageFramework = Exclude<ReturnType<typeof findPackageTarget>, "expo">

function entryText(root: string, framework: PackageFramework) {
  const entries =
    framework === "next"
      ? ["app/layout", "src/app/layout"]
      : ["src/main", "main"]
  for (const name of entries) {
    for (const extension of [".tsx", ".jsx", ".js", ".ts"]) {
      const entry = path.join(root, `${name}${extension}`)
      if (existsSync(entry))
        return { entry, source: readFileSync(entry, "utf8") }
    }
  }
  return undefined
}

export function findPackageStylesheet(
  root: string,
  framework: PackageFramework
) {
  const entry = entryText(root, framework)
  if (!entry) return undefined
  const imports = [
    ...entry.source.matchAll(/^\s*import\s*["'](\.\/[^"'\r\n]+\.css)["']/gm),
  ]
  const name = imports.length === 1 ? imports[0]?.[1] : undefined
  if (!name) return undefined
  const css = path.resolve(path.dirname(entry.entry), name)
  if (!existsSync(css)) return undefined
  const relative = path.relative(realpathSync(root), realpathSync(css))
  return relative.startsWith("..") || path.isAbsolute(relative)
    ? undefined
    : css
}

const PACKAGE_STYLES_IMPORT = new RegExp(
  `(?:@import|import)\\s*["'](?:${PACKAGE_SCOPES.join("|")})\\/react\\/(?:styles|tailwind)\\.css["']`
)

function hasPackageImport(css: string) {
  return PACKAGE_STYLES_IMPORT.test(css)
}

const TAILWIND_IMPORT = /^@import\s+["']tailwindcss["'][^;]*;[^\S\r\n]*\r?\n?/m

/** Whether a stylesheet runs Tailwind CSS 4, which the App Shell's own files need. */
export function usesTailwind(css: string) {
  return TAILWIND_IMPORT.test(css)
}

/**
 * Imports the package's stylesheet into the app's: after Tailwind, the theme
 * for the app's own classes; without it, the compiled styles.
 */
export function wirePackageStyles(root: string, framework: PackageFramework) {
  const names = getAppPackages(root)
  const entry = entryText(root, framework)
  const isLoadedByEntry = hasPackageImport(entry?.source ?? "")
  const filename = findPackageStylesheet(root, framework)
  if (!filename) {
    return [
      ...(isLoadedByEntry
        ? []
        : [
            `Add import "${names.reactStyles}" to your app entry or root layout.`,
          ]),
    ]
  }
  const css = readFileSync(filename, "utf8")
  const tailwind = TAILWIND_IMPORT.exec(css)
  // With Tailwind, the theme goes after it: the app's classes then reach
  // Fabricator's tokens. Without it, the compiled base alone.
  const packageImport =
    isLoadedByEntry || hasPackageImport(css)
      ? []
      : [`@import "${tailwind ? names.reactTailwind : names.reactStyles}";`]
  const imports: string[] = []
  const notes: string[] = []
  if (tailwind && (packageImport.length || imports.length)) {
    const at = tailwind.index + tailwind[0].length
    const line = tailwind[0].endsWith("\n") ? "" : "\n"
    writeFileSync(
      filename,
      `${css.slice(0, at)}${line}${[...packageImport, ...imports].join("\n")}\n${css.slice(at)}`
    )
  } else if (packageImport.length || imports.length) {
    const charset = /^@charset [^;]+;\r?\n?/.exec(css)?.[0] ?? ""
    writeFileSync(
      filename,
      `${charset}${[...packageImport, ...imports].join("\n")}\n${css.slice(charset.length)}`
    )
  }
  return notes
}

function installedManifestPath(directory: string, name: string) {
  const require = createRequire(path.join(directory, "package.json"))
  try {
    // The component packages don't export package.json; styles.css sits in dist/.
    const parsed = parsePackageName(name)
    return parsed?.name === "react" || parsed?.name === "react-native"
      ? path.resolve(
          path.dirname(require.resolve(`${name}/styles.css`)),
          "../package.json"
        )
      : require.resolve(`${name}/package.json`)
  } catch {
    return undefined
  }
}

export function resolveVersion(directory: string, name: string) {
  const manifest = installedManifestPath(directory, name)
  if (!manifest) return undefined
  return installedManifest.parse(JSON.parse(readFileSync(manifest, "utf8")))
    .version
}

/** Whether an installed package exports `subpath`; undefined when it isn't here. */
export function hasPackageExport(
  directory: string,
  name: string,
  subpath: string
) {
  const file = installedManifestPath(directory, name)
  if (!file) return undefined
  const manifest = z
    .object({ exports: z.record(z.string(), z.unknown()).optional() })
    .parse(JSON.parse(readFileSync(file, "utf8")))
  return Object.hasOwn(manifest.exports ?? {}, subpath)
}

const componentManifest = z.object({
  version: z.string(),
  exports: z.record(z.string(), z.unknown()),
  dependencies: z.record(z.string(), z.string()).optional(),
  devDependencies: z.record(z.string(), z.string()).optional(),
  fabricator: z
    .object({ peers: z.record(z.string(), z.array(z.string())) })
    .optional(),
})

/**
 * The installed component package's catalog: what `add` can name comes from
 * its exports, so a new component needs no CLI release.
 */
export function readComponentPackage(directory: string, name: string) {
  const file = installedManifestPath(directory, name)
  if (!file)
    throw new Error(
      `${name} isn't installed here. Run your package manager's install first.`
    )
  const manifest = componentManifest.parse(
    JSON.parse(readFileSync(file, "utf8"))
  )
  const subpaths = Object.keys(manifest.exports).filter(
    (key) => key.startsWith("./") && !key.endsWith(".css")
  )
  return {
    ...manifest,
    /** Components and blocks: `./button`, not `./lib/utils` or `./hooks/x`. */
    components: subpaths
      .map((key) => key.slice(2))
      .filter((key) => !key.includes("/")),
    subpaths: new Set(subpaths),
    /** Native modules an export needs that the app doesn't declare yet, at tested versions. */
    missingPeers(exports: string[], declared: Record<string, string> = {}) {
      const peers = new Set(
        exports.flatMap((key) => manifest.fabricator?.peers[key] ?? [])
      )
      return [...peers]
        .filter((peer) => !declared[peer])
        .map((peer) => {
          const version = manifest.devDependencies?.[peer]
          return version ? `${peer}@${version}` : peer
        })
    },
  }
}

export function getPackageStatus(directory: string) {
  const names = getAppPackages(directory)
  const componentPackage = getComponentPackage(directory)
  const isNative = componentPackage === names.reactNative
  const framework = detectFramework(directory)
  const entry =
    framework === "next" || framework === "vite"
      ? entryText(directory, framework)
      : undefined
  const css =
    framework === "next" || framework === "vite"
      ? findPackageStylesheet(directory, framework)
      : undefined
  const react = resolveVersion(directory, "react")
  const reactDom = isNative ? undefined : resolveVersion(directory, "react-dom")
  const reactNative = isNative
    ? resolveVersion(directory, "react-native")
    : undefined
  const nativeStylesheet = isNative
    ? path.join(
        directory,
        findCssEntry((entry) => existsSync(path.join(directory, entry)))
      )
    : undefined
  return {
    distribution: "package",
    package: componentPackage,
    declaration: getPackageDeclaration(directory),
    version: resolveVersion(directory, componentPackage),
    react,
    reactDom,
    reactNative,
    hasCompatibleReact: isNative
      ? hasSupportedNativeReact(react, reactNative)
      : Boolean(
          react?.startsWith("19.") &&
          reactDom?.startsWith("19.") &&
          react === reactDom
        ),
    hasStyles: isNative
      ? Boolean(
          nativeStylesheet &&
          existsSync(nativeStylesheet) &&
          readFileSync(nativeStylesheet, "utf8").includes(
            names.reactNativeStyles
          )
        )
      : hasPackageImport(entry?.source ?? "") ||
        Boolean(css && hasPackageImport(readFileSync(css, "utf8"))),
    hasRegistry: existsSync(path.join(directory, "components.json")),
  }
}

/** The lowest React and React Native the native package's peers accept. */
export const NATIVE_REACT_MINIMUM = {
  react: nativePackage.peerDependencies.react.replace(/^>=/, ""),
  reactNative: nativePackage.peerDependencies["react-native"].replace(
    /^>=/,
    ""
  ),
}

function meetsMinimum(version: string | undefined, minimum: string) {
  return version !== undefined && compareVersions(version, minimum) >= 0
}

/** React and React Native at or above the native package's peer minimums. */
export function hasSupportedNativeReact(
  react: string | undefined,
  reactNative: string | undefined
) {
  return (
    meetsMinimum(react, NATIVE_REACT_MINIMUM.react) &&
    meetsMinimum(reactNative, NATIVE_REACT_MINIMUM.reactNative)
  )
}

export const REACT_PACKAGE_VERSION = cliPackage.version

export async function setUpReactPackage(context: SetupContext) {
  const { cwd, logFile, stream } = context
  const framework = findPackageTarget(cwd)
  const root = findWorkspaceRoot(cwd) ?? cwd
  const packageManager = detectPackageManager(root)
  if (framework === "expo") {
    await configureNativePackage(context, cwd, false)
    await runLogged(packageManager, buildInstallArgs(packageManager), {
      cwd: root,
      logFile,
      stream,
    })
    return
  }
  const names = getAppPackages(cwd)
  const themeDependencies = getThemeDependencies(
    context.setup.look,
    names.scope
  )
  const declared = readPackageJson(cwd)?.dependencies ?? {}
  const missing = [
    ...(declared[names.react]
      ? []
      : [`${names.react}@${REACT_PACKAGE_VERSION}`]),
    ...themeDependencies.specs.filter(
      (spec) => !declared[spec.slice(0, spec.lastIndexOf("@"))]
    ),
  ]
  if (missing.length > 0 || !resolveVersion(cwd, names.react)) {
    await runLogged(
      packageManager,
      missing.length > 0
        ? buildAddArgs(packageManager, missing, { isExact: true })
        : buildInstallArgs(packageManager),
      {
        cwd: missing.length > 0 ? cwd : root,
        logFile,
        stream,
      }
    )
  }
  context.notes.push(...wirePackageStyles(cwd, framework))
  const themeFile = writeThemeFile(
    cwd,
    context.setup.look,
    context.notes,
    names.scope
  )
  const stylesheet = findPackageStylesheet(cwd, framework)
  await mountPackageWeb(
    context,
    cwd,
    framework,
    Boolean(stylesheet && usesTailwind(readFileSync(stylesheet, "utf8"))),
    { file: themeFile, fontImports: themeDependencies.fontImports }
  )
}
