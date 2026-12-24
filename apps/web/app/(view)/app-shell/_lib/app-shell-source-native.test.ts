import ts from "@typescript/typescript6"
import { describe, expect, it } from "vitest"

import { GET } from "@/app/(app)/(create)/init/app-shell/route"

import {
  buildNativeAppShellItem,
  buildNativeAppShellSource,
  getNativeAppShellDependencies,
} from "./app-shell-source-native"
import { DEFAULT_PLAYGROUND_OPTIONS, type PlaygroundOptions } from "./options"

const pick = (changes: Partial<PlaygroundOptions> = {}): PlaygroundOptions => ({
  ...DEFAULT_PLAYGROUND_OPTIONS,
  ...changes,
})
const source = (changes: Partial<PlaygroundOptions> = {}) =>
  buildNativeAppShellSource(pick(changes))

const everyCombination = (): PlaygroundOptions[] => {
  const combinations: PlaygroundOptions[] = []
  for (const tabs of ["none", "main"] as const) {
    for (const flags of [true, false]) {
      for (const account of ["footer", "header", "none"] as const) {
        for (const switcher of ["menu", "command", "none"] as const) {
          combinations.push(
            pick({
              tabs,
              account,
              switcher,
              collapse: flags ? "icon" : "offcanvas",
            })
          )
        }
      }
    }
  }
  return combinations
}

describe("buildNativeAppShellSource", () => {
  it("draws with React Native and the native icons", () => {
    const code = source()
    expect(code).toContain('from "@fabricator-ui/icons-react-native"')
    expect(code).toContain("@/registry/native/ui/app-shell")
    expect(code).not.toContain("<div")
    expect(code).not.toContain("<span")
    expect(code).not.toContain("<a ")
  })

  it("navigates through onNavigate", () => {
    expect(source()).toContain("onNavigate={onNavigate}")
    expect(source()).not.toContain("renderLink")
  })

  it("follows the shared options", () => {
    expect(source({ collapse: "icon" })).toContain(
      '<Sidebar collapsible="icon">'
    )
    expect(source()).not.toMatch(/<Sidebar[^>]*variant=/)
    expect(source({ switcher: "none" })).not.toContain("WorkspaceSwitcher")
    expect(source({ account: "none" })).not.toContain("UserMenu")
  })

  it("writes the default shell and nothing a project adds later", () => {
    const code = source()
    for (const part of [
      "mobileNav",
      "mobileSidebar",
      "reorderable",
      "customizable",
      "AppNavCustomize",
      "AppShellBreadcrumb",
      "AppShellHeaderActions",
      "AppShellPanel",
      "AppShellStatusBar",
    ]) {
      expect(code, part).not.toContain(part)
    }
    expect(code).toContain('<AppShellContent size="md">')
  })

  it("gives phones the bottom nav, with three places as tabs", () => {
    const code = source()
    expect(code).toContain("<AppNavBottomBar")
    expect(code.match(/mobile: "tab"/g)?.length).toBe(3)
  })

  it("draws the same bottom nav as the web, with no style of its own", () => {
    const code = source()
    expect(code).not.toMatch(/<AppNavBottomBar[^>]*variant=/)
    expect(code).not.toContain("GlassView")
    expect(code).not.toContain("capsule=")
    expect(code).not.toContain("nativeTabs")
  })

  it("installs no glass module", () => {
    expect(buildNativeAppShellItem(pick()).dependencies).not.toContain(
      "expo-glass-effect"
    )
  })

  it("ignores what needs a pointer or a window", () => {
    expect(source({ collapse: "offcanvas", peek: "hover" })).not.toContain(
      "peek="
    )
    expect(source({ window: "macos" })).not.toContain("window=")
    expect(source({ tabs: "titlebar" })).not.toContain("AppShellTitlebar")
    expect(source({ tabs: "titlebar" })).toContain("<TabStrip")
  })

  it(
    "is valid TSX with no unused imports, in every combination",
    { timeout: 60_000 },
    () => {
      for (const options of everyCombination()) {
        const code = buildNativeAppShellSource(options)
        const { diagnostics } = ts.transpileModule(code, {
          fileName: "app-shell-layout.tsx",
          reportDiagnostics: true,
          compilerOptions: { jsx: ts.JsxEmit.Preserve },
        })
        expect(diagnostics?.map((entry) => entry.messageText)).toEqual([])
        const body = code.slice(code.lastIndexOf(' from "') + 1)
        for (const match of code.matchAll(/import \{([^}]+)\} from/g)) {
          for (const raw of match[1]?.split(",") ?? []) {
            const name = raw.replace("type ", "").trim()
            if (name) {
              expect(body, `${name} in ${JSON.stringify(options)}`).toMatch(
                new RegExp(`\\b${name}\\b`)
              )
            }
          }
        }
      }
    }
  )
})

describe("getNativeAppShellDependencies", () => {
  it("is namespaced, and only what the choices need", () => {
    const base = getNativeAppShellDependencies(pick())
    expect(base.every((name) => name.startsWith("@fabricator/"))).toBe(true)
    expect(base).toContain("@fabricator/app-shell")
    expect(base).toContain("@fabricator/text")
    expect(base).not.toContain("@fabricator/tab-strip")
    expect(getNativeAppShellDependencies(pick({ tabs: "main" }))).toContain(
      "@fabricator/tab-strip"
    )
  })
})

describe("buildNativeAppShellItem", () => {
  it("writes the layout and the Expo Router adapter", () => {
    const item = buildNativeAppShellItem(pick())
    expect(item.files.map((file) => file.path)).toEqual([
      "registry/native/blocks/app-shell-layout/app-shell-layout.tsx",
      "registry/native/blocks/app-shell-layout/app-shell-root.tsx",
    ])
    expect(item.dependencies).toEqual(["@fabricator-ui/icons-react-native"])
    expect(item.files[1]?.content).toContain("usePathname")
    expect(item.files[1]?.content).toContain("expo-router")
  })
})

describe("GET /init/app-shell?platform=native", () => {
  it("serves the native item", async () => {
    const response = await GET({
      nextUrl: new URL(
        "http://localhost:4000/init/app-shell?platform=native&collapse=icon&variant=floating"
      ),
    } as Parameters<typeof GET>[0])
    expect(response.status).toBe(200)
    const item = await response.json()
    expect(item.files[0].content).toContain('<Sidebar collapsible="icon">')
    expect(item.files[0].content).toContain("icons-react-native")
  })
})
