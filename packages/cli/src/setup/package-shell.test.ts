import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { DEFAULT_PROJECT_SETUP, REACT_PACKAGE } from "@fabricator-ui/setup"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { mountPackageWeb } from "./package-shell"
import type { SetupContext } from "./steps"

let root: string
let context: SetupContext

const LAYOUT = `export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
`

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "fabricator-package-shell-"))
  mkdirSync(path.join(root, "app"))
  writeFileSync(path.join(root, "app/layout.tsx"), LAYOUT)
  writeFileSync(
    path.join(root, "package.json"),
    JSON.stringify({ dependencies: { [REACT_PACKAGE]: "0.12.0" } })
  )
  context = {
    setup: {
      ...DEFAULT_PROJECT_SETUP,
      project: "existing",
      distribution: "package",
      appShell: true,
      sound: true,
    },
    cwd: root,
    root,
    webDir: root,
    mobileDir: root,
    desktopDir: root,
    baseUrl: "http://localhost:4000",
    packageManager: "bun",
    logFile: path.join(root, "log"),
    stream: false,
    force: false,
    notes: [],
  }
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        dependencies: [REACT_PACKAGE, "@fabricator-ui/icons"],
        files: [
          {
            path: "registry/base-fabricator/blocks/app-shell-layout/app-shell-layout.tsx",
            content: `import { AppShell } from "${REACT_PACKAGE}/app-shell"\n`,
          },
          {
            path: "registry/base-fabricator/blocks/app-shell-layout/app-shell-root.tsx",
            content: 'import { AppShellLayout } from "./app-shell-layout"\n',
          },
        ],
      })
    )
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  rmSync(root, { recursive: true, force: true })
})

const theme = {
  file: "",
  fontImports: ["@fontsource-variable/inter/opsz.css"],
}

describe("mountPackageWeb", () => {
  beforeEach(() => {
    theme.file = path.join(root, "fabricator.theme.ts")
  })

  it("writes the shell beside the app and mounts it with the package's sounds", async () => {
    await mountPackageWeb(context, root, "next", true, theme)
    const [request] = vi.mocked(fetch).mock.calls[0] ?? []
    const url = request instanceof URL ? request.href : ""
    expect(url).toContain("framework=next")
    expect(url).toContain("distribution=package")
    expect(
      readFileSync(path.join(root, "components/app-shell-root.tsx"), "utf8")
    ).toContain("./app-shell-layout")
    const layout = readFileSync(path.join(root, "app/layout.tsx"), "utf8")
    expect(layout).toContain(
      'import { AppShellRoot } from "../components/app-shell-root"'
    )
    expect(layout).toContain(
      `import { SoundEffects } from "${REACT_PACKAGE}/sound-effects"`
    )
    expect(layout).toContain("<AppShellRoot>{children}</AppShellRoot>")
    expect(layout).toContain("<FabricatorRoot theme={theme}>")
    expect(layout).toContain('import { theme } from "../fabricator.theme"')
    expect(layout).toContain("{...getThemeAttributes(theme)}")
    expect(
      JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"))
        .dependencies
    ).toHaveProperty("@fabricator-ui/icons")
    expect(context.notes).toEqual([])

    // Running again changes nothing.
    await mountPackageWeb(context, root, "next", true, theme)
    expect(readFileSync(path.join(root, "app/layout.tsx"), "utf8")).toBe(layout)
  })

  it("skips the shell without Tailwind, says why, and still mounts sounds", async () => {
    await mountPackageWeb(context, root, "next", false, theme)
    expect(fetch).not.toHaveBeenCalled()
    const layout = readFileSync(path.join(root, "app/layout.tsx"), "utf8")
    expect(layout).not.toContain("AppShellRoot")
    expect(layout).toContain("<SoundEffects />")
    expect(context.notes).toEqual([expect.stringContaining("Tailwind CSS")])
  })
})
