// The setup page (/create): its choices as URL state, and the shared setup they
// turn into. What a setup does and the command that does it are in
// @fabricator-ui/setup, which the CLI runs.

import {
  type AppChoices,
  ASSISTANT_VALUES,
  AUTH_PROVIDERS,
  AUTH_VALUES,
  BACKEND_VALUES,
  BASE_VALUES,
  BASES,
  BLOCK_VALUES,
  CLI_PACKAGE,
  DEFAULT_PROJECT_SETUP,
  DESKTOP_RUNTIME_VALUES,
  DISTRIBUTIONS,
  formatCommand,
  type Framework,
  FRAMEWORK_VALUES,
  getAuthSetupError,
  getPackageSetupError,
  getSetupPackageManager,
  ICON_LIBRARY_VALUES,
  type IconLibrary,
  MOBILE_RUNTIME_VALUES,
  needsBun,
  normalizeProjectSetup,
  type PackageManager,
  planSetup,
  type ProjectSetup,
  resolveApps,
  RUNNER_VALUES,
  toCliArgs,
  TOOLING_VALUES,
} from "@fabricator-ui/setup"
import {
  createLoader,
  createSerializer,
  type inferParserType,
  parseAsArrayOf,
  parseAsBoolean,
  parseAsString,
  parseAsStringLiteral,
} from "nuqs"

import {
  DEFAULT_LOOK,
  type FabricatorLook,
  lookToSearchParams,
  parseLook,
} from "@/registry/fabricator/look"
import { normalizeInstallOptions } from "@/app/(view)/app-shell/_lib/app-shell-source"
import {
  type PlaygroundOptions,
  playgroundParsers,
  type ShellProject,
} from "@/app/(view)/app-shell/_lib/options"

export {
  ASSISTANTS,
  AUTH_PROVIDERS,
  AUTH_VALUES,
  BACKENDS,
  BLOCKS,
  canHaveBackend,
  canHaveBlocks,
  DEFAULT_PROJECT_NAME,
  DESKTOP_RUNTIMES,
  forPackageManager,
  FRAMEWORKS,
  hasWebApp,
  MONOREPO_FRAMEWORKS,
  PACKAGE_MANAGERS,
  resolveApps,
  TOOLINGS,
  RUNNERS,
  type Assistant,
  type AuthProviderName,
  type Backend,
  type BlockName,
  type DesktopRuntime,
  type Framework,
  type PackageManager,
  type ProjectKind,
  type Tooling,
  type Runner,
} from "@fabricator-ui/setup"

export const SETUP_BASES = BASES
export const ICON_LIBRARY_NAMES = ICON_LIBRARY_VALUES
export type IconLibraryName = IconLibrary

/** Where the page starts from. A new project is always a monorepo. */
export const STARTING_POINTS = ["monorepo", "existing"] as const

export function isIconLibraryName(value: unknown): value is IconLibraryName {
  return ICON_LIBRARY_NAMES.some((name) => name === value)
}

export const CLI = `npx ${CLI_PACKAGE}`

/**
 * The page's choices as URL state (nuqs). The look, sound and icon library
 * live in the site settings instead, so the whole site previews them; the share
 * link adds them (setupToParams).
 */
export const setupParsers = {
  /** Old links' `new`, a single project, falls back to a new monorepo. */
  project: parseAsStringLiteral(STARTING_POINTS).withDefault("monorepo"),
  /** The package by default; copy-in where it can't go (isPackageSetup). */
  distribution: parseAsStringLiteral(DISTRIBUTIONS).withDefault("package"),
  framework: parseAsStringLiteral(FRAMEWORK_VALUES).withDefault("next"),
  /** The new project's folder; blank means the default. */
  name: parseAsString.withDefault(""),
  /** The apps to make. */
  web: parseAsBoolean.withDefault(true),
  mobile: parseAsBoolean.withDefault(false),
  mobileRuntime: parseAsStringLiteral(MOBILE_RUNTIME_VALUES).withDefault(
    "expo"
  ),
  desktop: parseAsStringLiteral(DESKTOP_RUNTIME_VALUES).withDefault("none"),
  /** packages/backend, in a new monorepo. */
  backend: parseAsStringLiteral(BACKEND_VALUES).withDefault("none"),
  /** Sign-in with the backend's own auth (withSignIn keeps the two in step). */
  auth: parseAsStringLiteral(AUTH_VALUES).withDefault("none"),
  /** Pages from the registry's blocks. */
  blocks: parseAsArrayOf(parseAsStringLiteral(BLOCK_VALUES)).withDefault([]),
  /** What lints and formats a new monorepo. */
  tooling: parseAsStringLiteral(TOOLING_VALUES).withDefault(
    DEFAULT_PROJECT_SETUP.tooling
  ),
  /** What runs a monorepo's tasks. */
  runner: parseAsStringLiteral(RUNNER_VALUES).withDefault(
    DEFAULT_PROJECT_SETUP.runner
  ),
  base: parseAsStringLiteral(BASE_VALUES).withDefault("base"),
  /** Install the App Shell with the options in `shell`. */
  appShell: parseAsBoolean.withDefault(true),
  /** "all" adds every component; "starter" keeps what the setup installs. */
  components: parseAsStringLiteral(["starter", "all"] as const).withDefault(
    "starter"
  ),
  assistants: parseAsArrayOf(
    parseAsStringLiteral(ASSISTANT_VALUES)
  ).withDefault([]),
  /** Fabricator UI's agent skill. */
  skill: parseAsBoolean.withDefault(true),
  /** The official skills for the stack's frameworks, backend and tools. */
  stackSkills: parseAsBoolean.withDefault(true),
  /** A new project's DESIGN.md and its section of AGENTS.md. */
  designMd: parseAsBoolean.withDefault(true),
  agentsMd: parseAsBoolean.withDefault(true),
}

