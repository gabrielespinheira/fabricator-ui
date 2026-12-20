import { describe, expect, it } from "vitest"

import {
  buildBiomeConfig,
  buildBunConfig,
  buildDevScripts,
  buildFixCommands,
  buildRootToolingScripts,
  buildViteConfig,
  getGeneratedPaths,
  getRegistryPaths,
  getRootToolingDevDependencies,
  stripEslintAndPrettier,
  toBunTaskScripts,
  toViteTaskScripts,
  withoutTurboTasks,
  withTurboLintTask,
} from "./tooling"

describe("stripEslintAndPrettier", () => {
  it("drops the template's ESLint and Prettier packages and scripts", () => {
    expect(
      stripEslintAndPrettier({
        name: "web",
        scripts: {
          dev: "next dev",
          lint: "eslint",
          format: 'prettier --write "**/*.{ts,tsx}"',
        },
        dependencies: { next: "16.4.5" },
        devDependencies: {
          "@eslint/js": "^10",
          "@next/eslint-plugin-next": "^16",
          "@workspace/eslint-config": "workspace:*",
          eslint: "^10",
          "eslint-plugin-react-hooks": "^7",
          globals: "^17",
          prettier: "^3",
          "prettier-plugin-tailwindcss": "^0.8",
          "typescript-eslint": "^8",
          "@tanstack/eslint-config": "^0.3",
          typescript: "^5",
        },
      })
    ).toEqual({
      name: "web",
      scripts: { dev: "next dev" },
      dependencies: { next: "16.4.5" },
      devDependencies: { typescript: "^5" },
    })
  })

  it("leaves a package without them alone", () => {
    const pkg = { name: "ui", devDependencies: { typescript: "^5" } }
    expect(stripEslintAndPrettier(pkg)).toEqual(pkg)
  })
})

describe("buildFixCommands", () => {
  it("fixes what each toolchain can, from the root's own binary", () => {
    expect(buildFixCommands("biome", "/app")).toEqual([
      {
        command: "/app/node_modules/.bin/biome",
        args: ["check", "--write", "."],
      },
    ])
    expect(buildFixCommands("vite-plus", "/app")).toEqual([
      { command: "/app/node_modules/.bin/vp", args: ["check", "--fix"] },
    ])
  })

  it("formats after Bun's lint fixes, so the formatter has the last word", () => {
    expect(buildFixCommands("bun", "/app")).toEqual([
      { command: "bun", args: ["lint", "--fix"] },
      { command: "bun", args: ["fmt"] },
    ])
  })
})

describe("withoutTurboTasks", () => {
  it("removes the lint and format tasks the toolchain now runs from the root", () => {
    expect(
      withoutTurboTasks({
        tasks: {
          build: {},
          lint: { dependsOn: ["^lint"] },
          format: {},
          dev: {},
        },
      })
    ).toEqual({ tasks: { build: {}, dev: {} } })
  })
})

describe("toViteTaskScripts", () => {
  it("runs Turborepo's tasks with Vite+ instead, in every package", () => {
    expect(
      toViteTaskScripts({
        build: "turbo build",
        lint: "turbo lint",
        typecheck: "turbo run typecheck",
        dev: "vp run --filter web dev",
        check: "biome check .",
      })
    ).toEqual({
      build: "vp run -r build",
      lint: "vp run -r lint",
      typecheck: "vp run -r typecheck",
      dev: "vp run --filter web dev",
      check: "biome check .",
    })
  })
})

describe("toBunTaskScripts", () => {
  it("runs Turborepo's tasks with bun run --filter instead", () => {
    expect(
      toBunTaskScripts({
        build: "turbo build",
        typecheck: "turbo run typecheck",
        dev: "bun run --filter web dev",
        check: "bun fmt --check && bun lint",
      })
    ).toEqual({
      build: "bun run --filter '*' build",
      typecheck: "bun run --filter '*' typecheck",
      dev: "bun run --filter web dev",
      check: "bun fmt --check && bun lint",
    })
  })
})

describe("buildDevScripts", () => {
  it("starts the web app, and a backend or window beside it, with Bun", () => {
    expect(buildDevScripts("bun", { hasDesktop: false })).toEqual({
      dev: "bun run --filter web dev",
    })
    expect(
      buildDevScripts("bun", { hasDesktop: true, hasBackend: true })
    ).toEqual({
      dev: "bun run --parallel --filter web --filter @workspace/backend dev",
      "dev:desktop": "bun run --parallel --filter web --filter desktop dev",
    })
  })
})

describe("withTurboLintTask", () => {
  it("adds a lint task beside the template's", () => {
    expect(withTurboLintTask({ tasks: { build: {} } })).toEqual({
      tasks: { build: {}, lint: { dependsOn: ["^lint"] } },
    })
  })
})

describe("buildRootToolingScripts", () => {
  it("runs Bun's built-in tools, with nothing to install", () => {
    expect(buildRootToolingScripts("bun")).toEqual({
      format: "bun fmt",
      check: "bun fmt --check && bun lint",
    })
    expect(getRootToolingDevDependencies("bun")).toEqual({})
  })

  it("runs Biome and Vite+ once, from the root", () => {
    expect(buildRootToolingScripts("biome")).toEqual({
      lint: "biome lint .",
      format: "biome format --write .",
      check: "biome check .",
    })
    expect(buildRootToolingScripts("vite-plus")).toEqual({
      lint: "vp lint",
      format: "vp fmt",
      check: "vp check",
    })
  })
})

