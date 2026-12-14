import { existsSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import {
  EXPO_SDK,
  REACT_NATIVE_PACKAGE,
  REACT_NATIVE_PACKAGE_STYLES,
} from "@fabricator-ui/setup"
import { z } from "zod"

import manifest from "../../../react-native/package.json" with { type: "json" }
import cliPackage from "../../package.json" with { type: "json" }
import { writeNativePages } from "../mount/pages"
import { mountNativeRoot } from "../mount/root"
import {
  isExpoProject,
  readPackageJson,
  writeNativeEnvironment,
} from "../utils/native"
import {
  PACKAGE_SOUNDS,
  packageComponentsDir,
  writePackageShell,
} from "./package-shell"
import type { SetupContext } from "./steps"

const ROOT_MODULE = `${REACT_NATIVE_PACKAGE}/fabricator-root`
const THEME_FILE = "fabricator-theme.css"
const nativeLook = z.object({
  files: z.array(z.object({ target: z.string(), content: z.string() })),
})
const packageSchema = z
  .object({
    dependencies: z.record(z.string(), z.string()).optional(),
  })
  .loose()

const STARTER = `import { Button } from "${REACT_NATIVE_PACKAGE}/button"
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
 * native modules of the exports it starts with. `add` installs the rest.
 */
export function nativePackageDependencies(exports: string[]) {
  const wanted = new Set(exports.flatMap((name) => peersByExport[name] ?? []))
  return Object.fromEntries(
    Object.entries(manifest.devDependencies).filter(
      ([name]) => !optionalPeers[name]?.optional || wanted.has(name)
    )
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

async function fetchNativeLook(context: SetupContext) {
  const { setup, baseUrl } = context
  if (Object.keys(setup.look).length === 0) return undefined

  const url = new URL(`${baseUrl}/init`)
  url.search = new URLSearchParams({
    ...setup.look,
    platform: "native",
  }).toString()
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) })
  if (!response.ok)
    throw new Error(`Could not load the Expo theme (${response.status}).`)
  const payload = nativeLook.parse(await response.json())
  const css = payload.files.find((file) => file.target === "fabricator.css")
  if (!css)
    throw new Error("The Expo theme response did not include fabricator.css.")
  return css.content
}

export async function configureNativePackage(
  context: SetupContext,
  directory: string,
  isNew: boolean
) {
  validateExpoPackageTarget(directory)
  const { setup } = context
  const theme = await fetchNativeLook(context)
  const { cssEntry, hasCustomMetro } = writeNativeEnvironment(directory)
  const stylesheet = path.join(directory, cssEntry)
  const css = readFileSync(stylesheet, "utf8")
  const imports = []
  if (!css.includes(REACT_NATIVE_PACKAGE_STYLES))
    imports.push(`@import "${REACT_NATIVE_PACKAGE_STYLES}";`)
  if (theme) {
    const themeFile = path.join(path.dirname(stylesheet), THEME_FILE)
    if (!existsSync(themeFile)) writeFileSync(themeFile, theme, { flag: "wx" })
    else if (readFileSync(themeFile, "utf8") !== theme) {
      context.notes.push(
        `Review the requested theme in ${path.relative(directory, themeFile)} before replacing your overrides.`
      )
    }
    if (!css.includes(`./${THEME_FILE}`))
      imports.push(`@import "./${THEME_FILE}";`)
  }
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
      source.includes("<FabricatorRoot") && !source.includes(ROOT_MODULE)
        ? null
        : mountNativeRoot(source, {
            cssImport: cssImport.startsWith(".") ? cssImport : `./${cssImport}`,
            rootImport: `import { FabricatorRoot } from "${ROOT_MODULE}"`,
            replaceDemo: isNew,
            shell: hasShell,
            sounds: setup.sound,
            soundsModule: PACKAGE_SOUNDS.native,
          })
    if (isNew && next && next !== source) {
      writeFileSync(path.join(path.dirname(file), "index.tsx"), STARTER)
      // The shell's sample navigation needs its screens on the first run.
      if (hasShell)
        writeNativePages(directory, {
          textModule: `${REACT_NATIVE_PACKAGE}/text`,
        })
    }
    if (next && next !== source) writeFileSync(file, next)
    if (isNew && !next)
      throw new Error(
        "The generated Expo Router layout has an unrecognized structure."
      )
    if (!next)
      context.notes.push(
        `Import "${cssEntry}" in your root layout and wrap the navigator in FabricatorRoot from "${ROOT_MODULE}".`
      )
  } else {
    if (isNew)
      throw new Error("The Expo template did not create a router layout.")
    context.notes.push(
      `Import "${cssEntry}" at the app entry and wrap your app in FabricatorRoot from "${ROOT_MODULE}".`
    )
  }

  const filename = path.join(directory, "package.json")
  const project = packageSchema.parse(
    JSON.parse(readFileSync(filename, "utf8"))
  )
  const nextManifest = JSON.stringify(
    {
      ...project,
      dependencies: {
        // The tested versions: the peers are open ranges, and an app pins exact versions.
        ...nativePackageDependencies([
          "./fabricator-root",
          "./button",
          ...shellImports,
          ...(setup.sound ? ["./sound-effects"] : []),
        ]),
        [REACT_NATIVE_PACKAGE]: cliPackage.version,
        ...project.dependencies,
      },
    },
    null,
    2
  )
  if (readFileSync(filename, "utf8") !== `${nextManifest}\n`)
    writeFileSync(filename, `${nextManifest}\n`)
}
