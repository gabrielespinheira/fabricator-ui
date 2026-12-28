// A new monorepo's linter and formatter. The source templates ship ESLint and
// Prettier (React Router's only Prettier); Bun, Biome and Vite+ replace both and
// run once from the root. Versions are the ones this CLI was tested with.

import path from "node:path"
import type { Backend, Runner, Tooling } from "@fabricator-ui/setup"

export const TOOLING_VERSIONS = {
  biome: "2.6.12",
  vitePlus: "1.12.0",
  prettier: "3.10.3",
  eslint: "10.17.0",
  /** eslint-config-expo's React plugin doesn't load in ESLint 10 yet. */
  expoEslint: "9.39.5",
  eslintJs: "10.0.1",
  eslintConfigExpo: "58.0.4",
  eslintPluginReactHooks: "7.1.1",
  eslintPluginReactRefresh: "0.5.8",
  globals: "17.15.1",
  typescriptEslint: "8.77.0",
} as const

export type PackageJson = Record<string, unknown> & {
  scripts?: Record<string, string>
  devDependencies?: Record<string, string>
}

type TurboJson = Record<string, unknown> & {
  tasks?: Record<string, unknown>
}

/** ESLint, Prettier and the packages that exist only for them. */
function isLintOrFormatPackage(name: string) {
  return (
    name.includes("eslint") || name.includes("prettier") || name === "globals"
  )
}

/** A workspace package without the template's ESLint and Prettier. */
export function stripEslintAndPrettier(pkg: PackageJson): PackageJson {
  const { scripts, devDependencies, ...rest } = pkg
  const next: PackageJson = { ...rest }
  if (scripts) {
    const { lint: _lint, format: _format, ...kept } = scripts
    next.scripts = kept
  }
  if (devDependencies) {
    next.devDependencies = Object.fromEntries(
      Object.entries(devDependencies).filter(
        ([name]) => !isLintOrFormatPackage(name)
      )
    )
  }
  return next
}

/** Lint and format run once from the root, so Turborepo no longer fans them out. */
export function withoutTurboTasks(turbo: TurboJson): TurboJson {
  if (!turbo.tasks) return turbo
  const { lint: _lint, format: _format, ...tasks } = turbo.tasks
  return { ...turbo, tasks }
}

function toTaskScripts(
  scripts: Record<string, string>,
  run: (task: string) => string
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(scripts).map(([name, command]) => {
      const task = /^turbo (?:run )?([\w:-]+)$/.exec(command)?.[1]
      return [name, task ? run(task) : command]
    })
  )
}

/** `turbo build` → `vp run -r build`: the same task in every package, in order. */
export function toViteTaskScripts(scripts: Record<string, string>) {
  return toTaskScripts(scripts, (task) => `vp run -r ${task}`)
}

/**
 * `turbo build` → `bun run --filter '*' build`: every package that has the
 * script, each after the workspace packages it depends on. The root isn't one.
 */
export function toBunTaskScripts(scripts: Record<string, string>) {
  return toTaskScripts(scripts, (task) => `bun run --filter '*' ${task}`)
}

export const VITE_PLUS_DEPENDENCY = { "vite-plus": TOOLING_VERSIONS.vitePlus }

/** The root scripts that start apps, written for the monorepo's task runner. */
export function buildDevScripts(
  runner: Runner,
  {
    hasDesktop,
    hasBackend = false,
  }: { hasDesktop: boolean; hasBackend?: boolean }
) {
  if (runner === "bun") {
    // --parallel starts both at once: web depends on the backend, and a
    // dependency's `dev` never finishes.
    return {
      dev: hasBackend
        ? "bun run --parallel --filter web --filter @workspace/backend dev"
        : "bun run --filter web dev",
      ...(hasDesktop
        ? {
            "dev:desktop":
              "bun run --parallel --filter web --filter desktop dev",
          }
        : {}),
    }
  }
  if (runner === "vite-plus") {
    return {
      dev: hasBackend
        ? "vp run --parallel --filter web --filter @workspace/backend dev"
        : "vp run --filter web dev",
      ...(hasDesktop
        ? {
            "dev:desktop":
              "vp run --parallel --filter web --filter desktop dev",
          }
        : {}),
    }
  }
  return {
    // A plain `turbo dev` would launch Expo and a window too.
    dev: hasBackend
      ? "turbo run dev --filter=web --filter=@workspace/backend"
      : "turbo run dev --filter=web",
    ...(hasDesktop
      ? { "dev:desktop": "turbo run dev --filter=web --filter=desktop" }
      : {}),
  }
}

/** React Router's template has no lint task; ESLint adds one. */
export function withTurboLintTask(turbo: TurboJson): TurboJson {
  return { ...turbo, tasks: { ...turbo.tasks, lint: { dependsOn: ["^lint"] } } }
}

