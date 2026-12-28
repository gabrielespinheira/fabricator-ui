// One project setup, chosen on /create or through the CLI's flags. The site
// shows what it will do and the CLI does it; neither keeps a copy of the rules.

import { z } from "zod"

import {
  AUTH_VALUES,
  BLOCK_FRAMEWORKS,
  BLOCK_VALUES,
  getAuthSetupError,
} from "./blocks"
// react-package imports this module, so read getPackageSetupError only inside
// functions: at module load it may not be defined yet.
import { getPackageSetupError } from "./react-package"

/** How components install: copied into the project, or as a package. */
export const DISTRIBUTIONS = ["source", "package"] as const

export const FRAMEWORKS = [
  {
    value: "next",
    label: "Next.js",
    description: "Full-stack React apps and sites.",
  },
  { value: "vite", label: "Vite", description: "Fast single-page apps." },
  {
    value: "start",
    label: "TanStack Start",
    description: "Full-stack React on TanStack Router.",
  },
  {
    value: "react-router",
    label: "React Router",
    description: "Full-stack React in framework mode.",
  },
  {
    value: "astro",
    label: "Astro",
    description: "Content sites with React islands.",
  },
  {
    value: "laravel",
    label: "Laravel",
    description: "PHP apps with Inertia and React.",
  },
  {
    value: "expo",
    label: "Expo",
    description: "iOS and Android apps with React Native.",
  },
] as const

export const FRAMEWORK_VALUES = [
  "next",
  "vite",
  "start",
  "react-router",
  "astro",
  "laravel",
  "expo",
] as const
export type Framework = (typeof FRAMEWORK_VALUES)[number]

/** The frameworks a monorepo's web app can use: each has a monorepo template. */
export const MONOREPO_FRAMEWORKS: readonly Framework[] = [
  "next",
  "vite",
  "start",
  "react-router",
  "astro",
]

export const BASE_VALUES = ["base"] as const
export type Base = (typeof BASE_VALUES)[number]

export const BASES = [
  {
    value: "base",
    label: "Base UI",
    description: "Recommended. Not sure? Keep this one.",
    isBeta: false,
  },
] as const

export const ICON_LIBRARY_VALUES = [
  "fabricator",
  "lucide",
  "tabler",
  "hugeicons",
  "phosphor",
  "remixicon",
] as const
export type IconLibrary = (typeof ICON_LIBRARY_VALUES)[number]

/** The look's `spinner`, the default first. A website test keeps it equal. */
export const SPINNER_VALUES = [
  "orbit",
  "ripple",
  "cascade",
  "wave",
  "pulse",
  "braid",
  "ring",
  "comet",
  "bounce",
  "equalizer",
  "flip",
  "scan",
  "quad-swap",
  "quad-fold",
  "tic-tac",
  "bloom",
  "checker",
  "diagonal",
  "triangle",
  "square",
  "rings",
  "hex",
] as const
export type SpinnerVariant = (typeof SPINNER_VALUES)[number]

/** The look's `iconStyle`, the default first. A website test keeps it equal. */
export const ICON_STYLE_VALUES = ["outline", "fill", "duotone"] as const
export type IconStyle = (typeof ICON_STYLE_VALUES)[number]

export const ASSISTANT_VALUES = [
  "claude",
  "cursor",
  "vscode",
  "codex",
  "opencode",
] as const
export type Assistant = (typeof ASSISTANT_VALUES)[number]

export const ASSISTANTS = [
  { value: "claude", label: "Claude Code" },
  { value: "cursor", label: "Cursor" },
  { value: "vscode", label: "GitHub Copilot" },
  { value: "codex", label: "Codex" },
  { value: "opencode", label: "OpenCode" },
] as const

export const PROJECT_KINDS = ["new", "monorepo", "existing"] as const
export type ProjectKind = (typeof PROJECT_KINDS)[number]

export const MOBILE_RUNTIME_VALUES = ["expo", "tauri"] as const
export const MOBILE_RUNTIMES = [
  { value: "expo", label: "React Native" },
  { value: "tauri", label: "Tauri" },
] as const

