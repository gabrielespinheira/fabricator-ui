// The one command a setup turns into.

import { getPackageSetupError } from "./react-package"
import {
  DEFAULT_PROJECT_SETUP,
  hasRunnerChoice,
  hasTauriMobile,
  hasToolingChoice,
  lookArgs,
  MONOREPO_FRAMEWORKS,
  normalizeProjectSetup,
  type PackageManager,
  projectName,
  type ProjectSetup,
  writeKeyValues,
} from "./setup"

/** The CLI's short npm name; `fabricator-ui` publishes the same build. */
export const CLI_NAME = "fabcli"
export const CLI_PACKAGE = `${CLI_NAME}@latest`

function sharedFlags(setup: ProjectSetup) {
  // The package is the CLI's default, so it needs no flag.
  if (setup.distribution === "package") {
    return [...lookArgs(setup.look)]
  }
  return [
    // Copy-in is a choice only where the package would be the default.
    ...(getPackageSetupError(setup) === null
      ? ["--distribution", "source"]
      : []),
    ...(setup.spinner === DEFAULT_PROJECT_SETUP.spinner
      ? []
      : ["--spinner", setup.spinner]),
    ...(setup.iconLibrary === DEFAULT_PROJECT_SETUP.iconLibrary
      ? []
      : ["--icons", setup.iconLibrary]),
    ...lookArgs(setup.look),
  ]
}

/** `--auth` alone follows `--backend`; an existing project has to name it. */
function blockFlags(setup: ProjectSetup) {
  return [
    ...(setup.auth === "none"
      ? []
      : setup.project === "existing"
        ? ["--auth", setup.auth]
        : ["--auth"]),
    ...(setup.blocks.length === 0 ? [] : ["--blocks", setup.blocks.join(",")]),
  ]
}

function assistantFlags(setup: ProjectSetup) {
  if (setup.assistants.length === 0) return []
  return [
    "--agents",
    setup.assistants.join(","),
    ...(setup.skill ? [] : ["--no-skill"]),
    ...(setup.stackSkills ? [] : ["--no-stack-skills"]),
  ]
}

/** Only a new project gets the root docs. */
function docFlags(setup: ProjectSetup) {
  return [
    ...(setup.designMd ? [] : ["--no-design-md"]),
    ...(setup.agentsMd ? [] : ["--no-agents-md"]),
  ]
}

/** An existing project changes only what its flags name. */
function initArgs(setup: ProjectSetup) {
  return [
    "init",
    ...sharedFlags(setup),
    ...(setup.appShell
      ? Object.keys(setup.shell).length > 0
        ? ["--shell", writeKeyValues(setup.shell)]
        : ["--shell"]
      : []),
    ...(setup.sound ? ["--sounds"] : []),
    ...(setup.components === "all" ? ["--all"] : []),
    ...blockFlags(setup),
    ...assistantFlags(setup),
    "--yes",
  ]
}

/** A monorepo with a website is the default, and some templates are never one. */
function appFlags(setup: ProjectSetup) {
  if (setup.project === "new") {
    return MONOREPO_FRAMEWORKS.includes(setup.framework)
      ? ["--no-monorepo"]
      : []
  }
  return [
    ...(setup.web ? [] : ["--no-web"]),
    ...(hasTauriMobile(setup)
      ? ["--mobile-runtime", "tauri"]
      : setup.mobile
        ? ["--mobile"]
        : []),
    ...(setup.desktop === "none" ? [] : ["--desktop", setup.desktop]),
  ]
}

function createArgs(setup: ProjectSetup) {
  return [
    "create",
    projectName(setup),
    ...(setup.framework === DEFAULT_PROJECT_SETUP.framework
      ? []
      : ["-t", setup.framework]),
    ...appFlags(setup),
    ...(hasToolingChoice(setup) &&
    setup.tooling !== DEFAULT_PROJECT_SETUP.tooling
      ? ["--tooling", setup.tooling]
      : []),
    ...(hasRunnerChoice(setup) && setup.runner !== DEFAULT_PROJECT_SETUP.runner
      ? ["--runner", setup.runner]
      : []),
    ...(setup.backend === "none" ? [] : ["--backend", setup.backend]),
    ...sharedFlags(setup),
    ...(setup.appShell
      ? Object.keys(setup.shell).length > 0
        ? ["--shell", writeKeyValues(setup.shell)]
        : []
      : ["--no-shell"]),
    ...(setup.sound ? [] : ["--no-sounds"]),
    ...(setup.components === "all" ? ["--all"] : []),
    ...blockFlags(setup),
    ...assistantFlags(setup),
    ...docFlags(setup),
    "--yes",
  ]
}

export function toCliArgs(rawSetup: ProjectSetup): string[] {
  const setup = normalizeProjectSetup(rawSetup)
  return setup.project === "existing" ? initArgs(setup) : createArgs(setup)
}

const RUNNERS: Record<PackageManager, string> = {
  npm: "npx",
  pnpm: "pnpm dlx",
  yarn: "yarn dlx",
  bun: "bunx --bun",
}

function quoteArg(arg: string) {
  return /^[A-Za-z0-9_./:@+-]+$/.test(arg) ? arg : `"${arg}"`
}

export function formatCommand(args: string[], packageManager: PackageManager) {
  return [RUNNERS[packageManager], CLI_PACKAGE, ...args.map(quoteArg)].join(" ")
}

/** Rewrites an npm command for another package manager. */
export function forPackageManager(
  code: string,
  packageManager: PackageManager
) {
  if (packageManager === "npm") return code
  if (code.startsWith("npx ")) {
    return `${RUNNERS[packageManager]} ${code.slice("npx ".length)}`
  }
  if (code.startsWith("npm run ")) {
    return `${packageManager} ${code.slice("npm run ".length)}`
  }
  return code
}
