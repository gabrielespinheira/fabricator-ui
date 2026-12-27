import { execFileSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"
import {
  projectName,
  type ProjectSetup,
  REACT_PACKAGE,
  REACT_PACKAGE_TAILWIND,
  THEME_PACKAGE,
} from "@fabricator-ui/setup"
import { z } from "zod"

import { writeWebPages } from "../mount/pages"
import { REACT_PACKAGE_VERSION } from "./package-install"
import { writePackageShell } from "./package-shell"
import { getThemeDependencies, writeThemeFile } from "./package-theme"
import type { SetupContext } from "./steps"
import {
  buildReactEslintConfig,
  PRETTIER_CONFIG,
  PRETTIER_IGNORE,
  REACT_ESLINT_DEPENDENCIES,
  TOOLING_VERSIONS,
} from "./tooling"
import {
  buildWorkspaceRoot,
  PNPM_WORKSPACE_CONFIG,
  REACT_TYPES_VERSION,
} from "./workspace-config"

const FRAMEWORK_DEPENDENCIES = { next: "16.5.3", vite: "8.4.6" }
const TAILWIND_VERSION = "4.3.5"
const REACT_VERSION = "19.3.1"
const TYPE_DEPENDENCIES = {
  "@types/react": REACT_TYPES_VERSION,
  "@types/react-dom": "19.3.0",
  "@types/node": "26.6.12",
  typescript: "6.0.3",
}
const STARTER = `import { Button } from "${REACT_PACKAGE}/button"

export default function Home() {
  return (
    <main className="flex flex-col items-start gap-4 p-6">
      <h1 className="type-h2">Get started with Fabricator UI</h1>
      <Button>Get started</Button>
    </main>
  )
}
`
// The app's Tailwind compiles its own classes against the package's theme;
// each component the app imports brings its own compiled CSS.
const STYLES = `@import "tailwindcss";
@import "${REACT_PACKAGE_TAILWIND}";

body {
  background: var(--background);
  color: var(--foreground);
}
`
const NEXT_POSTCSS = `export default { plugins: { "@tailwindcss/postcss": {} } }
`
const VITE_CONFIG = `import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"

export default defineConfig({
  base: process.env.FABRICATOR_DESKTOP === "1" ? "./" : "/",
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      // The components keep Next.js's "use client"; a Vite bundle drops it.
      onwarn(warning, warn) {
        if (warning.code !== "MODULE_LEVEL_DIRECTIVE") warn(warning)
      },
    },
  },
})
`
const SOUNDS_IMPORT = `import { SoundEffects } from "${REACT_PACKAGE}/sound-effects"`
const ROOT_IMPORT = `import { FabricatorRoot } from "${REACT_PACKAGE}/fabricator-root"`

function nextLayout({ appShell, sound }: ProjectSetup, fontImports: string[]) {
  const body = [
    "        <FabricatorRoot theme={theme}>",
    ...(appShell
      ? ["          <AppShellRoot>{children}</AppShellRoot>"]
      : ["          {children}"]),
    ...(sound ? ["          <SoundEffects />"] : []),
    "        </FabricatorRoot>",
  ]
  return [
    ...fontImports.map((spec) => `import "${spec}"`),
    'import type { Metadata } from "next"',
    'import type { ReactNode } from "react"',
    `import { getThemeAttributes } from "${THEME_PACKAGE}"`,
    ROOT_IMPORT,
    ...(sound ? [SOUNDS_IMPORT] : []),
    "",
    ...(appShell
      ? ['import { AppShellRoot } from "../components/app-shell-root"']
      : []),
    'import { theme } from "../fabricator.theme"',
    'import "./globals.css"',
    "",
    "export const metadata: Metadata = {",
    '  title: "Fabricator UI",',
    '  description: "A React web project using Fabricator UI components.",',
    "}",
    "",
    "export default function Layout({ children }: { children: ReactNode }) {",
    "  return (",
    '    <html lang="en" {...getThemeAttributes(theme)}>',
    "      <body>",
    ...body,
    "      </body>",
    "    </html>",
    "  )",
    "}",
    "",
  ].join("\n")
}

const VITE_DOCUMENT = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Fabricator UI</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`
function viteEntry({ appShell, sound }: ProjectSetup, fontImports: string[]) {
  const app = appShell
    ? ["    <AppShellRoot>", "      <App />", "    </AppShellRoot>"]
    : ["    <App />"]
  return [
    ...fontImports.map((spec) => `import "${spec}"`),
    'import { createRoot } from "react-dom/client"',
    ROOT_IMPORT,
    ...(sound ? [SOUNDS_IMPORT] : []),
    "",
    'import App from "./app"',
    ...(appShell
      ? ['import { AppShellRoot } from "./components/app-shell-root"']
      : []),
    'import { theme } from "./fabricator.theme"',
    'import "./index.css"',
    "",
    'const root = document.getElementById("root")',
    'if (!root) throw new Error("Missing application root")',
    "createRoot(root).render(",
    "  <FabricatorRoot theme={theme}>",
    ...app,
    ...(sound ? ["    <SoundEffects />"] : []),
    "  </FabricatorRoot>",
    ")",
    "",
  ].join("\n")
}

const marker = z.object({
  name: z.string(),
  fabricatorDistribution: z.literal("package"),
})

export function checkPackageScaffold(root: string, name: string) {
  if (!existsSync(root) || readdirSync(root).length === 0) return
  const manifest = path.join(root, "package.json")
  const existing =
    existsSync(manifest) &&
    marker.safeParse(JSON.parse(readFileSync(manifest, "utf8")))
  if (!existing || !existing.success || existing.data.name !== name) {
    throw new Error(
      `Choose an empty project directory. ${root} already contains files.`
    )
  }
}

function writeStarterFile(root: string, filename: string, value: string) {
  const target = path.join(root, filename)
  if (existsSync(target)) return
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, value, { flag: "wx" })
}

function json(value: object) {
  return `${JSON.stringify(value, null, 2)}\n`
}

export async function scaffoldPackageWeb(context: SetupContext) {
  const { root, webDir, setup, packageManager } = context
  const { framework } = setup
  if (framework !== "vite" && framework !== "next")
    throw new Error("Choose Next.js or Vite for a package scaffold.")
  const name = projectName(setup)
  checkPackageScaffold(root, name)
  const themeDependencies = getThemeDependencies(setup.look)
  const isNext = framework === "next"
  const managerVersion = execFileSync(packageManager, ["--version"], {
    encoding: "utf8",
  }).trim()
  writeStarterFile(
    root,
    "package.json",
    json({
      ...buildWorkspaceRoot(name),
      packageManager: `${packageManager}@${managerVersion}`,
      fabricatorDistribution: "package",
      scripts: {
        build: "turbo build",
        lint: "turbo lint",
        typecheck: "turbo typecheck",
        format: 'prettier --write "apps/**/*.{ts,tsx,css}"',
      },
      devDependencies: {
        turbo: "2.11.17",
        prettier: TOOLING_VERSIONS.prettier,
      },
    })
  )
  if (packageManager === "pnpm")
    writeStarterFile(root, "pnpm-workspace.yaml", PNPM_WORKSPACE_CONFIG)
  writeStarterFile(
    root,
    ".gitignore",
    "node_modules\n.next\ndist\n.turbo\n.DS_Store\n"
  )
  if (setup.runner === "turborepo")
    writeStarterFile(
      root,
      "turbo.json",
      json({
        tasks: {
          dev: { persistent: true, cache: false },
          build: { outputs: [".next/**", "!.next/cache/**", "dist/**"] },
          lint: {},
          typecheck: {},
        },
      })
    )
  if (setup.tooling === "eslint-prettier") {
    writeStarterFile(root, ".prettierrc", PRETTIER_CONFIG)
    writeStarterFile(root, ".prettierignore", PRETTIER_IGNORE)
    writeStarterFile(
      webDir,
      "eslint.config.js",
      buildReactEslintConfig([".next", "dist"])
    )
  }
  writeStarterFile(
    webDir,
    "package.json",
    json({
      name: "web",
      private: true,
      type: "module",
      scripts: {
        dev: isNext ? "next dev" : "vite",
        build: isNext ? "next build" : "tsc --noEmit && vite build",
        typecheck: "tsc --noEmit",
        ...(setup.tooling === "eslint-prettier" && { lint: "eslint ." }),
      },
      dependencies: {
        [REACT_PACKAGE]: REACT_PACKAGE_VERSION,
        ...themeDependencies.versions,
        react: REACT_VERSION,
        "react-dom": REACT_VERSION,
        ...(isNext && { next: FRAMEWORK_DEPENDENCIES.next }),
      },
      devDependencies: {
        ...TYPE_DEPENDENCIES,
        tailwindcss: TAILWIND_VERSION,
        ...(isNext
          ? { "@tailwindcss/postcss": TAILWIND_VERSION }
          : {
              vite: FRAMEWORK_DEPENDENCIES.vite,
              "@tailwindcss/vite": TAILWIND_VERSION,
            }),
        ...(setup.tooling === "eslint-prettier" && REACT_ESLINT_DEPENDENCIES),
      },
    })
  )
  writeStarterFile(
    webDir,
    "tsconfig.json",
    json({
      compilerOptions: {
        target: "ES2022",
        lib: ["DOM", "DOM.Iterable", "ESNext"],
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        module: "ESNext",
        moduleResolution: "Bundler",
        jsx: "react-jsx",
        ...(isNext
          ? {
              allowJs: true,
              incremental: true,
              esModuleInterop: true,
              resolveJsonModule: true,
              isolatedModules: true,
              plugins: [{ name: "next" }],
            }
          : { types: ["vite/client"] }),
      },
      include: [
        "**/*.ts",
        "**/*.tsx",
        ...(isNext ? [".next/types/**/*.ts", ".next/dev/types/**/*.ts"] : []),
      ],
      exclude: ["node_modules"],
    })
  )
  if (isNext) {
    writeStarterFile(
      webDir,
      "next.config.ts",
      'import type { NextConfig } from "next"\n\nconst nextConfig: NextConfig = {}\n\nexport default nextConfig\n'
    )
    writeStarterFile(webDir, "postcss.config.mjs", NEXT_POSTCSS)
    writeStarterFile(webDir, "app/page.tsx", STARTER)
    writeStarterFile(webDir, "app/globals.css", STYLES)
    writeStarterFile(
      webDir,
      "app/layout.tsx",
      nextLayout(setup, themeDependencies.fontImports)
    )
  } else {
    writeStarterFile(webDir, "vite.config.ts", VITE_CONFIG)
    writeStarterFile(webDir, "index.html", VITE_DOCUMENT)
    writeStarterFile(webDir, "src/app.tsx", STARTER)
    writeStarterFile(webDir, "src/index.css", STYLES)
    writeStarterFile(
      webDir,
      "src/main.tsx",
      viteEntry(setup, themeDependencies.fontImports)
    )
  }
  if (setup.appShell) {
    await writePackageShell(
      context,
      webDir,
      framework,
      isNext ? "components" : "src/components"
    )
    if (isNext) context.notes.push(...writeWebPages(webDir, framework))
  }
  // After the starter files: the theme goes in src/ when there is one.
  writeThemeFile(webDir, setup.look, context.notes)
}
