// `create` and `init`'s flags, as a setup. The site writes them with toCliArgs,
// and a test parses what it writes.

import {
  ASSISTANT_VALUES,
  type Auth,
  AUTH_PROVIDERS,
  BACKEND_VALUES,
  BLOCK_VALUES,
  canHaveBlocks,
  DEFAULT_PROJECT_SETUP,
  getAuthSetupError,
  getBackendSetupError,
  getPackageSetupError,
  getTauriMobileSetupError,
  ICON_STYLE_VALUES,
  isAuthBackend,
  LOOK_KEYS,
  lookFlag,
  type LookKey,
  parseKeyValues,
  type ProjectSetup,
  projectSetupSchema,
  resolveApps,
  SPINNER_VALUES,
  TEMPLATE_RUNNER,
  TEMPLATE_TOOLING,
} from "@fabricator-ui/setup"
import { type Command, Option } from "commander"

import { logger } from "../utils/logger"

type LookFlags = Partial<Record<LookKey, string>> & {
  look?: string
  /** The radius under its name before 0.14. */
  shape?: string
}

export type SetupFlags = LookFlags & {
  distribution?: string
  template?: string
  base?: string
  monorepo?: boolean
  web?: boolean
  mobile?: boolean
  mobileRuntime?: string
  desktop?: string
  tooling?: string
  runner?: string
  backend?: string
  /** A provider, or true for the chosen backend's own. */
  auth?: string | boolean
  blocks?: string
  shell?: string | boolean
  icons?: string
  sounds?: boolean
  all?: boolean
  agents?: string
  skill?: boolean
  stackSkills?: boolean
  designMd?: boolean
  agentsMd?: boolean
}

// A colour is a name or any hex (registry/fabricator/look.ts); the theme
// keeps its hue and strength and sets the lightness for contrast.
const LOOK_HELP: Record<LookKey, [string, string]> = {
  surface: ["<colour>", "tint the surfaces: a name like slate, or a hex"],
  primary: [
    "<colour>",
    'buttons, links and focus: a name like violet, or a hex like "#7c3aed"',
  ],
  secondary: ["<colour>", "soft buttons: a name like teal, or a hex"],
  info: ["<colour>", "a blue: sky, blue, indigo, or a hex"],
  success: ["<colour>", "a green: lime, green, emerald, or a hex"],
  warning: ["<colour>", "an orange to yellow: orange, amber, yellow, or a hex"],
  destructive: ["<colour>", "a red: rose, red, orange, or a hex"],
  radius: ["<size>", "small, medium (default), large or xlarge"],
  motion: ["<speed>", "smooth, default, snappy, instant or off"],
  density: ["<density>", "compact, default or spacious"],
  loader: ["<loader>", "skeleton (default) or blueprint"],
  spinner: [
    "<pattern>",
    `the pattern every Spinner draws: ${SPINNER_VALUES.join(", ").replace("orbit", "orbit (default)")}`,
  ],
  iconStyle: [
    "<style>",
    "Fabricator's icons: outline (default), fill or duotone",
  ],
  font: ["<typeface>", "inter (default), geist, sf-pro or noto-sans"],
  fontHeading: ["<typeface>", "headings in another typeface"],
}

/** The theme's flags, one per look param, under their own heading. */
export function addLookOptions(command: Command, scope = "") {
  for (const key of LOOK_KEYS) {
    const [value, description] = LOOK_HELP[key]
    command.addOption(
      new Option(`${lookFlag(key)} ${value}`, description + scope).helpGroup(
        "Theme:"
      )
    )
  }
  command.addOption(new Option("--shape <shape>").hideHelp())
  return command.addOption(
    new Option(
      "--look <values>",
      `the whole theme in one value, as key=value pairs: primary=violet,radius=large${scope}`
    ).helpGroup("Theme:")
  )
}

/** The look the flags ask for: `--look`, then each param's flag on top. */
export function lookFromFlags(flags: LookFlags): Record<string, string> {
  const { shape, ...look } = flags.look ? parseKeyValues(flags.look) : {}
  const radius = flags.shape ?? look.radius ?? shape
  if (radius !== undefined) look.radius = radius
  for (const key of LOOK_KEYS) {
    const value = flags[key]
    if (value !== undefined) look[key] = value
  }
  const { spinner, iconStyle } = look
  if (
    spinner !== undefined &&
    !SPINNER_VALUES.some((value) => value === spinner)
  ) {
    throw new Error(
      `Unknown spinner "${spinner}". Choose one of: ${SPINNER_VALUES.join(", ")}.`
    )
  }
  if (
    iconStyle !== undefined &&
    !ICON_STYLE_VALUES.some((value) => value === iconStyle)
  ) {
    throw new Error(
      `Unknown icon style "${iconStyle}". Choose one of: ${ICON_STYLE_VALUES.join(", ")}.`
    )
  }
  return look
}