export const DESKTOP_RUNTIME_VALUES = ["none", "electron", "tauri"] as const
export type DesktopRuntime = (typeof DESKTOP_RUNTIME_VALUES)[number]

export const DESKTOP_RUNTIMES = [
  { value: "electron", label: "Electron" },
  { value: "tauri", label: "Tauri" },
] as const

/** The backend a monorepo keeps in packages/backend. */
export const BACKEND_VALUES = ["none", "convex", "supabase", "hono"] as const
export type Backend = (typeof BACKEND_VALUES)[number]

export const BACKENDS = [
  {
    value: "convex",
    label: "Convex",
    description: "A reactive database with functions in TypeScript.",
    needsDocker: true,
  },
  {
    value: "supabase",
    label: "Supabase",
    description: "Postgres with an instant API.",
    needsDocker: true,
  },
  {
    value: "hono",
    label: "Hono",
    description: "A typed HTTP API, on Bun or Node.",
    needsDocker: false,
  },
] as const satisfies readonly {
  value: Exclude<Backend, "none">
  label: string
  description: string
  needsDocker: boolean
}[]

export function getBackendLabel(backend: Exclude<Backend, "none">) {
  return BACKENDS.find(({ value }) => value === backend)?.label ?? backend
}

/** Convex and Supabase run their local stack in Docker; Hono is one process. */
export function backendNeedsDocker(backend: Backend) {
  return BACKENDS.some(
    ({ value, needsDocker }) => value === backend && needsDocker
  )
}

/** One toolchain lints and formats the whole monorepo. */
export const TOOLING_VALUES = [
  "bun",
  "vite-plus",
  "eslint-prettier",
  "biome",
] as const
export type Tooling = (typeof TOOLING_VALUES)[number]

export const TOOLINGS = [
  {
    value: "bun",
    label: "Bun",
    description: "bun lint, bun fmt and type checks, built in.",
  },
  {
    value: "vite-plus",
    label: "Vite+",
    description: "Oxlint, Oxfmt and type checks in one command.",
  },
  {
    value: "eslint-prettier",
    label: "ESLint + Prettier",
    description: "The most used pair, with the most plugins.",
  },
  {
    value: "biome",
    label: "Biome",
    description: "One fast tool that lints and formats.",
  },
] as const satisfies readonly {
  value: Tooling
  label: string
  description: string
}[]

/** What runs a monorepo's tasks (dev, build, typecheck) across its packages. */
export const RUNNER_VALUES = ["bun", "vite-plus", "turborepo"] as const
export type Runner = (typeof RUNNER_VALUES)[number]

export const RUNNERS = [
  {
    value: "bun",
    label: "Bun",
    description: "bun run --filter, nothing to install.",
  },
  {
    value: "vite-plus",
    label: "Vite+",
    description: "vp run, with caching built in.",
  },
  {
    value: "turborepo",
    label: "Turborepo",
    description: "Vercel's task runner, with remote caching.",
  },
] as const satisfies readonly {
  value: Runner
  label: string
  description: string
}[]

/**
 * What the templates ship. A setup that can't change its tooling (a single
 * project, an existing one) or its runner (no web app's tasks to fan out)
 * keeps these.
 */
export const TEMPLATE_TOOLING = "eslint-prettier" satisfies Tooling
export const TEMPLATE_RUNNER = "turborepo" satisfies Runner

export function getToolingLabel(tooling: Tooling) {
  return TOOLINGS.find(({ value }) => value === tooling)?.label ?? tooling
}

export const PACKAGE_MANAGERS = ["npm", "pnpm", "yarn", "bun"] as const
export type PackageManager = (typeof PACKAGE_MANAGERS)[number]

/** The Bun that has `bun lint`, which the Bun tooling and runner call. */
export const MIN_BUN_VERSION = "1.5.0"

/**
 * Bun's tooling and runner are Bun commands, so a project with either installs
 * with Bun too: one binary runs everything, and the scripts never name a tool
 * the person lacks. Takes a normalized setup.
 */
export function needsBun(setup: Pick<ProjectSetup, "tooling" | "runner">) {
  return setup.tooling === "bun" || setup.runner === "bun"
}

