import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import {
  DEFAULT_PROJECT_SETUP,
  EXPO_SDK,
  REACT_NATIVE_PACKAGE,
} from "@fabricator-ui/setup"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import manifest from "../../../react-native/package.json" with { type: "json" }
import { configureNativePackage } from "./package-native"
import type { SetupContext } from "./steps"

let root: string
let context: SetupContext

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "fabricator-native-package-"))
  context = {
    setup: {
      ...DEFAULT_PROJECT_SETUP,
      distribution: "package",
      web: false,
      mobile: true,
      appShell: false,
      sound: false,
    },
    cwd: root,
    root,
    webDir: path.join(root, "apps/web"),
    mobileDir: root,
    desktopDir: path.join(root, "apps/desktop"),
    baseUrl: "http://localhost:4000",
    packageManager: "bun",
    logFile: path.join(root, "log"),
    stream: false,
    force: false,
    notes: [],
  }
  mkdirSync(path.join(root, "src/app"), { recursive: true })
  writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({ dependencies: { expo: `~${EXPO_SDK}.0.0` } })
  )
  writeFileSync(
    path.join(root, "app.json"),
    JSON.stringify({ expo: { name: "mobile", plugins: ["expo-router"] } })
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  rmSync(root, { recursive: true, force: true })
})

