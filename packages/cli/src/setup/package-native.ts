import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { EXPO_SDK, parsePackageName } from "@fabricator-ui/setup"
import { z } from "zod"

import manifest from "../../../react-native/package.json" with { type: "json" }
import cliPackage from "../../package.json" with { type: "json" }
import { writeNativePages } from "../mount/pages"
import { mountNativeRoot } from "../mount/root"
import {
  getNativeFontNote,
  isExpoProject,
  readPackageJson,
  writeNativeEnvironment,
} from "../utils/native"
import { getAppPackages } from "../utils/package-scope"
import {
  getPackageSounds,
  packageComponentsDir,
  writePackageShell,
} from "./package-shell"
import {
  getThemeDependencies,
  themeImportFrom,
  writeThemeFile,
} from "./package-theme"
import type { SetupContext } from "./steps"

const packageSchema = z
  .object({
    dependencies: z.record(z.string(), z.string()).optional(),
    expo: z
      .object({
        install: z
          .object({ exclude: z.array(z.string()).optional() })
          .loose()
          .optional(),
      })
      .loose()
      .optional(),
  })
  .loose()

const starter = (
  reactNative: string
) => `import { Button } from "${reactNative}/button"
import { View } from "react-native"

export default function HomeScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-background">
      <Button>Get started</Button>
    </View>
  )
}
`

const optionalPeers: Record<string, { optional: boolean }> =
  manifest.peerDependenciesMeta
const peersByExport: Record<string, string[]> = manifest.fabricator.peers

/**
 * The tested versions an app pins: every required peer, plus the optional
 * native modules of the exports it starts with. `add` installs the rest. The
 * modules from this repo are `workspace:*` here and publish at one version.
 */
export function nativePackageDependencies(exports: string[]) {
  const wanted = new Set(exports.flatMap((name) => peersByExport[name] ?? []))
  return Object.fromEntries(
    Object.entries(manifest.devDependencies)
      .filter(([name]) => !optionalPeers[name]?.optional || wanted.has(name))
      .map(([name, version]) => [
        name,
        version.startsWith("workspace:") ? cliPackage.version : version,
      ])
  )
}

export function validateExpoPackageTarget(directory: string) {
  const app = readPackageJson(directory)
  const expo = app?.dependencies?.expo
  if (
    !isExpoProject(app) ||
    !expo ||
    !new RegExp(`^[~^]?${EXPO_SDK}\\.`).test(expo)
  ) {
    throw new Error(
      `Package setup requires an Expo SDK ${EXPO_SDK} app. Select its directory with --cwd.`
    )
  }
}

/**
 * The pinned peers Expo would move off the package's tested versions:
 * `expo install --fix` aligns every module in its bundledNativeModules.json.
 */
export function getExpoInstallExcludes(
  directory: string,
  pinned: Record<string, string>
) {
  let bundled: Record<string, string>
  try {
    const require = createRequire(path.join(directory, "package.json"))
    bundled = JSON.parse(
      readFileSync(require.resolve("expo/bundledNativeModules.json"), "utf8")
    )
  } catch {
    return []
  }
  return Object.entries(pinned)
    .filter(([name, version]) => {
      const expo = bundled[name]?.replace(/^[~^]/, "")
      return expo !== undefined && expo !== version
    })
    .map(([name]) => name)
    .sort()
}

/**
 * The Expo template's `:root` block of `--font-*` stacks (Spline Sans
 * display, Georgia serif), which would shadow the package's typefaces. Only a
 * block that holds nothing else goes.
 */
export function stripTemplateFonts(css: string) {
  return css.replace(/\n?:root\s*\{([^{}]*)\}\n?/g, (block, body: string) =>
    body
      .split(";")
      .map((declaration) => declaration.trim())
      .filter(Boolean)
      .every((declaration) => /^--font-[\w-]+\s*:/.test(declaration))
      ? "\n"
      : block
  )
}