/** The package manager a setup installs with: Bun when its tools need Bun. */
export function getSetupPackageManager(
  setup: ProjectSetup,
  packageManager: PackageManager
): PackageManager {
  return needsBun(normalizeProjectSetup(setup)) ? "bun" : packageManager
}

export const DEFAULT_PROJECT_NAME = "fabricator-ui"

/** The Expo SDK the native registry is tested on. */
export const EXPO_SDK = 58

export const projectSetupSchema = z.object({
  project: z.enum(PROJECT_KINDS),
  distribution: z.enum(DISTRIBUTIONS).default("package"),
  name: z.string(),
  framework: z.enum(FRAMEWORK_VALUES),
  base: z.enum(BASE_VALUES),
  /** A website. Without one, a desktop app's web app is only its window's UI. */
  web: z.boolean(),
  mobile: z.boolean(),
  mobileRuntime: z.enum(MOBILE_RUNTIME_VALUES).default("expo"),
  desktop: z.enum(DESKTOP_RUNTIME_VALUES),
  appShell: z.boolean(),
  /** The App Shell's options that differ from the defaults, as URL params. */
  shell: z.record(z.string(), z.string()),
  sound: z.boolean(),
  components: z.enum(["starter", "all"]),
  assistants: z.array(z.enum(ASSISTANT_VALUES)),
  /** Fabricator UI's agent skill, for each assistant. */
  skill: z.boolean(),
  /** The official skills for the project's stack (agent-skills.ts). */
  stackSkills: z.boolean().default(true),
  /** Fabricator UI's design guide at the root of a new project. */
  designMd: z.boolean().default(true),
  /** Fabricator UI's section in a new project's AGENTS.md. */
  agentsMd: z.boolean().default(true),
  iconLibrary: z.enum(ICON_LIBRARY_VALUES),
  /** A new monorepo's linter and formatter. */
  tooling: z.enum(TOOLING_VALUES).default("bun"),
  /** What runs a monorepo's tasks, when it has a web app's to run. */
  runner: z.enum(RUNNER_VALUES).default("bun"),
  /** The look's values that differ from the defaults, as URL params. */
  look: z.record(z.string(), z.string()),
  /** A backend in packages/backend. Only a new monorepo has one. */
  backend: z.enum(BACKEND_VALUES).default("none"),
  /** Pages from the registry, each at its own route in the web app. */
  blocks: z.array(z.enum(BLOCK_VALUES)).default([]),
  /** Sign-in against the backend of the same name (blocks.ts). */
  auth: z.enum(AUTH_VALUES).default("none"),
})

export type ProjectSetup = z.infer<typeof projectSetupSchema>

export const DEFAULT_PROJECT_SETUP: ProjectSetup = {
  project: "monorepo",
  // The package where getPackageSetupError allows it; copy-in otherwise.
  distribution: "package",
  name: "",
  framework: "next",
  base: "base",
  web: true,
  mobile: false,
  mobileRuntime: "expo",
  desktop: "none",
  appShell: true,
  shell: {},
  sound: true,
  components: "starter",
  assistants: [],
  skill: true,
  stackSkills: true,
  designMd: true,
  agentsMd: true,
  iconLibrary: "fabricator",
  tooling: "bun",
  runner: "bun",
  look: {},
  backend: "none",
  blocks: [],
  auth: "none",
}

export function isWebFramework(framework: Framework) {
  return framework !== "expo"
}

export function projectName(setup: Pick<ProjectSetup, "name">) {
  return setup.name.trim() || DEFAULT_PROJECT_NAME
}

export function getFrameworkLabel(framework: Framework) {
  return FRAMEWORKS.find(({ value }) => value === framework)?.label ?? framework
}

export function getBaseLabel(base: Base) {
  return BASES.find(({ value }) => value === base)?.label ?? base
}

export function getAssistantLabel(assistant: Assistant) {
  return ASSISTANTS.find(({ value }) => value === assistant)?.label ?? assistant
}

function normalizeShell(
  shell: ProjectSetup["shell"],
  hasDesktop: boolean
): ProjectSetup["shell"] {
  // `window` and `fullscreen` only choose what the preview draws.
  const { window: _window, fullscreen: _fullscreen, ...rest } = shell
  if (hasDesktop) return rest
  const { glass: _glass, ...withoutGlass } = rest
  return withoutGlass.tabs === "titlebar"
    ? { ...withoutGlass, tabs: "main" }
    : withoutGlass
}