export type SetupChoices = inferParserType<typeof setupParsers>

export type Setup = SetupChoices & {
  iconLibrary: IconLibraryName
  look: FabricatorLook
  /** Install the interface sounds. */
  sound: boolean
  /** The App Shell's options, URL state of their own. */
  shell: PlaygroundOptions
}

export const DEFAULT_SETUP: Setup = {
  ...createLoader(setupParsers)(new URLSearchParams()),
  iconLibrary: "fabricator",
  look: DEFAULT_LOOK,
  sound: true,
  shell: createLoader(playgroundParsers)(new URLSearchParams()),
}

const serializeChoices = createSerializer(setupParsers)
const loadChoices = createLoader(setupParsers)
const serializeShell = createSerializer(playgroundParsers)
/** Share links have always carried the sound as `sound`. */
const loadSound = createLoader({
  sound: parseAsBoolean.withDefault(DEFAULT_SETUP.sound),
})
const loadShell = createLoader(playgroundParsers)

/** Web only: React Native projects have one source, with no base. */
export function isNativeFramework(framework: Framework) {
  return framework === "expo"
}

/** The apps a setup makes, which the App Shell step's options are for. */
export function getShellProject(setup: AppChoices): ShellProject {
  const { project, framework, web, mobile, desktop } = resolveApps(setup)
  return {
    hasWeb: web,
    hasMobile: mobile || (project === "new" && isNativeFramework(framework)),
    hasDesktop: desktop !== "none",
  }
}

function paramsToRecord(params: URLSearchParams) {
  return Object.fromEntries(params)
}

/**
 * Why the package can't serve these apps, whatever the name: then the setup
 * copies components in, as the CLI does (normalizeProjectSetup).
 */
export function getPackageAppsError(choices: AppChoices) {
  return getPackageSetupError({ ...choices, name: "" })
}

/**
 * Whether the icons need the components' source: the package is built with
 * Fabricator Icons. The CLI's `--icons` follows the same rule
 * (validatePackageFlags).
 */
export function needsSourceForIcons({
  iconLibrary,
}: Pick<Setup, "iconLibrary">) {
  return iconLibrary !== DEFAULT_SETUP.iconLibrary
}

/**
 * Whether the setup installs the package: chosen, and the apps and the
 * icons allow it.
 */
export function isPackageSetup(
  setup: AppChoices & Pick<Setup, "distribution" | "iconLibrary">
) {
  return (
    setup.distribution === "package" &&
    !getPackageAppsError(setup) &&
    !needsSourceForIcons(setup)
  )
}

/** Whether these apps can have sign-in, whichever backend they use now. */
export function canHaveSignIn(choices: AppChoices) {
  return !getAuthSetupError({ ...choices, backend: "none", auth: "convex" })
}

/**
 * The sign-ins to offer: the chosen backend's own, or none without one. An
 * existing project isn't asked for its backend, so it's offered them all.
 */
export function getSignIns({
  project,
  backend,
}: Pick<SetupChoices, "project" | "backend">) {
  return AUTH_PROVIDERS.filter(
    ({ value }) => project === "existing" || value === backend
  )
}

/** The choices without a sign-in their backend can't give, as a link can ask. */
export function withOfferedSignIn(choices: SetupChoices): SetupChoices {
  const isOffered = getSignIns(choices).some(
    ({ value }) => value === choices.auth
  )
  return isOffered ? choices : { ...choices, auth: "none" }
}

/** Keeps a chosen sign-in when the backend changes to one with its own. */
export function withSignIn(
  choices: SetupChoices,
  patch: Partial<SetupChoices>
): Partial<SetupChoices> {
  const next = { ...choices, ...patch }
  if (next.auth === "none") return patch
  const [signIn] = getSignIns(next)
  if (next.project === "existing" || signIn?.value === next.auth) return patch
  return { ...patch, auth: signIn?.value ?? "none" }
}