export function hasLookFlags(flags: LookFlags) {
  return (
    Boolean(flags.look) ||
    flags.shape !== undefined ||
    LOOK_KEYS.some((key) => flags[key] !== undefined)
  )
}

export function addSetupOptions(command: Command) {
  addLookOptions(command)
  return command
    .option(
      "--distribution <mode>",
      "package (default where it fits) or source, to copy components in"
    )
    .option("--shell [options]", "the App Shell, with key=value options")
    .option("--no-shell", "skip the App Shell")
    .option("--icons <library>", "an icon library other than Fabricator's")
    .option("--sounds", "add the interface sounds")
    .option("--no-sounds", "skip the interface sounds")
    .option(
      "--auth [provider]",
      "sign-in pages that work: convex (Convex Auth) or supabase (default: the backend's own)"
    )
    .option(
      "--blocks <names>",
      `pages to start from, comma-separated: ${BLOCK_VALUES.slice(0, 3).join(", ")}, … (fabcli add lists them all)`
    )
    .option("--all", "add every component")
    .option(
      "--agents <assistants>",
      `AI assistants, comma-separated: ${ASSISTANT_VALUES.join(", ")}`
    )
    .option("--no-skill", "don't install the Fabricator UI skill for --agents")
    .option(
      "--no-stack-skills",
      "don't install the official skills for the project's stack for --agents"
    )
    .option("--no-design-md", "don't write DESIGN.md in a new project")
    .option(
      "--no-agents-md",
      "don't write Fabricator UI's section of AGENTS.md in a new project"
    )
}

function parseAssistants(value: string | undefined) {
  return value ? value.split(",").filter(Boolean) : []
}

function shellOptions(shell: SetupFlags["shell"]) {
  return typeof shell === "string" ? parseKeyValues(shell) : {}
}

function commonFields(flags: SetupFlags) {
  const look = lookFromFlags(flags)
  if (look.iconStyle && flags.icons && flags.icons !== "fabricator")
    throw new Error(
      `--icon-style draws Fabricator's icons, so it can't go with --icons ${flags.icons}. Leave one of them out.`
    )
  return {
    distribution: flags.distribution ?? DEFAULT_PROJECT_SETUP.distribution,
    look,
    shell: shellOptions(flags.shell),
    assistants: parseAssistants(flags.agents),
    skill: flags.skill ?? true,
    stackSkills: flags.stackSkills ?? true,
    designMd: flags.designMd ?? true,
    agentsMd: flags.agentsMd ?? true,
    components: flags.all ? "all" : "starter",
    blocks: parseBlocks(flags.blocks),
    iconLibrary: flags.icons ?? DEFAULT_PROJECT_SETUP.iconLibrary,
    base: flags.base ?? DEFAULT_PROJECT_SETUP.base,
  }
}

/**
 * The package unless asked for copy-in. Without --distribution, a project the
 * package can't serve (a framework, a lone app, --icons) falls back to copy-in
 * and says why; with `--distribution package` that's an error.
 */
function validatePackageFlags(setup: ProjectSetup, flags: SetupFlags) {
  if (setup.distribution === "source") return setup
  const issue = getPackageSetupError(setup)
  // --all is a no-op here: the package already has every component.
  const hasOtherIcons = setup.iconLibrary !== "fabricator"
  if (flags.distribution === undefined && (issue || hasOtherIcons)) {
    logger.info(
      `Copying components into the project: ${issue ?? "--icons needs it"}`
    )
    return { ...setup, distribution: "source" as const }
  }
  if (issue) throw new Error(issue)
  if (hasOtherIcons) throw new Error("--icons requires --distribution source.")
  return setup
}

/** A monorepo, unless told otherwise or the template can't be one. */
function getCreateProject({
  monorepo,
  template,
  mobile,
  mobileRuntime,
  desktop,
}: SetupFlags) {
  if (monorepo !== undefined) return monorepo ? "monorepo" : "new"
  return template === "laravel" && !mobile && !mobileRuntime && !desktop
    ? "new"
    : "monorepo"
}

