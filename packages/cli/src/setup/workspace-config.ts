// A generated monorepo's root. Phase 0 of docs/plans/get-started-and-cli.md found
// what each package manager needs for Next and Expo to share a workspace: pnpm's
// isolated installs need nothing; the others need one React at Expo's pin, Babel 7
// (the template's ESLint package pulls Babel 8, which breaks Metro's), and bun its
// hoisted linker.

import type { Backend, PackageManager, Runner } from "@fabricator-ui/setup"
import { z } from "zod"

import { getBackendRootScripts } from "./backend"
import { buildDevScripts } from "./tooling"

const BABEL_RANGE = "^7.29.0"
export const BUN_HOISTED_CONFIG = '[install]\nlinker = "hoisted"\n'

export const REACT_TYPES_VERSION = "19.3.3"

type RootPackage = Record<string, unknown> & {
  scripts?: Record<string, string>
  overrides?: Record<string, string>
  resolutions?: Record<string, string>
}

/** The field that pins a version across the workspace. */
function pinField(packageManager: PackageManager) {
  return packageManager === "yarn" ? "resolutions" : "overrides"
}

export function withPins(
  pkg: RootPackage,
  packageManager: PackageManager,
  pins: Record<string, string>
): RootPackage {
  if (packageManager === "pnpm") return pkg
  const field = pinField(packageManager)
  return { ...pkg, [field]: { ...pkg[field], ...pins } }
}

/**
 * Native modules that must follow Expo's pins when peers are hoisted. Keep the
 * keyboard controller, Reanimated and worklets in step, and use Expo's SVG
 * version for the icons.
 */
const NATIVE_PEERS = [
  "react-native-keyboard-controller",
  "react-native-reanimated",
  "react-native-worklets",
  "react-native-svg",
]

/** Expo's pin for each of them, from its `bundledNativeModules.json`. */
export function getNativePeerPins(bundled: Record<string, unknown>) {
  return Object.fromEntries(
    NATIVE_PEERS.flatMap((name) => {
      const version = bundled[name]
      return typeof version === "string" ? [[name, version]] : []
    })
  )
}

/** The root of a monorepo with no web app, which shadcn's template can't make. */
export function buildWorkspaceRoot(name: string): RootPackage {
  return { name, private: true, workspaces: ["apps/*"] }
}

export const PNPM_WORKSPACE_CONFIG = "packages:\n  - apps/*\n"

export function buildRootPackage(
  pkg: RootPackage,
  {
    packageManager,
    hasWebApp,
    runner,
    hasDesktop,
    mobileReact,
    backend = "none",
  }: {
    packageManager: PackageManager
    /** apps/web, which `dev` starts. Without it there's only a mobile app. */
    hasWebApp: boolean
    runner: Runner
    hasDesktop: boolean
    /** The React version the Expo template pins, when there's a mobile app. */
    mobileReact?: string
    /** packages/backend, which `dev` starts beside the web app. */
    backend?: Backend
  }
): RootPackage {
  const hasBackend = backend !== "none"
  const backendScripts = hasBackend
    ? getBackendRootScripts(backend, packageManager)
    : undefined
  const withScripts: RootPackage = {
    ...pkg,
    scripts: {
      ...pkg.scripts,
      ...(hasWebApp
        ? buildDevScripts(runner, { hasDesktop, hasBackend })
        : backendScripts
          ? // No web app: `dev` is the backend, and the mobile app starts on its own.
            { dev: backendScripts["dev:backend"] }
          : {}),
      ...backendScripts,
      // Expo's CLI is interactive, so it starts in its own folder.
      ...(mobileReact
        ? { "dev:mobile": `cd apps/mobile && ${packageManager} run start` }
        : {}),
    },
  }
  if (!mobileReact) return withScripts
  return withPins(withScripts, packageManager, {
    react: mobileReact,
    "react-dom": mobileReact,
    // Two copies of React's types refuse each other's refs.
    ...(hasWebApp ? { "@types/react": REACT_TYPES_VERSION } : {}),
    "@babel/core": BABEL_RANGE,
  })
}

/** What apps/web needs for a window to load a static build of it. */
export function buildWebPackageForDesktop(
  pkg: RootPackage & { devDependencies?: Record<string, string> },
  packageManager: PackageManager
) {
  return {
    ...pkg,
    scripts: {
      ...pkg.scripts,
      "build:static": `cross-env FABRICATOR_DESKTOP=1 ${packageManager} run build`,
    },
    devDependencies: Object.fromEntries(
      Object.entries({ ...pkg.devDependencies, "cross-env": "10.1.0" }).sort(
        ([a], [b]) => a.localeCompare(b)
      )
    ),
  }
}

const WEB_TYPE_LIBRARIES = ["ESNext", "DOM", "DOM.Iterable"]

