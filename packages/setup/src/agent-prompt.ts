// The setup as a prompt for an AI agent: the page's command, and what a person
// would otherwise do after it.

import { AUTH_ROUTE, getAuthConfirmation, getAuthLabel } from "./blocks"
import {
  CLI_PACKAGE,
  formatCommand,
  forPackageManager,
  toCliArgs,
} from "./cli-args"
import { getDarkModeGuide, getNextSteps, getPrerequisites } from "./plan"
import {
  REACT_NATIVE_PACKAGE,
  REACT_NATIVE_PACKAGE_STYLES,
  REACT_PACKAGE,
  REACT_PACKAGE_TAILWIND,
} from "./react-package"
import {
  ASSISTANT_VALUES,
  backendNeedsDocker,
  getBackendLabel,
  getSetupPackageManager,
  hasExpoApp,
  hasTauriMobile,
  hasWebApp,
  isWebFramework,
  normalizeProjectSetup,
  type PackageManager,
  projectName,
  type ProjectSetup,
} from "./setup"

const SITE_URL = "https://fabricator.sharphaw.com"

function prerequisitesStep(setup: ProjectSetup) {
  const needed = getPrerequisites(setup).map(
    ({ title, href }) => `${title} (${href})`
  )
  if (needed.length === 0) return []
  return [
    `Check that I have ${needed.join(" and ")}. If one is missing, tell me how to get it and carry on with what doesn't need it. Don't install anything without asking me.`,
  ]
}

function commandStep(setup: ProjectSetup, packageManager: PackageManager) {
  const opening =
    setup.project === "existing"
      ? setup.distribution === "package"
        ? "From the React or Expo app's folder, run:"
        : "If this project has uncommitted work, ask me what to do with it first. From this project's root, run:"
      : "From the folder I keep my projects in, run:"
  return `${opening}\n\n${formatCommand(toCliArgs(setup), packageManager)}\n\nIf a step fails, read the log it names, fix the cause and run the same command again. It picks up where it stopped.`
}

function checkStep(
  setup: ProjectSetup,
  packageManager: PackageManager,
  cli: (args: string) => string
) {
  const isExisting = setup.project === "existing"
  const isExpoOnly = setup.project === "new" && !isWebFramework(setup.framework)
  const buildCheck = isExisting
    ? "its build still passes"
    : isExpoOnly
      ? `\`${forPackageManager("npx expo-doctor", packageManager)}\` passes`
      : `\`${packageManager} run build\` passes`
  const where = isExisting ? "In this project" : `In \`${projectName(setup)}\``
  return `${where}, check that \`${cli("doctor")}\` reports no failures and ${buildCheck}.`
}

function backendStep(setup: ProjectSetup, packageManager: PackageManager) {
  if (setup.backend === "none") return []
  const label = getBackendLabel(setup.backend)
  const where = setup.web ? "open the web app" : "open the mobile app"
  const docker = backendNeedsDocker(setup.backend)
    ? ` ${label} runs in Docker: if Docker isn't running, tell me rather than starting it.`
    : ""
  return [
    `Run \`${packageManager} run dev\`, ${where} and check that its home page says "${label} is running". The backend's code is in packages/backend; read its README before changing it.${docker}`,
  ]
}

function authStep(setup: ProjectSetup) {
  if (setup.auth === "none") return []
  const label = getAuthLabel(setup.auth)
  const link = getAuthConfirmation(setup.auth) === "link"
  const where = link
    ? "the link its email holds, which the backend prints in the terminal"
    : "the code its email holds, in the local stack's inbox"
  return [
    `${label} is set up. Sign up at ${AUTH_ROUTE} with a test address, finish with ${where}, and check that the home page shows who is signed in. Every query and mutation you write must check the person's session itself: the ${AUTH_ROUTE} redirect only decides which page opens. Ask me before adding email keys or Google and Apple sign-in.`,
  ]
}

function blocksStep(setup: ProjectSetup) {
  if (setup.blocks.length === 0) return []
  return [
    "The blocks run on sample data. Each keeps it in its own `lib` folder under `blocks/`; replace it with this project's data when we get to that page.",
  ]
}

