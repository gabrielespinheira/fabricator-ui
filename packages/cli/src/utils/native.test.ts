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
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  buildExpoTsconfig,
  buildMetroConfig,
  buildNativeComponentsJson,
  ensureCssImports,
  findCssEntry,
  isExpoProject,
  isReactNativeProject,
  registryTemplateFor,
  usesNativeRegistry,
  withCodeFont,
  writeNativeSetup,
} from "./native"

describe("project detection", () => {
  it("knows Expo and bare React Native", () => {
    expect(isExpoProject({ dependencies: { expo: "~58.0.0" } })).toBe(true)
    expect(isReactNativeProject({ dependencies: { expo: "~58.0.0" } })).toBe(
      true
    )
    expect(
      isReactNativeProject({ dependencies: { "react-native": "0.88.1" } })
    ).toBe(true)
    expect(isExpoProject({ dependencies: { "react-native": "0.88.1" } })).toBe(
      false
    )
  })

  it("leaves web projects alone", () => {
    expect(isReactNativeProject({ dependencies: { next: "16.0.0" } })).toBe(
      false
    )
    expect(isReactNativeProject(undefined)).toBe(false)
  })

  it("reads the platform from the registry URL", () => {
    expect(
      usesNativeRegistry({
        registries: {
          "@fabricator": "https://x.dev/r/fabricator/native/{name}.json",
        },
      })
    ).toBe(true)
    expect(
      usesNativeRegistry({
        registries: {
          "@fabricator": "https://x.dev/r/fabricator/{style}/{name}.json",
        },
      })
    ).toBe(false)
  })
})

describe("findCssEntry", () => {
  const having =
    (...files: string[]) =>
    (file: string) =>
      files.includes(file)

  it("uses a stylesheet the project already has", () => {
    expect(findCssEntry(having("src/global.css", "src"))).toBe("src/global.css")
    expect(findCssEntry(having("global.css"))).toBe("global.css")
  })

  it("puts a new one next to the code", () => {
    expect(findCssEntry(having("src"))).toBe("src/global.css")
    expect(findCssEntry(having())).toBe("global.css")
  })
})

describe("ensureCssImports", () => {
  it("adds both imports to a new file", () => {
    expect(ensureCssImports("")).toBe(
      '@import "tailwindcss";\n@import "uniwind";\n'
    )
  })

  it("keeps what the stylesheet had, after the imports", () => {
    expect(ensureCssImports(":root { --a: 1; }\n")).toBe(
      '@import "tailwindcss";\n@import "uniwind";\n\n:root { --a: 1; }\n'
    )
  })

  it("adds only what's missing, in either quote style", () => {
    expect(ensureCssImports("@import 'tailwindcss';\n")).toBe(
      "@import \"uniwind\";\n\n@import 'tailwindcss';\n"
    )
  })

  it("changes nothing when both are there", () => {
    const css = '@import "tailwindcss";\n@import "uniwind";\n'
    expect(ensureCssImports(css)).toBe(css)
  })
})

describe("buildMetroConfig", () => {
  it("wraps the config in Uniwind, with typings beside the stylesheet", () => {
    const config = buildMetroConfig("src/global.css")
    expect(config).toContain('cssEntryFile: "./src/global.css"')
    expect(config).toContain('dtsFile: "./src/uniwind-types.d.ts"')
    expect(buildMetroConfig("global.css")).toContain(
      'dtsFile: "./uniwind-types.d.ts"'
    )
  })
})

