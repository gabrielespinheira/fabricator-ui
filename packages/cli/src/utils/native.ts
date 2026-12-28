import { existsSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { z } from "zod"

import { NATIVE_FONT_FILES, registerNativeFonts } from "../setup/expo-config"
import {
  type ComponentsJson,
  getRegistryUrl,
  readComponentsJson,
} from "./config"
import { NAMESPACE, THEMED_ICONS } from "./names"
import { fabricatorRegistryTemplate, NATIVE_ENGINE_STYLE } from "./urls"

/** The registry template for React Native projects. */
export function nativeRegistryTemplate(baseUrl: string): string {
  return `${baseUrl}/r/fabricator/native/{name}.json`
}

export type ProjectPackageJson = {
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}

export function readPackageJson(cwd: string): ProjectPackageJson | undefined {
  const file = path.join(cwd, "package.json")
  if (!existsSync(file)) return undefined
  return JSON.parse(readFileSync(file, "utf8")) as ProjectPackageJson
}

function hasDependency(pkg: ProjectPackageJson | undefined, name: string) {
  return Boolean(pkg?.dependencies?.[name] ?? pkg?.devDependencies?.[name])
}

export function isExpoProject(pkg: ProjectPackageJson | undefined) {
  return hasDependency(pkg, "expo")
}

export function isReactNativeProject(pkg: ProjectPackageJson | undefined) {
  return isExpoProject(pkg) || hasDependency(pkg, "react-native")
}

/** Whether `components.json` points at the React Native registry. */
export function usesNativeRegistry(config: ComponentsJson | undefined) {
  return Boolean(getRegistryUrl(config)?.includes("/r/fabricator/native/"))
}

/** The registry a project needs, by what it is. */
export function registryTemplateFor(cwd: string, baseUrl: string) {
  return isReactNativeProject(readPackageJson(cwd))
    ? nativeRegistryTemplate(baseUrl)
    : fabricatorRegistryTemplate(baseUrl)
}

const CSS_CANDIDATES = ["src/global.css", "global.css", "app/global.css"]

/**
 * The stylesheet Uniwind reads. It decides where Tailwind scans from, so a new
 * one goes in `src` when the project keeps its code there.
 */
export function findCssEntry(exists: (relative: string) => boolean) {
  return (
    CSS_CANDIDATES.find(exists) ??
    (exists("src") ? "src/global.css" : "global.css")
  )
}

const REQUIRED_CSS_IMPORTS = ['@import "tailwindcss";', '@import "uniwind";']

/** The stylesheet with Tailwind and Uniwind imported first, once each. */
export function ensureCssImports(css: string) {
  const isImported = (statement: string) => {
    const name = /"([^"]+)"/.exec(statement)?.[1]
    return new RegExp(`@import\\s+["']${name}["']`).test(css)
  }
  const missing = REQUIRED_CSS_IMPORTS.filter(
    (statement) => !isImported(statement)
  )
  if (missing.length === 0) return css
  return `${missing.join("\n")}\n${css.trim() ? `\n${css.trimStart()}` : ""}`
}

export function buildMetroConfig(cssEntry: string) {
  return `const { getDefaultConfig } = require("expo/metro-config")
const { withUniwindConfig } = require("uniwind/metro")

const config = getDefaultConfig(__dirname)

module.exports = withUniwindConfig(config, {
  cssEntryFile: "./${cssEntry}",
  dtsFile: "./${path.posix.dirname(cssEntry) === "." ? "" : `${path.posix.dirname(cssEntry)}/`}uniwind-types.d.ts",
})
`
}

/** Icons that follow the theme come from the registry's themed copy. */
function getNativeRegistry(baseUrl: string, themedIcons: boolean) {
  const url = nativeRegistryTemplate(baseUrl)
  return themedIcons ? { url, params: { icons: THEMED_ICONS } } : url
}

export function buildNativeComponentsJson(
  cssEntry: string,
  baseUrl: string,
  { themedIcons = false } = {}
): ComponentsJson {
  return {
    $schema: "https://fabricator.sharphaw.com/schema.json",
    style: NATIVE_ENGINE_STYLE,
    rsc: false,
    tsx: true,
    tailwind: { css: cssEntry, baseColor: "neutral", cssVariables: true },
    iconLibrary: "lucide",
    aliases: {
      components: "@/components",
      utils: "@/lib/utils",
      ui: "@/components/ui",
      lib: "@/lib",
      hooks: "@/hooks",
    },
    registries: { [NAMESPACE]: getNativeRegistry(baseUrl, themedIcons) },
  }
}

export type SetupChange = { file: string; action: "created" | "updated" }

/** What to do by hand when app.json can't take the fonts (a dynamic app config). */
export const NATIVE_FONT_NOTE = `Embed Inter in the app binary with expo-font's config plugin: ios.fonts ${NATIVE_FONT_FILES.map((font) => font.path).join(", ")}, and on Android the same files as fontFamily "Inter" with their weights (400, 500, 600, 700). Then rebuild the app.`

type Write = (file: string, contents: string) => void