export async function configureNativePackage(
  context: SetupContext,
  directory: string,
  isNew: boolean
) {
  validateExpoPackageTarget(directory)
  const { setup } = context
  const names = getAppPackages(directory)
  const rootModule = `${names.reactNative}/fabricator-root`
  const { cssEntry, hasCustomMetro, needsFontConfig } = writeNativeEnvironment(
    directory,
    names.theme
  )
  if (needsFontConfig) context.notes.push(getNativeFontNote(names.theme))
  const stylesheet = path.join(directory, cssEntry)
  const template = readFileSync(stylesheet, "utf8")
  const css = isNew ? stripTemplateFonts(template) : template
  const imports = []
  if (!css.includes(names.reactNativeStyles))
    imports.push(`@import "${names.reactNativeStyles}";`)
  const themeFile = writeThemeFile(
    directory,
    setup.look,
    context.notes,
    names.scope
  )
  if (!imports.length && css !== template) writeFileSync(stylesheet, css)
  if (imports.length) {
    const preamble =
      /^(?:\s*(?:\/\*[\s\S]*?\*\/|@(?:charset|import)[^;]+;))*/.exec(
        css
      )?.[0] ?? ""
    writeFileSync(
      stylesheet,
      `${preamble.trimEnd()}\n${imports.join("\n")}\n${css.slice(preamble.length).trimStart()}`
    )
  }

  if (hasCustomMetro)
    context.notes.push(
      `Wrap the existing Metro config with withUniwindConfig and set cssEntryFile to "./${cssEntry}".`
    )
  const layout = ["src/app/_layout.tsx", "app/_layout.tsx"].find((name) =>
    existsSync(path.join(directory, name))
  )
  // `@/components` is the template's alias for src/components.
  const hasShell =
    setup.appShell && packageComponentsDir(directory) === "src/components"
  const shellImports = hasShell
    ? await writePackageShell(context, directory, "expo", "src/components")
    : []
  if (setup.appShell && !hasShell)
    context.notes.push(
      "The App Shell's files go in src/components, which this app doesn't have. Move the app into src/, then run init again for the shell."
    )
  if (layout) {
    const file = path.join(directory, layout)
    const source = readFileSync(file, "utf8")
    const cssImport = path.posix.relative(path.posix.dirname(layout), cssEntry)
    const next =
      source.includes("<FabricatorRoot") && !source.includes(rootModule)
        ? null
        : mountNativeRoot(source, {
            cssImport: cssImport.startsWith(".") ? cssImport : `./${cssImport}`,
            rootImport: `import { FabricatorRoot } from "${rootModule}"`,
            themeImport: themeImportFrom(file, themeFile),
            replaceDemo: isNew,
            shell: hasShell,
            sounds: setup.sound,
            soundsModule: getPackageSounds(directory).native,
          })
    if (isNew && next && next !== source) {
      writeFileSync(
        path.join(path.dirname(file), "index.tsx"),
        starter(names.reactNative)
      )
      // The shell's sample navigation needs its screens on the first run.
      if (hasShell)
        writeNativePages(directory, {
          textModule: `${names.reactNative}/text`,
        })
    }
    if (next && next !== source) writeFileSync(file, next)
    if (isNew && !next)
      throw new Error(
        "The generated Expo Router layout has an unrecognized structure."
      )
    if (!next)
      context.notes.push(
        `Import "${cssEntry}" in your root layout and wrap the navigator in <FabricatorRoot theme={theme}> from "${rootModule}", with theme from ${path.relative(directory, themeFile)}.`
      )
  } else {
    if (isNew)
      throw new Error("The Expo template did not create a router layout.")
    context.notes.push(
      `Import "${cssEntry}" at the app entry and wrap your app in <FabricatorRoot theme={theme}> from "${rootModule}", with theme from ${path.relative(directory, themeFile)}.`
    )
  }

  const filename = path.join(directory, "package.json")
  const project = packageSchema.parse(
    JSON.parse(readFileSync(filename, "utf8"))
  )
  // The tested versions: the peers are open ranges, and an app pins exact versions.
  const pinned = nativePackageDependencies([
    "./fabricator-root",
    "./button",
    ...shellImports,
    ...(setup.sound ? ["./sound-effects"] : []),
  ])
  const excludes = getExpoInstallExcludes(directory, pinned)
  const nextManifest = JSON.stringify(
    {
      ...project,
      dependencies: {
        ...pinned,
        [names.reactNative]: cliPackage.version,
        // The theme package only: the device draws with installed fonts.
        ...Object.fromEntries(
          Object.entries(
            getThemeDependencies(setup.look, names.scope).versions
          ).filter(([name]) => parsePackageName(name))
        ),
        ...project.dependencies,
      },
      ...(excludes.length > 0 && {
        expo: {
          ...project.expo,
          install: {
            ...project.expo?.install,
            exclude: [
              ...new Set([
                ...(project.expo?.install?.exclude ?? []),
                ...excludes,
              ]),
            ].sort(),
          },
        },
      }),
    },
    null,
    2
  )
  if (readFileSync(filename, "utf8") !== `${nextManifest}\n`)
    writeFileSync(filename, `${nextManifest}\n`)
}