export type AppChoices = Pick<
  ProjectSetup,
  "project" | "framework" | "web" | "mobile" | "desktop"
> &
  Partial<Pick<ProjectSetup, "mobileRuntime" | "backend">>

/** Laravel is its own backend, and an existing project keeps its own. */
export function canHaveBackend(
  apps: Pick<AppChoices, "project" | "framework">
) {
  return apps.project !== "existing" && apps.framework !== "laravel"
}

/** Why a backend can't go with these apps, or null when it can. */
export function getBackendSetupError(
  apps: Pick<AppChoices, "project" | "framework" | "backend">
) {
  if (!apps.backend || apps.backend === "none") return null
  if (apps.framework === "laravel") {
    return "Laravel is its own backend. Choose another template for --backend."
  }
  if (apps.project === "new") {
    return "A backend lives in packages/backend, so it needs a monorepo. Drop --no-monorepo."
  }
  if (apps.project === "existing") {
    return "A backend is only set up in a new project."
  }
  return null
}

export function hasTauriMobile(
  apps: Pick<AppChoices, "mobile" | "mobileRuntime">
) {
  return apps.mobile && apps.mobileRuntime === "tauri"
}

export function hasExpoApp(
  apps: Pick<AppChoices, "framework" | "mobile" | "mobileRuntime">
) {
  return apps.framework === "expo" || (apps.mobile && !hasTauriMobile(apps))
}

export function getTauriMobileSetupError(apps: AppChoices) {
  if (apps.project === "existing" || !hasTauriMobile(apps)) return null
  if (apps.project !== "monorepo" || apps.framework !== "vite") {
    return "Tauri mobile requires a Vite monorepo. Use -t vite --monorepo --mobile-runtime tauri."
  }
  return null
}

const EXPO_ONLY: AppChoices = {
  project: "new",
  framework: "expo",
  web: false,
  mobile: false,
  desktop: "none",
}

/**
 * What a project's choices of apps come to. The Expo template is a plain Expo
 * project; a mobile app chosen alone keeps its monorepo, in apps/mobile. A
 * desktop app alone keeps apps/web, because its window renders it.
 */
export function resolveApps(choices: AppChoices): AppChoices {
  if (choices.project === "existing") {
    return { ...choices, web: true, mobile: false, desktop: "none" }
  }
  if (hasTauriMobile(choices)) return choices
  // A backend lives beside the apps, so any project with one is a monorepo.
  const hasBackend =
    (choices.backend ?? "none") !== "none" && canHaveBackend(choices)
  const project = hasBackend ? "monorepo" : choices.project
  const isExpo = choices.framework === "expo"
  const web = choices.web && !isExpo
  const mobile = choices.mobile || isExpo
  const framework = isExpo ? DEFAULT_PROJECT_SETUP.framework : choices.framework
  if (project === "new") {
    if (mobile) return EXPO_ONLY
    return { project: "new", framework, web: true, mobile, desktop: "none" }
  }
  const { desktop } = choices
  if (isExpo && desktop === "none" && !hasBackend) return EXPO_ONLY
  if (mobile && !web && desktop === "none") {
    return {
      project: "monorepo",
      framework: DEFAULT_PROJECT_SETUP.framework,
      web: false,
      mobile: true,
      desktop: "none",
    }
  }
  return {
    project: "monorepo",
    framework: MONOREPO_FRAMEWORKS.includes(framework)
      ? framework
      : DEFAULT_PROJECT_SETUP.framework,
    web: web || (!mobile && desktop === "none"),
    mobile,
    desktop,
  }
}

/** Only a new monorepo picks what lints and formats it. */
export function hasToolingChoice(apps: Pick<AppChoices, "project">) {
  return apps.project === "monorepo"
}

/** Only a monorepo with a web app's tasks to fan out picks what runs them. */
export function hasRunnerChoice(apps: AppChoices) {
  return apps.project === "monorepo" && hasWebApp(apps)
}