export function writeNativeEnvironment(
  cwd: string,
  write: Write = writeFileSync
): {
  cssEntry: string
  changes: SetupChange[]
  hasCustomMetro: boolean
  /** app.json couldn't take Inter, so NATIVE_FONT_NOTE applies. */
  needsFontConfig: boolean
} {
  const resolve = (relative: string) => path.join(cwd, relative)
  const changes: SetupChange[] = []
  const cssEntry = findCssEntry((relative) => existsSync(resolve(relative)))

  const hadCss = existsSync(resolve(cssEntry))
  const css = hadCss ? readFileSync(resolve(cssEntry), "utf8") : ""
  const nextCss = ensureCssImports(css)
  if (!hadCss || nextCss !== css) {
    write(resolve(cssEntry), nextCss)
    changes.push({ file: cssEntry, action: hadCss ? "updated" : "created" })
  }

  const metroPath = resolve("metro.config.js")
  const hasMetro = existsSync(metroPath)
  if (!hasMetro) {
    write(metroPath, buildMetroConfig(cssEntry))
    changes.push({ file: "metro.config.js", action: "created" })
  }
  const hasCustomMetro =
    hasMetro && !readFileSync(metroPath, "utf8").includes("withUniwindConfig")

  const tsconfigPath = resolve("tsconfig.json")
  const tsconfig = existsSync(tsconfigPath)
    ? buildExpoTsconfig(JSON.parse(readFileSync(tsconfigPath, "utf8")))
    : null
  if (tsconfig) {
    write(tsconfigPath, `${JSON.stringify(tsconfig, null, 2)}\n`)
    changes.push({ file: "tsconfig.json", action: "updated" })
  }

  // Metro writes the full declarations on its first start. Until then tsc and
  // type-aware lint need Uniwind's className props on React Native components.
  const types = path.posix.join(
    path.posix.dirname(cssEntry),
    "uniwind-types.d.ts"
  )
  if (!existsSync(resolve(types))) {
    write(resolve(types), 'import "uniwind/types"\n')
    changes.push({ file: types, action: "created" })
  }

  // Inter's cuts go into the binary under one family (registerNativeFonts).
  const appJsonPath = resolve("app.json")
  const fonts = existsSync(appJsonPath)
    ? registerNativeFonts(JSON.parse(readFileSync(appJsonPath, "utf8")))
    : ({ status: "unknown" } as const)
  if (fonts.status === "added") {
    write(appJsonPath, `${JSON.stringify(fonts.appJson, null, 2)}\n`)
    changes.push({ file: "app.json", action: "updated" })
  }

  return {
    cssEntry,
    changes,
    hasCustomMetro,
    needsFontConfig: fonts.status === "unknown",
  }
}

/** Stage Expo setup alongside registry items. Failed resolution must not alter an app. */
export function planNativeSetup(
  cwd: string,
  baseUrl: string,
  options: { themedIcons: boolean }
) {
  const files = new Map<string, string>()
  const setup = writeNativeSetup(cwd, baseUrl, options, (file, contents) =>
    files.set(file, contents)
  )
  return { ...setup, files }
}

export function writeNativeSetup(
  cwd: string,
  baseUrl: string,
  { themedIcons = false } = {},
  write: Write = writeFileSync
) {
  const result = writeNativeEnvironment(cwd, write)
  const componentsPath = path.join(cwd, "components.json")
  if (!existsSync(componentsPath)) {
    write(
      componentsPath,
      `${JSON.stringify(buildNativeComponentsJson(result.cssEntry, baseUrl, { themedIcons }), null, 2)}\n`
    )
    result.changes.push({ file: "components.json", action: "created" })
    return result
  }
  // Another icon style in a project already set up: its next installs need the
  // icons that can draw it.
  const read = readComponentsJson(cwd)
  if (
    themedIcons &&
    "config" in read &&
    typeof read.config.registries?.[NAMESPACE] === "string" &&
    usesNativeRegistry(read.config)
  ) {
    const { registries } = read.config
    const config: ComponentsJson = {
      ...read.config,
      registries: {
        ...registries,
        [NAMESPACE]: {
          url: registries[NAMESPACE],
          params: { icons: THEMED_ICONS },
        },
      },
    }
    write(componentsPath, `${JSON.stringify(config, null, 2)}\n`)
    result.changes.push({ file: "components.json", action: "updated" })
  }
  return result
}

// An Expo app's tsconfig.json on Expo's base, without libraries of its own.
const expoTsconfigSchema = z.looseObject({
  extends: z.literal("expo/tsconfig.base"),
  compilerOptions: z.looseObject({ lib: z.never().optional() }).optional(),
})

/**
 * Expo's base has DOM without DOM.Iterable, and a dependency the calendar
 * installs ships TypeScript source that iterates a NodeList. Null for any
 * other shape.
 */
export function buildExpoTsconfig(current: unknown) {
  const parsed = expoTsconfigSchema.safeParse(current)
  if (!parsed.success) return null
  return {
    ...parsed.data,
    compilerOptions: {
      ...parsed.data.compilerOptions,
      lib: ["DOM", "DOM.Iterable", "ESNext"],
    },
  }
}
