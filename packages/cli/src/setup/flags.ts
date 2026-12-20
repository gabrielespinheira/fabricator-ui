// `create` and `init`'s flags, as a setup. The site writes them with toCliArgs,
// and a test parses what it writes.

import {
  ASSISTANT_VALUES,
  BACKEND_VALUES,
  DEFAULT_PROJECT_SETUP,
  getBackendSetupError,
  getPackageSetupError,
  getTauriMobileSetupError,
  parseKeyValues,
  projectSetupSchema,
  SPINNER_VALUES,
  TEMPLATE_RUNNER,
  TEMPLATE_TOOLING,
  type ProjectSetup,
} from "@fabricator-ui/setup"
import type { Command } from "commander"

import { logger } from "../utils/logger"

export type SetupFlags = {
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
  look?: string
  shell?: string | boolean
  spinner?: string
  icons?: string
  sounds?: boolean
  all?: boolean
  agents?: string
  skill?: boolean
  mcp?: boolean
}

export function addSetupOptions(command: Command) {
  return command
    .option(
      "--distribution <mode>",
      "package (default where it fits) or source, to copy components in"
    )
    .option(
      "--look <values>",
      "your look, as key=value pairs: primary=260_0.2,shape=pill,loader=blueprint"
    )
    .option("--shell [options]", "the App Shell, with key=value options")
    .option("--no-shell", "skip the App Shell")
    .option(
      "--spinner <variant>",
      `default spinner: ${SPINNER_VALUES.join(", ")}`
    )
    .option("--icons <library>", "an icon library other than Fabricator's")
    .option("--sounds", "add the interface sounds")
    .option("--no-sounds", "skip the interface sounds")
    .option("--all", "add every component")
    .option(
      "--agents <assistants>",
      `AI assistants, comma-separated: ${ASSISTANT_VALUES.join(", ")}`
    )
    .option("--no-skill", "don't install the agent skill for --agents")
    .option("--no-mcp", "don't configure the MCP server for --agents")
}

function parseAssistants(value: string | undefined) {
  return value ? value.split(",").filter(Boolean) : []
}

function shellOptions(shell: SetupFlags["shell"]) {
  return typeof shell === "string" ? parseKeyValues(shell) : {}
}

function commonFields(flags: SetupFlags) {
  return {
    distribution: flags.distribution ?? DEFAULT_PROJECT_SETUP.distribution,
    look: flags.look ? parseKeyValues(flags.look) : {},
    shell: shellOptions(flags.shell),
    assistants: parseAssistants(flags.agents),
    skill: flags.skill ?? true,
    mcp: flags.mcp ?? true,
    components: flags.all ? "all" : "starter",
    spinner: flags.spinner ?? DEFAULT_PROJECT_SETUP.spinner,
    iconLibrary: flags.icons ?? DEFAULT_PROJECT_SETUP.iconLibrary,
    base: flags.base ?? DEFAULT_PROJECT_SETUP.base,
  }
}

/**
 * The package unless asked for copy-in. Without --distribution, a project the
 * package can't serve (a framework, a lone app, --icons or --spinner) falls back
 * to copy-in and says why; with `--distribution package` that's an error.
 */
function validatePackageFlags(setup: ProjectSetup, flags: SetupFlags) {
  if (setup.distribution === "source") return setup
  const issue = getPackageSetupError(setup)
  // --all is a no-op here: the package already has every component.
  const unsupported = [
    [setup.iconLibrary !== "fabricator", "--icons"],
    [setup.spinner !== DEFAULT_PROJECT_SETUP.spinner, "--spinner"],
  ].find(([isSet]) => isSet)
  if (flags.distribution === undefined && (issue || unsupported)) {
    logger.info(
      `Copying components into the project: ${issue ?? `${unsupported?.[1]} needs it`}`
    )
    return { ...setup, distribution: "source" as const }
  }
  if (issue) throw new Error(issue)
  if (unsupported)
    throw new Error(`${unsupported[1]} requires --distribution source.`)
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
    appShell: flags.shell !== false,
    sound: flags.sounds ?? true,
  })
  const issue = getTauriMobileSetupError(setup) ?? getBackendSetupError(setup)
  if (issue) throw new Error(issue)
  return validatePackageFlags(setup, flags)
}

/** An existing project changes only what its flags name. */
export function setupFromInitFlags(flags: SetupFlags): ProjectSetup {
  const setup = projectSetupSchema.parse({
    ...DEFAULT_PROJECT_SETUP,
    ...commonFields(flags),
    project: "existing",
    // An existing project keeps its own toolchain.
    tooling: TEMPLATE_TOOLING,
    runner: TEMPLATE_RUNNER,
    appShell: flags.shell !== undefined && flags.shell !== false,
    sound: flags.sounds === true,
  })
  return validatePackageFlags(setup, flags)
}

/** Whether `init` was asked to do more than set up the registry. */
export function hasSetupFlags(flags: SetupFlags) {
  return Boolean(
    flags.distribution === "package" ||
    flags.look ||
    flags.shell ||
    flags.sounds ||
    flags.all ||
    flags.agents ||
    flags.icons ||
    flags.spinner
  )
}