function assistantSteps(setup: ProjectSetup, cli: (args: string) => string) {
  if (setup.assistants.length === 0) {
    return [
      `Run \`${cli("agents add <you>")}\` in the project, where <you> is one of ${ASSISTANT_VALUES.join(", ")} (vscode is GitHub Copilot). It installs the Fabricator UI skill, with the component rules, and the official skills for the project's stack. Read the Fabricator UI skill before you write any UI.`,
    ]
  }
  return setup.skill
    ? [
        "Read the Fabricator skill the command installed before you write any UI. It has the component rules.",
      ]
    : []
}

function themeStep(setup: ProjectSetup) {
  if (setup.project === "new" && !isWebFramework(setup.framework)) return []
  const guide = `${SITE_URL}${getDarkModeGuide(setup)}.md`
  return [
    setup.project === "existing"
      ? `If the project has no theme toggle, add one by following ${guide}`
      : `Add a theme toggle to ${setup.web ? "the web app" : "the app"} by following ${guide}`,
  ]
}

function buildStep(setup: ProjectSetup, cli: (args: string) => string) {
  if (setup.distribution === "package") {
    return [
      ...(setup.project === "existing" || hasWebApp(setup)
        ? [
            `In the React renderer, import components from \`${REACT_PACKAGE}/<component>\`: each loads its own CSS. Style your own markup with Tailwind; the app's stylesheet imports \`${REACT_PACKAGE_TAILWIND}\` for Fabricator's tokens and utilities.`,
          ]
        : []),
      ...(setup.project === "existing" || hasExpoApp(setup)
        ? [
            `For Expo, use \`${REACT_NATIVE_PACKAGE}/<component>\`, load \`${REACT_NATIVE_PACKAGE_STYLES}\` in the Uniwind stylesheet, and mount the package's FabricatorRoot once.`,
          ]
        : []),
      ...(hasTauriMobile(setup)
        ? [
            "The Tauri mobile host loads the Vite app from apps/web. Install UI components in apps/web.",
          ]
        : []),
      ...(setup.appShell
        ? [
            setup.project === "existing"
              ? "Replace the App Shell's sample navigation with this project's real pages."
              : "Ask me what the app is for, then replace the App Shell's sample navigation with real pages.",
          ]
        : []),
      "Update component versions through the package manager.",
    ]
  }
  const addComponents = `Add components with \`${cli("add <name>")}\`.`
  if (setup.project === "existing") {
    return setup.appShell
      ? [
          `Replace the App Shell's sample navigation with this project's real pages. ${addComponents}`,
        ]
      : []
  }
  const work = setup.appShell
    ? "replace the App Shell's sample navigation with real pages"
    : "build its first page"
  return [
    `Ask me what the app is for, then ${work}. ${addComponents}`,
    ...(hasTauriMobile(setup)
      ? [
          "The Tauri mobile host loads the Vite app from apps/web. Install UI components in apps/web.",
        ]
      : []),
  ]
}

function finishStep(setup: ProjectSetup, packageManager: PackageManager) {
  const starts = getNextSteps(setup, packageManager)
    .filter(({ code }) => !code.startsWith("cd "))
    .map(({ label, code }) => `- ${label}: \`${code}\``)
  return [
    "Finish by telling me what you changed and how to start it.",
    ...starts,
  ].join("\n")
}

export function getAgentPrompt(
  rawSetup: ProjectSetup,
  preferredPackageManager: PackageManager
) {
  const setup = normalizeProjectSetup(rawSetup)
  const packageManager = getSetupPackageManager(setup, preferredPackageManager)
  const cli = (args: string) =>
    forPackageManager(`npx ${CLI_PACKAGE} ${args}`, packageManager)

  const steps = [
    ...prerequisitesStep(setup),
    commandStep(setup, packageManager),
    "If the CLI printed a snippet instead of editing a file, make that edit.",
    checkStep(setup, packageManager, cli),
    ...backendStep(setup, packageManager),
    ...authStep(setup),
    ...blocksStep(setup),
    ...assistantSteps(setup, cli),
    ...themeStep(setup),
    ...buildStep(setup, cli),
    finishStep(setup, packageManager),
  ]

  const goal =
    setup.project === "existing"
      ? "Set up Fabricator UI in this project."
      : "Set up my Fabricator UI project."

  return [
    `${goal} Its CLI does the setup, so don't scaffold or copy anything by hand. The docs for agents are at ${SITE_URL}/llms.txt`,
    ...steps.map((step, index) => `${index + 1}. ${step}`),
  ].join("\n\n")
}
