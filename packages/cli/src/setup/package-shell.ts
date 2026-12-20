// The App Shell for a package install: the registry writes its two editable
// files with imports from the package, and the app wraps its root in them.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import {
  PACKAGE_SCOPES,
  parsePackageName,
  type Framework,
} from "@fabricator-ui/setup"
import { z } from "zod"

import cliPackage from "../../package.json" with { type: "json" }
import { mountWebRoot } from "../mount/root"
import { getAppPackages } from "../utils/package-scope"
import { buildShellUrl } from "./items"
import { themeImportFrom } from "./package-theme"
import type { SetupContext } from "./steps"

const shellItem = z.object({
  dependencies: z.array(z.string()).optional(),
  files: z.array(z.object({ path: z.string(), content: z.string() })),
})

/** The package App Shell's own files, from the registry, in the app's scope. */
export async function fetchPackageShell(
  context: SetupContext,
  framework: Framework,
  appDir: string
) {
  const url = new URL(buildShellUrl(context.setup, context.baseUrl, framework))
  url.searchParams.set("distribution", "package")
  url.searchParams.set("scope", getAppPackages(appDir).scope)
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) })
  if (!response.ok)
    throw new Error(`Could not load the App Shell (${response.status}).`)
  return shellItem.parse(await response.json())
}

/** The package's own dependencies, at the version the CLI ships with. */
function withShellDependencies(appDir: string, dependencies: string[]) {
  const file = path.join(appDir, "package.json")
  const manifest: { dependencies?: Record<string, string> } = JSON.parse(
    readFileSync(file, "utf8")
  )
  const missing = dependencies.filter(
    (name) => parsePackageName(name) && !manifest.dependencies?.[name]
  )
  if (missing.length === 0) return
  manifest.dependencies = {
    ...manifest.dependencies,
    ...Object.fromEntries(missing.map((name) => [name, cliPackage.version])),
  }
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
}

/**
 * Writes `app-shell-layout.tsx` and `app-shell-root.tsx` into `componentsDir`,
 * keeping any the app already has. Returns the package subpaths they import.
 */
export async function writePackageShell(
  context: SetupContext,
  appDir: string,
  framework: Framework,
  componentsDir: string
) {
  const item = await fetchPackageShell(context, framework, appDir)
  const imports = new Set<string>()
  for (const file of item.files) {
    for (const [, subpath] of file.content.matchAll(PACKAGE_IMPORT))
      imports.add(`.${subpath}`)
    const target = path.join(appDir, componentsDir, path.basename(file.path))
    if (existsSync(target)) continue
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, file.content, { flag: "wx" })
  }
  withShellDependencies(appDir, item.dependencies ?? [])
  return [...imports]
}

const ROOT_FILES = {
  next: ["app/layout.tsx", "src/app/layout.tsx"],
  vite: ["src/main.tsx"],
} as const

const PACKAGE_IMPORT = new RegExp(
  `from\\s+["'](?:${PACKAGE_SCOPES.join("|")})\\/react(?:-native)?(\\/[^"']+)["']`,
  "g"
)

/** The sound effects module in the app's scope, by platform. */
export function getPackageSounds(appDir: string) {
  const names = getAppPackages(appDir)
  return {
    web: `${names.react}/sound-effects`,
    native: `${names.reactNative}/sound-effects`,
  }
}

/** Where an app keeps its components: beside its source, in `src` if it has one. */
export function packageComponentsDir(appDir: string) {
  return existsSync(path.join(appDir, "src")) ? "src/components" : "components"
}

function relativeImport(from: string, to: string) {
  const relative = path
    .relative(path.dirname(from), to)
    .split(path.sep)
    .join("/")
  return relative.startsWith(".") ? relative : `./${relative}`
}

/**
 * FabricatorRoot with the app's theme, the App Shell and sounds in an existing
 * Next.js or Vite app on the package. The shell's files use Tailwind classes,
 * so an app without Tailwind gets a note.
 */
export async function mountPackageWeb(
  context: SetupContext,
  appDir: string,
  framework: "next" | "vite",
  hasTailwind: boolean,
  theme: { file: string; fontImports: string[] }
) {
  const { setup, notes } = context
  const names = getAppPackages(appDir)
  const sounds = getPackageSounds(appDir)
  const shell = setup.appShell && hasTailwind
  if (setup.appShell && !hasTailwind)
    notes.push(
      "The App Shell's files style themselves with Tailwind CSS. Add Tailwind CSS 4 to this app, then run init again for the shell."
    )
  const relative = ROOT_FILES[framework].find((candidate) =>
    existsSync(path.join(appDir, candidate))
  )
  const componentsDir = packageComponentsDir(appDir)
  if (shell) await writePackageShell(context, appDir, framework, componentsDir)
  const file = relative && path.join(appDir, relative)
  const source = file ? readFileSync(file, "utf8") : undefined
  const next =
    file && source
      ? mountWebRoot(source, framework, {
          shell,
          sounds: setup.sound,
          componentsAlias: relativeImport(
            file,
            path.join(appDir, componentsDir)
          ),
          soundsModule: sounds.web,
          root: {
            module: `${names.react}/fabricator-root`,
            themeModule: names.theme,
            themeImport: themeImportFrom(file, theme.file),
            fontImports: theme.fontImports,
          },
        })
      : null
  if (file && next) {
    if (next !== source) writeFileSync(file, next)
    return
  }
  const fonts = theme.fontImports.map((spec) => `"${spec}"`).join(" and ")
  notes.push(
    `Wrap your app in <FabricatorRoot theme={theme}> from "${names.react}/fabricator-root", with theme from ${path.relative(appDir, theme.file)}, and import ${fonts} once.`
  )
  if (shell)
    notes.push(
      `To finish the App Shell, wrap your app in <AppShellRoot> from "${componentsDir}/app-shell-root".`
    )
  if (setup.sound)
    notes.push(
      `To turn sounds on, render <SoundEffects /> from "${sounds.web}" once near the root of your app.`
    )
}