export function buildRootToolingScripts(
  tooling: Exclude<Tooling, "eslint-prettier">
): Record<string, string> {
  if (tooling === "bun") {
    // Lint type-checks too (bunfig.toml's typeCheck), as `vp check` does.
    // No `lint` script: `bun lint` is the command, and a `lint` script that
    // calls it runs itself forever on a Bun before 1.5.
    return {
      format: "bun fmt",
      check: "bun fmt --check && bun lint",
    }
  }
  if (tooling === "biome") {
    return {
      lint: "biome lint .",
      format: "biome format --write .",
      check: "biome check .",
    }
  }
  return { lint: "vp lint", format: "vp fmt", check: "vp check" }
}

/**
 * What each toolchain fixes on its own: formatting, imports, safe lint fixes.
 * Every command runs, in order, even after one reports what it can't fix.
 */
export function buildFixCommands(
  tooling: Exclude<Tooling, "eslint-prettier">,
  root: string
): { command: string; args: string[] }[] {
  const bin = path.join(root, "node_modules/.bin")
  if (tooling === "bun") {
    // Lint fixes first, so the formatter has the last word.
    return [
      { command: "bun", args: ["lint", "--fix"] },
      { command: "bun", args: ["fmt"] },
    ]
  }
  return tooling === "biome"
    ? [{ command: path.join(bin, "biome"), args: ["check", "--write", "."] }]
    : [{ command: path.join(bin, "vp"), args: ["check", "--fix"] }]
}

export function getRootToolingDevDependencies(
  tooling: Exclude<Tooling, "eslint-prettier">
): Record<string, string> {
  if (tooling === "bun") return {}
  return tooling === "biome"
    ? { "@biomejs/biome": TOOLING_VERSIONS.biome }
    : VITE_PLUS_DEPENDENCY
}

/** Build output, generated and native folders no tool should read. */
const IGNORED_FOLDERS = [
  ".astro",
  ".expo",
  ".next",
  ".output",
  ".react-router",
  ".tanstack",
  ".turbo",
  "*.icon",
  "android",
  "build",
  "dist",
  "ios",
]

/**
 * Where `add` and `update` write registry code in a new monorepo. The project's
 * own linter and formatter leave these alone: a reformat or lint fix would
 * rewrite every installed file, and `update` would overwrite it all again.
 * The CLI also merges tokens into the stylesheet by matching rules as written.
 */
export function getRegistryPaths({
  hasWebSource,
  hasExpoSource,
}: {
  hasWebSource: boolean
  hasExpoSource: boolean
}): string[] {
  return [
    // packages/ui holds the web components, their libs, hooks and stylesheet.
    ...(hasWebSource ? ["packages/ui/src"] : []),
    // The mobile app's own screens live in src/app and src/components.
    ...(hasExpoSource
      ? [
          "apps/mobile/src/components/ui",
          "apps/mobile/src/lib",
          "apps/mobile/src/hooks",
          "apps/mobile/src/global.css",
        ]
      : []),
  ]
}

/**
 * Files a backend's own CLI writes. A reformat would show as a change on every
 * run of `convex dev` or `db:types`.
 */
export function getGeneratedPaths(backend: Backend): string[] {
  if (backend === "convex") return ["packages/backend/convex/_generated"]
  if (backend === "supabase") return ["packages/backend/src/database.types.ts"]
  return []
}

function toGlob(registryPath: string) {
  return path.extname(registryPath) ? registryPath : `${registryPath}/**`
}

/**
 * The template's Prettier style, in Biome, with Tailwind's CSS understood.
 * With an Expo app, raw text in JSX is allowed: Fabricator's native components
 * draw a string child in <Text> themselves (`<Button>Save</Button>`), and
 * Expo's own ESLint config has no such rule.
 */
export function buildBiomeConfig({
  registryPaths,
  generatedPaths = [],
  hasExpoApp = false,
}: {
  registryPaths: readonly string[]
  generatedPaths?: readonly string[]
  hasExpoApp?: boolean
}) {
  const config = {
    $schema: `https://biomejs.dev/schemas/${TOOLING_VERSIONS.biome}/schema.json`,
    vcs: { enabled: true, clientKind: "git", useIgnoreFile: true },
    files: {
      includes: [
        "**",
        ...IGNORED_FOLDERS.map((folder) => `!**/${folder}`),
        ...registryPaths.map((registryPath) => `!${registryPath}`),
        ...generatedPaths.map((generatedPath) => `!${generatedPath}`),
      ],
    },
    formatter: {
      enabled: true,
      indentStyle: "space",
      indentWidth: 2,
      lineWidth: 80,
      lineEnding: "lf",
    },
    javascript: {
      formatter: {
        quoteStyle: "double",
        semicolons: "asNeeded",
        trailingCommas: "es5",
      },
    },
    css: { parser: { tailwindDirectives: true } },
    linter: hasExpoApp
      ? {
          enabled: true,
          rules: { correctness: { noReactNativeRawText: "off" } },
        }
      : { enabled: true },
    assist: { actions: { source: { organizeImports: "on" } } },
  }
  return `${JSON.stringify(config, null, 2)}\n`
}

function toTomlArray(values: readonly string[]) {
  return `[\n${values.map((value) => `  ${JSON.stringify(value)},`).join("\n")}\n]`
}