/** The setup the command and the plan are written from. */
export function toProjectSetup(setup: Setup): ProjectSetup {
  const isPackage = isPackageSetup(setup)
  const target =
    setup.project === "monorepo" && setup.desktop !== "none"
      ? { desktop: setup.desktop }
      : {}
  return {
    ...DEFAULT_PROJECT_SETUP,
    project: setup.project,
    distribution: isPackage ? "package" : "source",
    name: setup.name,
    framework: setup.framework,
    base: isPackage ? DEFAULT_PROJECT_SETUP.base : setup.base,
    web: setup.web,
    mobile: setup.mobile,
    mobileRuntime: setup.mobileRuntime,
    desktop: setup.desktop,
    backend: setup.backend,
    auth: setup.auth,
    blocks: setup.blocks,
    tooling: setup.tooling,
    runner: setup.runner,
    appShell: setup.appShell,
    sound: setup.sound,
    components: isPackage ? DEFAULT_PROJECT_SETUP.components : setup.components,
    assistants: setup.assistants,
    skill: setup.skill,
    stackSkills: setup.stackSkills,
    designMd: setup.designMd,
    agentsMd: setup.agentsMd,
    iconLibrary: setup.iconLibrary,
    look: paramsToRecord(
      lookToSearchParams(
        // Only Fabricator's icons have styles.
        needsSourceForIcons(setup)
          ? { ...setup.look, iconStyle: DEFAULT_LOOK.iconStyle }
          : setup.look
      )
    ),
    shell: paramsToRecord(
      new URLSearchParams(
        serializeShell(normalizeInstallOptions(setup.shell, target))
      )
    ),
  }
}

/** The one command a setup turns into. */
export function buildSetupCommand(
  setup: Setup,
  packageManager: PackageManager
) {
  const projectSetup = toProjectSetup(setup)
  return formatCommand(
    toCliArgs(projectSetup),
    getSetupPackageManager(projectSetup, packageManager)
  )
}

/** Bun lints or runs the tasks, so the command runs with Bun's `bunx`. */
export function setupNeedsBun(setup: Setup) {
  return needsBun(normalizeProjectSetup(toProjectSetup(setup)))
}

/** The command, then each flag with its value. */
export function getCommandParts(command: string) {
  const parts = command.split(/ (?=--?[a-z])/)
  const cliIndex = parts.findIndex((part) => part.includes(CLI_PACKAGE))
  return [parts.slice(0, cliIndex + 1).join(" "), ...parts.slice(cliIndex + 1)]
}

/**
 * The command with a flag to a line. The backslashes carry it on in bash, zsh
 * and fish; Windows' shells don't read them, so there it's copied as one line.
 */
export function getCommandLines(command: string) {
  const parts = getCommandParts(command)
  return parts.map(
    (part, index) =>
      `${index > 0 ? "  " : ""}${part}${index < parts.length - 1 ? " \\" : ""}`
  )
}

export function getSetupPlan(setup: Setup) {
  return planSetup(toProjectSetup(setup))
}

// --- Share link -------------------------------------------------------------

/** The setup as URL params; only what differs from the defaults. */
export function setupToParams(setup: Setup) {
  const params = new URLSearchParams(
    serializeChoices({ ...setup, name: setup.name.trim() || null })
  )
  for (const [key, value] of new URLSearchParams(serializeShell(setup.shell))) {
    params.set(key, value)
  }
  if (setup.iconLibrary !== DEFAULT_SETUP.iconLibrary) {
    params.set("iconLibrary", setup.iconLibrary)
  }
  if (setup.sound !== DEFAULT_SETUP.sound) {
    params.set("sound", String(setup.sound))
  }
  for (const [key, value] of lookToSearchParams(setup.look)) {
    params.set(key, value)
  }
  return params
}

/** Links from before `monorepo` became a starting point and assistants a list. */
function migrateOldParams(params: URLSearchParams) {
  const next = new URLSearchParams(params)
  if (next.get("monorepo") === "true" && !next.has("project")) {
    next.set("project", "monorepo")
  }
  const assistant = next.get("assistant")
  if (assistant && assistant !== "none" && !next.has("assistants")) {
    next.set("assistants", assistant)
  }
  return next
}

/** Reads a share link; anything unknown keeps its default. */
export function parseSetupParams(rawParams: URLSearchParams): Setup {
  const params = migrateOldParams(rawParams)
  const iconLibrary = params.get("iconLibrary")
  // The mobile demo pairs a tint older sites can read with the full surface.
  const surface = params.get("surfaceExact")
  if (surface && parseLook(new URLSearchParams({ surface })).success) {
    params.set("surface", surface)
  }
  const look = parseLook(params)
  return {
    ...loadChoices(params),
    shell: loadShell(params),
    iconLibrary: isIconLibraryName(iconLibrary)
      ? iconLibrary
      : DEFAULT_SETUP.iconLibrary,
    look: look.success ? look.look : DEFAULT_SETUP.look,
    sound: loadSound(params).sound,
  }
}
