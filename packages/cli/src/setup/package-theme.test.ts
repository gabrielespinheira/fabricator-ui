import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { getExpoInstallExcludes, stripTemplateFonts } from "./package-native"
import {
  buildThemeFile,
  getThemeDependencies,
  getThemeFilePath,
  themeImportFrom,
  writeThemeFile,
} from "./package-theme"

function app(withSrc: boolean) {
  const root = mkdtempSync(path.join(tmpdir(), "fabricator-theme-"))
  if (withSrc) mkdirSync(path.join(root, "src"))
  return root
}

describe("fabricator.theme.ts", () => {
  it("writes the look as defineTheme's input", () => {
    expect(buildThemeFile({ primary: "#7c3aed", radius: "xlarge" })).toContain(
      'export const theme = defineTheme({\n  primary: "#7c3aed",\n  radius: "xlarge",\n})'
    )
    expect(buildThemeFile({})).toContain("export const theme = defineTheme()")
  })

  it("goes in src/ when the app has one, and keeps an existing file", () => {
    const root = app(true)
    const notes: string[] = []
    const file = writeThemeFile(root, { radius: "xlarge" }, notes)
    expect(file).toBe(path.join(root, "src/fabricator.theme.ts"))
    writeFileSync(file, "// mine\n")
    writeThemeFile(root, { radius: "small" }, notes)
    expect(readFileSync(file, "utf8")).toBe("// mine\n")
    expect(notes).toEqual([expect.stringContaining('radius: "small"')])
    expect(getThemeFilePath(app(false))).toMatch(/[/\\]fabricator\.theme\.ts$/)
  })

  it("imports it relative to the file that mounts the root", () => {
    expect(
      themeImportFrom("/app/app/layout.tsx", "/app/fabricator.theme.ts")
    ).toBe("../fabricator.theme")
    expect(
      themeImportFrom("/app/src/main.tsx", "/app/src/fabricator.theme.ts")
    ).toBe("./fabricator.theme")
  })

  it("installs the typefaces the theme names", () => {
    expect(getThemeDependencies({ font: "geist" }).fontImports).toEqual([
      "@fontsource-variable/geist/index.css",
      "@fontsource-variable/geist-mono/index.css",
    ])
    expect(getThemeDependencies({}).specs).toEqual([
      expect.stringMatching(/^@fab-js\/theme@\d/),
      "@fontsource-variable/inter@5.3.2",
      "@fontsource-variable/geist-mono@5.3.1",
    ])
    expect(
      getThemeDependencies({ font: "inter", fontHeading: "noto-sans" })
    ).toMatchObject({
      specs: [
        expect.stringMatching(/^@fab-js\/theme@\d/),
        "@fontsource-variable/inter@5.3.2",
        "@fontsource-variable/noto-sans@5.3.1",
        "@fontsource-variable/geist-mono@5.3.1",
      ],
      fontImports: [
        "@fontsource-variable/inter/opsz.css",
        "@fontsource-variable/noto-sans/index.css",
        "@fontsource-variable/geist-mono/index.css",
      ],
    })
    // SF Pro and Inter share the Inter Fontsource package, so install once.
    expect(
      getThemeDependencies({ font: "sf-pro", fontHeading: "inter" }).fontImports
    ).toEqual(["@fontsource-variable/inter/opsz.css"])
    // Unknown or inherited heading fonts don't add a second Fontsource package.
    expect(
      getThemeDependencies({ font: "geist", fontHeading: "inherit" })
        .fontImports
    ).toEqual([
      "@fontsource-variable/geist/index.css",
      "@fontsource-variable/geist-mono/index.css",
    ])
  })
})

describe("getExpoInstallExcludes", () => {
  it("keeps Expo from moving peers the package tested at other versions", () => {
    const root = app(false)
    mkdirSync(path.join(root, "node_modules/expo"), { recursive: true })
    writeFileSync(path.join(root, "package.json"), "{}")
    writeFileSync(
      path.join(root, "node_modules/expo/package.json"),
      JSON.stringify({ name: "expo", version: "58.0.0" })
    )
    writeFileSync(
      path.join(root, "node_modules/expo/bundledNativeModules.json"),
      JSON.stringify({
        "react-native-keyboard-controller": "1.22.7",
        "react-native-svg": "~15.16.0",
      })
    )
    expect(
      getExpoInstallExcludes(root, {
        "react-native-keyboard-controller": "1.25.0",
        "react-native-svg": "15.16.0",
        uniwind: "1.14.1",
      })
    ).toEqual(["react-native-keyboard-controller"])
    expect(getExpoInstallExcludes(app(false), { a: "1" })).toEqual([])
  })
})

describe("stripTemplateFonts", () => {
  it("drops the Expo template's font stacks and keeps the rest", () => {
    const css = `@import "tailwindcss";\n@import "uniwind";\n:root {\n  --font-display:\n    Spline Sans, Inter, sans-serif;\n  --font-serif: Georgia, serif;\n}\n:root { --brand: red; --font-mono: Menlo; }\n`
    const stripped = stripTemplateFonts(css)
    expect(stripped).not.toContain("Spline Sans")
    expect(stripped).toContain("--brand: red")
    expect(stripped).toContain('@import "uniwind";')
  })
})