/**
 * The template's Prettier style for `bun fmt`, and `bun lint` with type-aware
 * rules and type checks, in `bunfig.toml`. Ignore patterns are `.gitignore`
 * lines relative to the file; a leading slash anchors one to the root.
 */
export function buildBunConfig({
  hasWebApp,
  registryPaths,
  generatedPaths = [],
}: {
  hasWebApp: boolean
  registryPaths: readonly string[]
  generatedPaths?: readonly string[]
}) {
  const ignorePatterns = toTomlArray([
    ...IGNORED_FOLDERS.map((folder) => `${folder}/`),
    // Fabricator UI's code, as `fabcli add` and `update` write it. Kept
    // out so an update replaces exactly what it installed.
    ...[...registryPaths, ...generatedPaths].map((ignored) =>
      path.extname(ignored) ? `/${ignored}` : `/${ignored}/`
    ),
  ])
  const tailwind = hasWebApp
    ? `
[fmt.sortTailwindcss]
stylesheet = "packages/ui/src/styles/globals.css"
functions = ["cn", "cva"]
`
    : ""
  return `# bun fmt and bun lint read these. \`bun fmt --doctor\` and
# \`bun lint --doctor\` show what each one runs.
[fmt]
semi = false
trailingComma = "es5"
ignorePatterns = ${ignorePatterns}
${tailwind}
[lint]
typeAware = true
typeCheck = true
ignorePatterns = ${ignorePatterns}
`
}

/** The template's Prettier style in Oxfmt, and Oxlint with type checks. */
export function buildViteConfig({
  hasWebApp,
  registryPaths,
  generatedPaths = [],
}: {
  hasWebApp: boolean
  registryPaths: readonly string[]
  generatedPaths?: readonly string[]
}) {
  const ignorePatterns = JSON.stringify([
    ...IGNORED_FOLDERS.map((folder) => `**/${folder}/**`),
    ...generatedPaths.map(toGlob),
  ])
  const registryPatterns = JSON.stringify(registryPaths.map(toGlob))
  const tailwind = hasWebApp
    ? `
    sortTailwindcss: {
      stylesheet: "packages/ui/src/styles/globals.css",
      functions: ["cn", "cva"],
    },`
    : ""
  return `import { defineConfig } from "vite-plus"

const ignorePatterns = ${ignorePatterns}

// Fabricator UI's code, as \`fabcli add\` and \`update\` write it. Kept out
// of formatting and linting so an update replaces exactly what it installed.
const registryPatterns${registryPaths.length === 0 ? ": string[]" : ""} = ${registryPatterns}

export default defineConfig({
  fmt: {
    ignorePatterns: [...ignorePatterns, ...registryPatterns],
    semi: false,
    singleQuote: false,
    trailingComma: "es5",
    printWidth: 80,${tailwind}
  },
  lint: {
    ignorePatterns: [...ignorePatterns, ...registryPatterns],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
})
`
}

/** Expo's flat config, leaving installed registry files to the registry. */
export function buildExpoEslintConfig(hasSource: boolean) {
  const registryPaths = getRegistryPaths({
    hasWebSource: false,
    hasExpoSource: hasSource,
  }).map((registryPath) => path.posix.relative("apps/mobile", registryPath))
  const ignores = ["dist/*", ...registryPaths]
  return `// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config")
const expoConfig = require("eslint-config-expo/flat")

module.exports = defineConfig([expoConfig, { ignores: ${JSON.stringify(ignores)} }])
`
}

export const EXPO_ESLINT_DEPENDENCIES = {
  eslint: TOOLING_VERSIONS.expoEslint,
  "eslint-config-expo": TOOLING_VERSIONS.eslintConfigExpo,
}

/** The Vite template's ESLint config, for React Router, which ships none. */
export function buildReactEslintConfig(ignores: string[]) {
  return `import js from "@eslint/js"
import globals from "globals"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import tseslint from "typescript-eslint"
import { defineConfig, globalIgnores } from "eslint/config"

export default defineConfig([
  globalIgnores(${JSON.stringify(ignores)}),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
])
`
}

export const REACT_ESLINT_DEPENDENCIES = {
  "@eslint/js": TOOLING_VERSIONS.eslintJs,
  eslint: TOOLING_VERSIONS.eslint,
  "eslint-plugin-react-hooks": TOOLING_VERSIONS.eslintPluginReactHooks,
  "eslint-plugin-react-refresh": TOOLING_VERSIONS.eslintPluginReactRefresh,
  globals: TOOLING_VERSIONS.globals,
  "typescript-eslint": TOOLING_VERSIONS.typescriptEslint,
}

/** The template's Prettier style, for a monorepo that has no template. */
export const PRETTIER_CONFIG = `${JSON.stringify(
  {
    endOfLine: "lf",
    semi: false,
    singleQuote: false,
    tabWidth: 2,
    trailingComma: "es5",
    printWidth: 80,
  },
  null,
  2
)}\n`

export const PRETTIER_IGNORE = `${IGNORED_FOLDERS.map((folder) => `${folder}/`).join("\n")}\nnode_modules/\n`