const nextWorkspaceTsconfigSchema = z.strictObject({
  $schema: z.string(),
  display: z.literal("Next.js"),
  extends: z.literal("./base.json"),
  compilerOptions: z.strictObject({
    plugins: z.tuple([z.strictObject({ name: z.literal("next") })]),
    module: z.literal("ESNext"),
    moduleResolution: z.literal("Bundler"),
    allowJs: z.literal(true),
    jsx: z.literal("preserve"),
    noEmit: z.literal(true),
  }),
})

/** Next checks the shared UI source with its own inherited libraries. */
export function buildNextWorkspaceTsconfig(current: unknown) {
  const parsed = nextWorkspaceTsconfigSchema.safeParse(current)
  if (!parsed.success) return null
  return {
    ...parsed.data,
    compilerOptions: {
      ...parsed.data.compilerOptions,
      lib: WEB_TYPE_LIBRARIES,
    },
  }
}

/** A tsconfig's text, comments and all, with ES2022's library raised a year. */
export function withEs2023Library(source: string) {
  return source.replace(/("lib"\s*:\s*\[[^\]]*")ES2022(?=[".])/i, "$1ES2023")
}

const TYPESCRIPT_CONFIG_PACKAGE = "@workspace/typescript-config"

/**
 * The tsconfig.json every workspace extends, in place of the Next.js
 * template's packages/typescript-config. Every workspace is bundled (Next,
 * Vite, Expo, Tauri), so one Bundler-resolution base fits them all, and
 * nothing emits. Its own `include` is the root's files, such as vite.config.ts.
 */
export const ROOT_TSCONFIG = {
  compilerOptions: {
    target: "ES2022",
    lib: WEB_TYPE_LIBRARIES,
    module: "ESNext",
    moduleResolution: "Bundler",
    moduleDetection: "force",
    resolveJsonModule: true,
    isolatedModules: true,
    esModuleInterop: true,
    strict: true,
    noUncheckedIndexedAccess: true,
    skipLibCheck: true,
    noEmit: true,
  },
  include: ["*.ts"],
}

/** What each template config added to the base, kept on the workspace. */
const FOLDED_OPTIONS = {
  nextjs: { allowJs: true, jsx: "preserve" },
  "react-library": { jsx: "react-jsx", noUncheckedSideEffectImports: false },
} as const

/**
 * A workspace's tsconfig, extending the root one instead of the config
 * package. Null when it extends anything else.
 */
export function extendRootTsconfig(
  current: unknown,
  from: keyof typeof FOLDED_OPTIONS
) {
  const parsed = z
    .looseObject({
      extends: z.literal(`${TYPESCRIPT_CONFIG_PACKAGE}/${from}.json`),
      compilerOptions: z.record(z.string(), z.unknown()).optional(),
    })
    .safeParse(current)
  if (!parsed.success) return null
  return {
    ...parsed.data,
    extends: "../../tsconfig.json",
    compilerOptions: {
      ...FOLDED_OPTIONS[from],
      ...parsed.data.compilerOptions,
    },
  }
}

/** Whether the config package is the template's, so folding loses nothing. */
export function isTemplateTypescriptConfig(files: {
  root: unknown
  nextjs: unknown
  reactLibrary: unknown
}) {
  return (
    z
      .strictObject({
        extends: z.literal(`${TYPESCRIPT_CONFIG_PACKAGE}/base.json`),
      })
      .safeParse(files.root).success &&
    buildNextWorkspaceTsconfig(files.nextjs) !== null &&
    buildReactLibraryTsconfig(files.reactLibrary) !== null
  )
}

/** A manifest without the folded config package. */
export function withoutTypescriptConfigPackage<
  T extends Record<string, unknown>,
>(pkg: T): T {
  const devDependencies = z
    .record(z.string(), z.string())
    .safeParse(pkg.devDependencies)
  if (
    !devDependencies.success ||
    !(TYPESCRIPT_CONFIG_PACKAGE in devDependencies.data)
  ) {
    return pkg
  }
  const { [TYPESCRIPT_CONFIG_PACKAGE]: _folded, ...rest } = devDependencies.data
  return { ...pkg, devDependencies: rest }
}

// The template's packages/typescript-config/react-library.json, exactly.
const reactLibraryTsconfigSchema = z.strictObject({
  $schema: z.string(),
  display: z.literal("React Library"),
  extends: z.literal("./base.json"),
  compilerOptions: z.strictObject({ jsx: z.literal("react-jsx") }),
})

/**
 * packages/ui typed the way the registry is written. base.json is NodeNext
 * with ES2022, so extensionless imports and findLast fail there, though the
 * apps' bundlers build both. Nothing declares *.css here as next-env.d.ts does
 * for the app, so TS 6 rejects stylesheet imports the bundlers handle. Null for
 * any other shape.
 */
export function buildReactLibraryTsconfig(current: unknown) {
  const parsed = reactLibraryTsconfigSchema.safeParse(current)
  if (!parsed.success) return null
  return {
    ...parsed.data,
    compilerOptions: {
      ...parsed.data.compilerOptions,
      module: "ESNext",
      moduleResolution: "Bundler",
      lib: WEB_TYPE_LIBRARIES,
      noUncheckedSideEffectImports: false,
    },
  }
}