describe("the toolchain configs", () => {
  it("keeps the template's Prettier style in Biome, and reads Tailwind's CSS", () => {
    const config = JSON.parse(buildBiomeConfig({ registryPaths: [] }))
    expect(config.javascript.formatter).toMatchObject({
      semicolons: "asNeeded",
      quoteStyle: "double",
      trailingCommas: "es5",
    })
    expect(config.css.parser.tailwindDirectives).toBe(true)
    expect(config.vcs.useIgnoreFile).toBe(true)
    // Biome's preset is its recommended rules; `recommended` is deprecated.
    expect(config.linter).toEqual({ enabled: true })
  })

  it("lets Fabricator's native components take a string in Biome", () => {
    const config = JSON.parse(
      buildBiomeConfig({ registryPaths: [], hasExpoApp: true })
    )
    expect(config.linter.rules.correctness.noReactNativeRawText).toBe("off")
  })

  it("sorts Tailwind classes against packages/ui's stylesheet in Vite+", () => {
    const config = buildViteConfig({ hasWebApp: true, registryPaths: [] })
    expect(config).toContain('from "vite-plus"')
    expect(config).toContain("packages/ui/src/styles/globals.css")
    expect(
      buildViteConfig({ hasWebApp: false, registryPaths: [] })
    ).not.toContain("sortTailwindcss")
  })

  it("keeps Vite+'s formatter and linter off installed registry code", () => {
    const config = buildViteConfig({
      hasWebApp: true,
      registryPaths: ["packages/ui/src", "apps/mobile/src/global.css"],
    })
    expect(config).toContain(
      'const registryPatterns = ["packages/ui/src/**","apps/mobile/src/global.css"]'
    )
    expect(config).toContain(
      "fmt: {\n    ignorePatterns: [...ignorePatterns, ...registryPatterns],"
    )
    expect(config).toContain(
      "lint: {\n    ignorePatterns: [...ignorePatterns, ...registryPatterns],"
    )
  })

  it("types an empty registry list, which the type check can't infer", () => {
    expect(buildViteConfig({ hasWebApp: true, registryPaths: [] })).toContain(
      "const registryPatterns: string[] = []"
    )
  })

  it("keeps the template's Prettier style in bun fmt, with type-checked lint", () => {
    const config = buildBunConfig({ hasWebApp: true, registryPaths: [] })
    expect(config).toContain('[fmt]\nsemi = false\ntrailingComma = "es5"\n')
    expect(config).toContain("[lint]\ntypeAware = true\ntypeCheck = true\n")
    expect(config).toContain(
      '[fmt.sortTailwindcss]\nstylesheet = "packages/ui/src/styles/globals.css"'
    )
    expect(
      buildBunConfig({ hasWebApp: false, registryPaths: [] })
    ).not.toContain("sortTailwindcss")
  })

  it("keeps bun fmt and bun lint off installed registry code, from the root", () => {
    const config = buildBunConfig({
      hasWebApp: true,
      registryPaths: ["packages/ui/src", "apps/mobile/src/global.css"],
    })
    expect(config).toContain('  ".next/",\n')
    expect(config).toContain('  "/packages/ui/src/",\n')
    expect(config).toContain('  "/apps/mobile/src/global.css",\n')
    expect(config.match(/ignorePatterns = \[/g)).toHaveLength(2)
  })

  it("keeps Biome off installed registry code", () => {
    const config = JSON.parse(
      buildBiomeConfig({ registryPaths: ["packages/ui/src"] })
    )
    expect(config.files.includes).toContain("!packages/ui/src")
    expect(config.files.includes).toContain("!**/dist")
  })
})

describe("getGeneratedPaths", () => {
  it("is what each backend's CLI writes", () => {
    expect(getGeneratedPaths("convex")).toEqual([
      "packages/backend/convex/_generated",
    ])
    expect(getGeneratedPaths("supabase")).toEqual([
      "packages/backend/src/database.types.ts",
    ])
    expect(getGeneratedPaths("hono")).toEqual([])
    expect(getGeneratedPaths("none")).toEqual([])
  })

  it("keeps Bun, Vite+ and Biome off them", () => {
    const generatedPaths = getGeneratedPaths("convex")
    expect(
      buildBunConfig({ hasWebApp: true, registryPaths: [], generatedPaths })
    ).toContain('  "/packages/backend/convex/_generated/",\n')
    expect(
      buildBunConfig({
        hasWebApp: true,
        registryPaths: [],
        generatedPaths: getGeneratedPaths("supabase"),
      })
    ).toContain('  "/packages/backend/src/database.types.ts",\n')
    expect(
      buildViteConfig({ hasWebApp: true, registryPaths: [], generatedPaths })
    ).toContain('"packages/backend/convex/_generated/**"]')
    expect(
      JSON.parse(buildBiomeConfig({ registryPaths: [], generatedPaths })).files
        .includes
    ).toContain("!packages/backend/convex/_generated")
  })
})

describe("getRegistryPaths", () => {
  it("is packages/ui's source for a web app", () => {
    expect(
      getRegistryPaths({ hasWebSource: true, hasExpoSource: false })
    ).toEqual(["packages/ui/src"])
  })

  it("is the mobile app's ui, lib, hooks and merged stylesheet for Expo", () => {
    expect(
      getRegistryPaths({ hasWebSource: false, hasExpoSource: true })
    ).toEqual([
      "apps/mobile/src/components/ui",
      "apps/mobile/src/lib",
      "apps/mobile/src/hooks",
      "apps/mobile/src/global.css",
    ])
  })

  it("is nothing when the components come from npm packages", () => {
    expect(
      getRegistryPaths({ hasWebSource: false, hasExpoSource: false })
    ).toEqual([])
  })
})