const BACKEND_CHOICES = BACKEND_VALUES.filter((value) => value !== "none")

function parseBackend(value: string | undefined) {
  if (value === undefined) return DEFAULT_PROJECT_SETUP.backend
  const backend = BACKEND_VALUES.find((choice) => choice === value)
  if (!backend) {
    throw new Error(
      `Unknown backend "${value}". Choose ${BACKEND_CHOICES.slice(0, -1).join(", ")} or ${BACKEND_CHOICES.at(-1)}.`
    )
  }
  return backend
}

function parseBlocks(value: string | undefined) {
  const names = (value ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
  return names.map((name) => {
    const block = BLOCK_VALUES.find((choice) => choice === name)
    if (block) return block
    throw new Error(
      `No block named "${name}" to start from. Use ${BLOCK_VALUES.join(", ")}. For sign-in use --auth.`
    )
  })
}

/** `--auth` alone takes the backend's; what the project uses, for `init`. */
function parseAuth(
  value: SetupFlags["auth"],
  backend: string | undefined
): Auth {
  if (!value) return "none"
  const name = value === true ? backend : value
  const provider = AUTH_PROVIDERS.find((choice) => choice.value === name)
  if (provider) return provider.value
  throw new Error(
    value === true
      ? "--auth needs a backend. Use --auth convex or --auth supabase."
      : `Unknown sign-in "${value}". Choose convex or supabase.`
  )
}

/** Everything is on unless a flag says otherwise. */
export function setupFromCreateFlags(
  name: string | undefined,
  flags: SetupFlags
): ProjectSetup {
  const setup = projectSetupSchema.parse({
    ...DEFAULT_PROJECT_SETUP,
    ...commonFields(flags),
    project: getCreateProject(flags),
    name: name ?? "",
    framework:
      flags.template ??
      (flags.mobileRuntime === "tauri"
        ? "vite"
        : DEFAULT_PROJECT_SETUP.framework),
    web: flags.web ?? true,
    mobile: Boolean(flags.mobile || flags.mobileRuntime !== undefined),
    mobileRuntime: flags.mobileRuntime,
    desktop: flags.desktop ?? "none",
    tooling: flags.tooling ?? DEFAULT_PROJECT_SETUP.tooling,
    runner: flags.runner ?? DEFAULT_PROJECT_SETUP.runner,
    backend: parseBackend(flags.backend),
    auth: parseAuth(flags.auth, flags.backend),
    appShell: flags.shell !== false,
    sound: flags.sounds ?? true,
  })
  const issue =
    getTauriMobileSetupError(setup) ??
    getBackendSetupError(setup) ??
    getAuthSetupError(setup)
  if (issue) throw new Error(issue)
  if (setup.blocks.length > 0 && !canHaveBlocks(resolveApps(setup))) {
    throw new Error(
      "--blocks are web pages, for Next.js, Vite, TanStack Start, React Router and Astro. Add a web app in one of them, or leave --blocks out."
    )
  }
  return validatePackageFlags(setup, flags)
}

/** An existing project changes only what its flags name. */
export function setupFromInitFlags(
  flags: SetupFlags,
  /** The sign-in the project's backend has, for `--auth` without a provider. */
  detectAuth?: () => string
): ProjectSetup {
  const setup = projectSetupSchema.parse({
    ...DEFAULT_PROJECT_SETUP,
    ...commonFields(flags),
    project: "existing",
    // An existing project keeps its own toolchain.
    tooling: TEMPLATE_TOOLING,
    runner: TEMPLATE_RUNNER,
    appShell: flags.shell !== undefined && flags.shell !== false,
    sound: flags.sounds === true,
    auth: parseAuth(
      flags.auth,
      flags.auth === true ? detectAuth?.() : undefined
    ),
  })
  return validatePackageFlags(setup, flags)
}

/** Whether `init` was asked to do more than set up the registry. */
export function hasSetupFlags(flags: SetupFlags) {
  return Boolean(
    flags.distribution === "package" ||
    hasLookFlags(flags) ||
    flags.shell ||
    flags.sounds ||
    flags.all ||
    flags.auth ||
    flags.blocks ||
    flags.agents ||
    flags.icons
  )
}