/** Whether the resolved apps include a web renderer. */
export function hasWebApp(apps: AppChoices) {
  if (apps.project === "monorepo")
    return apps.web || apps.desktop !== "none" || hasTauriMobile(apps)
  return isWebFramework(apps.framework)
}

/** Removes the states no project can be in, so the page and the command agree. */
export function normalizeProjectSetup(rawSetup: ProjectSetup): ProjectSetup {
  const setup = withAuthBackend(rawSetup)
  const apps = resolveApps(setup)
  return {
    ...setup,
    ...apps,
    // The package by default; copy-in where the project or framework can't
    // take it (the name is checked where it's typed).
    distribution:
      setup.distribution === "package" &&
      getPackageSetupError({ ...setup, ...apps, name: "" })
        ? "source"
        : setup.distribution,
    backend:
      apps.project === "monorepo" && canHaveBackend(apps)
        ? setup.backend
        : "none",
    mobileRuntime: hasTauriMobile(apps) ? "tauri" : "expo",
    base: hasWebApp(apps) ? setup.base : DEFAULT_PROJECT_SETUP.base,
    tooling: hasToolingChoice(apps) ? setup.tooling : TEMPLATE_TOOLING,
    runner: hasRunnerChoice(apps) ? setup.runner : TEMPLATE_RUNNER,
    shell: normalizeShell(setup.shell, apps.desktop !== "none"),
    assistants: ASSISTANT_VALUES.filter((assistant) =>
      setup.assistants.includes(assistant)
    ),
    blocks: canHaveBlocks(apps)
      ? BLOCK_VALUES.filter((block) => setup.blocks.includes(block))
      : [],
  }
}

/** The blocks are web pages, in a framework the CLI writes routes for. */
export function canHaveBlocks(apps: AppChoices) {
  return (
    apps.project === "existing" ||
    (hasWebApp(apps) && BLOCK_FRAMEWORKS.includes(apps.framework))
  )
}

/** A sign-in chosen alone brings its backend; one that can't be set up goes. */
function withAuthBackend(setup: ProjectSetup): ProjectSetup {
  if (setup.auth === "none") return setup
  if (getAuthSetupError(setup)) return { ...setup, auth: "none" }
  return setup.project === "existing"
    ? setup
    : { ...setup, backend: setup.auth }
}

/**
 * The look's params (registry/fabricator/look.ts LOOK_PARAM_NAMES, which a
 * website test keeps equal), each its own flag: `--primary violet`,
 * `--font-heading geist`.
 */
export const LOOK_KEYS = [
  "surface",
  "primary",
  "secondary",
  "info",
  "success",
  "warning",
  "destructive",
  "radius",
  "motion",
  "density",
  "loader",
  "spinner",
  "iconStyle",
  "font",
  "fontHeading",
] as const
export type LookKey = (typeof LOOK_KEYS)[number]

/** `fontHeading` → `--font-heading`. */
export function lookFlag(key: LookKey) {
  return `--${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`
}

/**
 * A look as flags, in LOOK_KEYS order. A key the look doesn't own stays in
 * `--look`, so nothing is lost.
 */
export function lookArgs(look: Record<string, string>) {
  const known = LOOK_KEYS.flatMap((key) =>
    look[key] === undefined ? [] : [lookFlag(key), look[key]]
  )
  const rest = Object.fromEntries(
    Object.entries(look).filter(
      ([key]) => !LOOK_KEYS.some((lookKey) => lookKey === key)
    )
  )
  return Object.keys(rest).length > 0
    ? [...known, "--look", writeKeyValues(rest)]
    : known
}

/** `{ radius: "large" }` → `radius=large`, the format of `--look` and `--shell`. */
export function writeKeyValues(values: Record<string, string>) {
  return Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join(",")
}

export function parseKeyValues(text: string): Record<string, string> {
  const values: Record<string, string> = {}
  for (const pair of text.split(",")) {
    if (!pair) continue
    const [key, value, ...rest] = pair.split("=")
    if (!key || value === undefined || rest.length > 0) {
      throw new Error(`Expected key=value, got "${pair}".`)
    }
    values[key] = value
  }
  return values
}