describe("buildNativeComponentsJson", () => {
  const config = buildNativeComponentsJson(
    "src/global.css",
    "https://fabricator.sharphaw.com"
  )

  it("keeps a valid upstream style id that leaves asChild alone", () => {
    expect(config.style).toBe("radix-nova")
  })

  it("points at the native registry", () => {
    expect(usesNativeRegistry(config)).toBe(true)
  })

  it("reads the themed icons for another icon style", () => {
    const themed = buildNativeComponentsJson("global.css", "https://x.dev", {
      themedIcons: true,
    })
    expect(themed.registries?.["@fabricator"]).toEqual({
      url: "https://x.dev/r/fabricator/native/{name}.json",
      params: { icons: "fabricator-themed" },
    })
    expect(usesNativeRegistry(themed)).toBe(true)
  })

  it("has no Server Components", () => {
    expect(config.rsc).toBe(false)
  })
})

describe("files", () => {
  let cwd: string

  beforeEach(() => {
    cwd = mkdtempSync(path.join(tmpdir(), "fabricator-native-"))
  })

  afterEach(() => {
    rmSync(cwd, { recursive: true, force: true })
  })

  const file = (relative: string) => path.join(cwd, relative)

  it("moves a project already set up to the themed icons, once", () => {
    const read = () =>
      JSON.parse(readFileSync(file("components.json"), "utf8")).registries[
        "@fabricator"
      ]
    writeNativeSetup(cwd, "https://x.dev")
    expect(typeof read()).toBe("string")
    const styled = { themedIcons: true }
    expect(writeNativeSetup(cwd, "https://x.dev", styled).changes).toEqual([
      { file: "components.json", action: "updated" },
    ])
    expect(read().params).toEqual({ icons: "fabricator-themed" })
    expect(writeNativeSetup(cwd, "https://x.dev", styled).changes).toEqual([])
  })

  it("sets up a fresh Expo project", () => {
    mkdirSync(file("src"))
    writeFileSync(file("src/global.css"), ":root { --a: 1; }\n")
    const result = writeNativeSetup(cwd, "https://x.dev")
    expect(result.cssEntry).toBe("src/global.css")
    expect(result.hasCustomMetro).toBe(false)
    expect(result.changes.map((change) => change.file)).toEqual([
      "src/global.css",
      "metro.config.js",
      "src/uniwind-types.d.ts",
      "components.json",
    ])
    // Metro writes the full file on its first start; until then, type-aware
    // lint and tsc need Uniwind's className props on React Native components.
    expect(readFileSync(file("src/uniwind-types.d.ts"), "utf8")).toBe(
      'import "uniwind/types"\n'
    )
    expect(readFileSync(file("src/global.css"), "utf8")).toContain(
      '@import "uniwind";'
    )
    expect(
      JSON.parse(readFileSync(file("components.json"), "utf8")).registries[
        "@fabricator"
      ]
    ).toBe("https://x.dev/r/fabricator/native/{name}.json")
  })

  it("embeds Inter and the code font through expo-font in app.json, once", () => {
    writeFileSync(file("app.json"), JSON.stringify({ expo: { plugins: [] } }))
    const result = writeNativeSetup(cwd, "https://x.dev")
    expect(result.needsFontConfig).toBe(false)
    expect(result.changes).toContainEqual({
      file: "app.json",
      action: "updated",
    })
    const app = readFileSync(file("app.json"), "utf8")
    expect(app).toContain("@expo-google-fonts/inter/600SemiBold")
    // Copy-in apps install the theme package under the registry's own scope.
    expect(app).toContain("@fabricator-ui/theme/fonts/GeistMonoCode-Medium.ttf")
    expect(readFileSync(file("global.css"), "utf8")).toContain(
      '@theme inline {\n  --font-mono: "Geist Mono Code";\n}'
    )
    expect(writeNativeSetup(cwd, "https://x.dev").changes).toEqual([])
    expect(readFileSync(file("app.json"), "utf8")).toBe(app)
    // A dynamic app config is the project's to change, and code stays in the
    // system's mono until it does: a font that isn't there draws proportional.
    rmSync(file("app.json"))
    rmSync(file("global.css"))
    expect(writeNativeSetup(cwd, "https://x.dev").needsFontConfig).toBe(true)
    expect(readFileSync(file("global.css"), "utf8")).not.toContain(
      "--font-mono"
    )
    // A mono the app's own theme sets stays.
    const own = '@import "tailwindcss";\n@theme {\n  --font-mono: Menlo;\n}\n'
    expect(withCodeFont(own)).toBe(own)
  })

  it("never overwrites a project's Metro config or components.json", () => {
    writeFileSync(file("metro.config.js"), "module.exports = {}\n")
    writeFileSync(file("components.json"), '{"style":"base-nova"}\n')
    const result = writeNativeSetup(cwd, "https://x.dev")
    expect(result.hasCustomMetro).toBe(true)
    expect(readFileSync(file("metro.config.js"), "utf8")).toBe(
      "module.exports = {}\n"
    )
    expect(readFileSync(file("components.json"), "utf8")).toBe(
      '{"style":"base-nova"}\n'
    )
  })

  it("gives an Expo app's tsconfig DOM iteration", () => {
    writeFileSync(
      file("tsconfig.json"),
      JSON.stringify({ extends: "expo/tsconfig.base" })
    )
    const result = writeNativeSetup(cwd, "https://x.dev")
    expect(result.changes).toContainEqual({
      file: "tsconfig.json",
      action: "updated",
    })
    expect(
      JSON.parse(readFileSync(file("tsconfig.json"), "utf8")).compilerOptions
    ).toEqual({ lib: ["DOM", "DOM.Iterable", "ESNext"] })
    expect(writeNativeSetup(cwd, "https://x.dev").changes).toEqual([])
  })

  it("keeps the Uniwind types Metro already generated", () => {
    mkdirSync(file("src"))
    writeFileSync(file("src/global.css"), ":root { --a: 1; }\n")
    writeFileSync(file("src/uniwind-types.d.ts"), "// generated\n")
    writeNativeSetup(cwd, "https://x.dev")
    expect(readFileSync(file("src/uniwind-types.d.ts"), "utf8")).toBe(
      "// generated\n"
    )
  })

  it("is safe to run twice", () => {
    writeNativeSetup(cwd, "https://x.dev")
    expect(writeNativeSetup(cwd, "https://x.dev").changes).toEqual([])
    expect(existsSync(file("global.css"))).toBe(true)
  })

  it("picks the registry by what the project is", () => {
    writeFileSync(
      file("package.json"),
      JSON.stringify({ dependencies: { expo: "~58.0.0" } })
    )
    expect(registryTemplateFor(cwd, "https://x.dev")).toBe(
      "https://x.dev/r/fabricator/native/{name}.json"
    )
    writeFileSync(
      file("package.json"),
      JSON.stringify({ dependencies: { next: "16.0.0" } })
    )
    expect(registryTemplateFor(cwd, "https://x.dev")).toBe(
      "https://x.dev/r/fabricator/{style}/{name}.json"
    )
  })
})

describe("buildExpoTsconfig", () => {
  const expo = {
    extends: "expo/tsconfig.base",
    compilerOptions: { strict: true, paths: { "@/*": ["./src/*"] } },
    include: ["**/*.ts", "**/*.tsx"],
  }

  it("adds DOM iteration to Expo's libraries", () => {
    // Expo's base has DOM without DOM.Iterable, and a dependency the calendar
    // installs ships TypeScript source that iterates a NodeList.
    expect(buildExpoTsconfig(expo)).toEqual({
      ...expo,
      compilerOptions: {
        ...expo.compilerOptions,
        lib: ["DOM", "DOM.Iterable", "ESNext"],
      },
    })
  })

  it("leaves a tsconfig with its own libraries or base alone", () => {
    expect(
      buildExpoTsconfig({
        ...expo,
        compilerOptions: { ...expo.compilerOptions, lib: ["ESNext"] },
      })
    ).toBeNull()
    expect(buildExpoTsconfig({ ...expo, extends: "./base.json" })).toBeNull()
  })
})