describe("Expo package setup", () => {
  it("tests the package against one version of each peer", () => {
    expect(Object.keys(manifest.devDependencies).sort()).toEqual(
      Object.keys(manifest.peerDependencies).sort()
    )
  })

  it("wires a clean app to imports and resumes without generating source copies", async () => {
    const layout = path.join(root, "src/app/_layout.tsx")
    const stylesheet = path.join(root, "src/global.css")
    writeFileSync(
      layout,
      'import AppTabs from "@/components/app-tabs"\nexport default function Layout() { return <AppTabs /> }\n'
    )
    await configureNativePackage(context, root, true)
    const appJson = path.join(root, "app.json")
    const files = [layout, stylesheet, path.join(root, "package.json"), appJson]
    const firstPass = files.map((file) => readFileSync(file, "utf8"))
    // Inter's cuts are embedded at build time, with the packages that hold them.
    expect(firstPass[3]).toContain('"expo-font"')
    expect(firstPass[3]).toContain("@expo-google-fonts/inter/500Medium")
    const dependencies = JSON.parse(firstPass[2] ?? "{}").dependencies
    expect(dependencies).toHaveProperty("expo-font")
    expect(dependencies).toHaveProperty("@expo-google-fonts/inter")
    expect(firstPass[3]).toContain("@fab-js/theme/fonts/GeistMonoCode-Bold.ttf")
    expect(dependencies).toHaveProperty("@fab-js/theme")
    expect(firstPass[1]).toContain('--font-mono: "Geist Mono Code"')
    const page = path.join(root, "src/app/index.tsx")
    expect(readFileSync(page, "utf8")).toContain(
      `${REACT_NATIVE_PACKAGE}/button`
    )
    expect(firstPass[0]).toContain(`${REACT_NATIVE_PACKAGE}/fabricator-root`)
    expect(firstPass[1]).toContain(`${REACT_NATIVE_PACKAGE}/styles.css`)
    expect(firstPass[2]).toContain(REACT_NATIVE_PACKAGE)
    expect(
      readFileSync(path.join(root, "src/uniwind-types.d.ts"), "utf8")
    ).toContain('import "uniwind/types"')
    expect(existsSync(path.join(root, "components.json"))).toBe(false)
    writeFileSync(page, "// application changes\n")
    await configureNativePackage(context, root, true)
    expect(files.map((file) => readFileSync(file, "utf8"))).toEqual(firstPass)
    expect(readFileSync(page, "utf8")).toBe("// application changes\n")
  })

  it("preserves custom Expo Router layouts and Metro configuration", async () => {
    const layout =
      'import AppTabs from "@/components/app-tabs"\nexport default function Layout() { return <Providers><AppTabs /></Providers> }\n'
    const metro = "module.exports = createCustomMetroConfig()\n"
    writeFileSync(path.join(root, "src/app/_layout.tsx"), layout)
    writeFileSync(path.join(root, "metro.config.js"), metro)
    await configureNativePackage(context, root, false)
    expect(readFileSync(path.join(root, "src/app/_layout.tsx"), "utf8")).toBe(
      layout
    )
    expect(readFileSync(path.join(root, "metro.config.js"), "utf8")).toBe(metro)
    expect(context.notes).toHaveLength(2)
  })

  it("installs the tested version of each peer and keeps the app's own", async () => {
    writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({
        dependencies: { expo: `~${EXPO_SDK}.0.0`, uniwind: "9.0.0" },
      })
    )
    await configureNativePackage(context, root, false)
    const exact = expect.stringMatching(/^\d+\.\d+\.\d+$/)
    expect(
      JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"))
    ).toMatchObject({
      dependencies: {
        uniwind: "9.0.0",
        tailwindcss: exact,
        "react-native-reanimated": exact,
      },
    })
  })

  it("writes the App Shell and sounds from the package, with only their native modules", async () => {
    const layoutSource = [
      `import { AppShell } from "${REACT_NATIVE_PACKAGE}/app-shell"`,
      `import { UserMenu } from "${REACT_NATIVE_PACKAGE}/user-menu"`,
      "export function AppShellLayout() { return null }",
      "",
    ].join("\n")
    const fetch = vi.fn(async (_url: URL) =>
      Response.json({
        dependencies: [
          REACT_NATIVE_PACKAGE,
          "@fabricator-ui/icons-react-native",
        ],
        files: [
          {
            path: "registry/native/blocks/app-shell-layout/app-shell-layout.tsx",
            content: layoutSource,
          },
          {
            path: "registry/native/blocks/app-shell-layout/app-shell-root.tsx",
            content: 'import { AppShellLayout } from "./app-shell-layout"\n',
          },
        ],
      })
    )
    vi.stubGlobal("fetch", fetch)
    context.setup = { ...context.setup, appShell: true, sound: true }
    const layout = path.join(root, "src/app/_layout.tsx")
    writeFileSync(
      layout,
      'import AppTabs from "@/components/app-tabs"\nexport default function Layout() { return <AppTabs /> }\n'
    )
    await configureNativePackage(context, root, true)
    expect(fetch.mock.calls[0]?.[0].href).toContain("distribution=package")
    expect(
      readFileSync(
        path.join(root, "src/components/app-shell-layout.tsx"),
        "utf8"
      )
    ).toBe(layoutSource)
    const mounted = readFileSync(layout, "utf8")
    expect(mounted).toContain(
      'import { AppShellRoot } from "@/components/app-shell-root"'
    )
    expect(mounted).toContain(
      `import { SoundEffects } from "${REACT_NATIVE_PACKAGE}/sound-effects"`
    )
    const { dependencies } = JSON.parse(
      readFileSync(path.join(root, "package.json"), "utf8")
    )
    expect(dependencies).toMatchObject({
      "@fabricator-ui/icons-react-native": expect.any(String),
      "expo-linear-gradient": expect.any(String),
      "react-native-keyboard-controller": expect.any(String),
      "expo-audio": expect.any(String),
    })
    expect(dependencies["@fabricator-ui/editor-native"]).toBeUndefined()
    expect(
      readFileSync(path.join(root, "src/app/inbox.tsx"), "utf8")
    ).toContain(`from "${REACT_NATIVE_PACKAGE}/text"`)
  })

  it("leaves out optional native modules the starter doesn't import", async () => {
    await configureNativePackage(context, root, false)
    const { dependencies } = JSON.parse(
      readFileSync(path.join(root, "package.json"), "utf8")
    )
    for (const [name, meta] of Object.entries(manifest.peerDependenciesMeta))
      // The app's own Expo stays; every other optional module waits for `add`.
      if (meta.optional && name !== "expo")
        expect(dependencies[name]).toBeUndefined()
  })
})
