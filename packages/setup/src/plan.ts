// What a setup does, step by step: the page lists these and the CLI runs them.

import { getSkillSets } from "./agent-skills"
import { getBackendDashboardUrl, getBackendPorts } from "./backend"
import { AUTH_ROUTE, getAuthLabel, getBlock } from "./blocks"
import { forPackageManager } from "./cli-args"
import {
  REACT_NATIVE_PACKAGE,
  REACT_PACKAGE,
  REACT_PACKAGE_TAILWIND,
} from "./react-package"
import {
  backendNeedsDocker,
  EXPO_SDK,
  type Framework,
  getAssistantLabel,
  getBackendLabel,
  getBaseLabel,
  getFrameworkLabel,
  getToolingLabel,
  hasExpoApp,
  hasTauriMobile,
  hasWebApp,
  isWebFramework,
  MIN_BUN_VERSION,
  needsBun,
  normalizeProjectSetup,
  type PackageManager,
  projectName,
  type ProjectSetup,
  TEMPLATE_RUNNER,
  TEMPLATE_TOOLING,
} from "./setup"

export type StepId =
  | "scaffold-monorepo"
  | "scaffold-web"
  | "scaffold-package-web"
  | "scaffold-laravel"
  | "setup-existing"
  | "setup-package"
  | "configure-monorepo"
  | "add-web-items"
  | "scaffold-mobile"
  | "scaffold-tauri-mobile"
  | "scaffold-desktop"
  | "scaffold-backend"
  | "configure-workspace"
  | "configure-package-mobile"
  | "configure-tooling"
  | "install"
  | "setup-mobile"
  | "mount"
  | "wire-backend"
  | "add-blocks"
  | "connect-blocks"
  | "agents"
  | "write-project-docs"
  | "format-code"
  | "first-commit"

export type PlanStep = { id: StepId; title: string; detail: string }

function listLabels(labels: string[]) {
  if (labels.length <= 1) return labels.join("")
  return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`
}

/** The web items a setup installs, for the steps' descriptions. */
function describeWebItems(setup: ProjectSetup) {
  return listLabels([
    "your look",
    ...(setup.appShell ? ["the App Shell"] : []),
    ...(setup.sound ? ["interface sounds"] : []),
    setup.components === "all" ? "every component" : "the button and spinner",
  ])
}

function needsMount(setup: ProjectSetup) {
  return (
    !isWebFramework(setup.framework) ||
    hasExpoApp(setup) ||
    setup.appShell ||
    setup.sound
  )
}

function mountStep(setup: ProjectSetup): PlanStep[] {
  if (!needsMount(setup)) return []
  const parts = [
    ...(setup.appShell ? ["the App Shell"] : []),
    ...(setup.sound ? ["interface sounds"] : []),
  ]
  return [
    {
      id: "mount",
      title: "Wire everything into your app",
      detail:
        parts.length > 0
          ? `Adds ${listLabels(parts)} to your root layout, so you edit no files by hand.`
          : "Wraps your root layout in what the components need.",
    },
  ]
}

function agentSteps(setup: ProjectSetup): PlanStep[] {
  if (setup.assistants.length === 0) return []
  const sets = setup.stackSkills ? getSkillSets(setup) : []
  const stack =
    setup.project === "existing"
      ? "the official skills for the frameworks and backend it uses"
      : `official skills for ${listLabels(sets.map(({ label }) => label))}`
  const parts = [
    ...(setup.skill ? ["the Fabricator UI skill"] : []),
    ...(setup.stackSkills && (setup.project === "existing" || sets.length > 0)
      ? [stack]
      : []),
  ]
  if (parts.length === 0) return []
  return [
    {
      id: "agents",
      title: `Set up ${listLabels(setup.assistants.map(getAssistantLabel))}`,
      detail: `Adds ${listLabels(parts)}, from the teams that make them.`,
    },
  ]
}

const BACKEND_DETAILS = {
  convex:
    "Convex in packages/backend, with its backend and dashboard in Docker, and a health query.",
  supabase:
    "Supabase in packages/backend, its local stack in Docker, and a health() function in a migration.",
  hono: "A Hono API in packages/backend, with a typed client and a health route.",
} as const

function backendSteps(setup: ProjectSetup): PlanStep[] {
  if (setup.backend === "none") return []
  return [
    {
      id: "scaffold-backend",
      title: `Add the ${getBackendLabel(setup.backend)} backend`,
      detail: BACKEND_DETAILS[setup.backend],
    },
  ]
}

function wireBackendSteps(setup: ProjectSetup): PlanStep[] {
  if (setup.backend === "none") return []
  return [
    {
      id: "wire-backend",
      title: "Connect the apps to the backend",
      detail:
        "A client in each app, and a status on its home page that shows the backend answers.",
    },
  ]
}

function hasBlocks(setup: ProjectSetup) {
  return setup.blocks.length > 0 || setup.auth !== "none"
}

/** Writes the blocks' own files, before the project's one install. */
function addBlocksSteps(setup: ProjectSetup): PlanStep[] {
  if (!hasBlocks(setup)) return []
  const labels = setup.blocks.map((name) => getBlock(name).label)
  return [
    {
      id: "add-blocks",
      title:
        labels.length === 0
          ? "Add the sign-in pages"
          : `Add ${setup.auth === "none" ? "" : "the sign-in pages and "}${labels.length === 1 ? "a block" : `${labels.length} blocks`}`,
      detail:
        labels.length === 0
          ? "Sign in, sign up, confirm an address and reset a password, as code in your app."
          : `${listLabels([...(setup.auth === "none" ? [] : ["Sign-in"]), ...labels])}, as code in your app.`,
    },
  ]
}

const AUTH_DETAILS = {
  convex: `Convex Auth with email and password. Signed out opens ${AUTH_ROUTE}, and emails print in the terminal until you add a Resend key.`,
  supabase: `Supabase Auth with email and password. Signed out opens ${AUTH_ROUTE}, and codes confirm each address.`,
} as const

/** Routes, sessions and the root layout, once the apps have theirs. */
function connectBlocksSteps(setup: ProjectSetup): PlanStep[] {
  if (!hasBlocks(setup)) return []
  if (setup.auth === "none") {
    return [
      {
        id: "connect-blocks",
        title: "Open each block at its route",
        detail: `${listLabels(setup.blocks.map((name) => getBlock(name).route))}.`,
      },
    ]
  }
  return [
    {
      id: "connect-blocks",
      title: `Set up ${getAuthLabel(setup.auth)}`,
      detail: AUTH_DETAILS[setup.auth],
    },
  ]
}

function projectDocsStep(setup: ProjectSetup): PlanStep {
  const files = [
    "README.md",
    ...(setup.designMd ? ["DESIGN.md"] : []),
    ...(setup.agentsMd ? ["AGENTS.md"] : []),
  ]
  return {
    id: "write-project-docs",
    title: "Write the project docs",
    detail: `Adds ${listLabels(files)} at the project root.`,
  }
}

/** Bun, Biome and Vite+ format the entire scaffold after setup writes its files. */
function formatSteps(setup: ProjectSetup): PlanStep[] {
  if (setup.tooling === TEMPLATE_TOOLING) return []
  const tool = getToolingLabel(setup.tooling)
  return [
    {
      id: "format-code",
      title: "Format the code",
      detail: `With ${tool}, so the first commit starts clean.`,
    },
  ]
}

const FIRST_COMMIT: PlanStep = {
  id: "first-commit",
  title: "Make the first commit",
  detail: "Everything above, in one commit.",
}

function eslintAdditions(setup: ProjectSetup) {
  if (setup.tooling !== TEMPLATE_TOOLING) return []
  return [
    ...(hasWebApp(setup) ? [] : ["Prettier at the root"]),
    ...(hasWebApp(setup) && setup.framework === "react-router"
      ? ["ESLint for the web app and packages/ui"]
      : []),
    ...(hasExpoApp(setup) ? ["Expo's ESLint config in apps/mobile"] : []),
  ]
}

const SWITCHES = {
  bun: {
    name: "Bun",
    detail:
      "One bunfig.toml configures bun lint and bun fmt for every app, with type checks, in place of ESLint and Prettier.",
  },
  biome: {
    name: "Biome",
    detail:
      "One biome.json lints and formats every app, in place of ESLint and Prettier.",
  },
  "vite-plus": {
    name: "Vite+",
    detail:
      "One vite.config.ts lints, formats and type-checks every app, in place of ESLint and Prettier.",
  },
}

const RUNNER_SWITCHES = {
  bun: {
    name: "Bun",
    detail:
      "bun run --filter runs the monorepo's tasks in dependency order, in place of Turborepo.",
  },
  "vite-plus": {
    name: "Vite+",
    detail: "Vite+ runs the monorepo's tasks, in place of Turborepo.",
  },
}

/** The toolchain's step, when the template doesn't already have it. */
function toolingSteps(setup: ProjectSetup): PlanStep[] {
  const switches = [
    ...(setup.tooling === TEMPLATE_TOOLING ? [] : [SWITCHES[setup.tooling]]),
    ...(setup.runner === TEMPLATE_RUNNER
      ? []
      : [RUNNER_SWITCHES[setup.runner]]),
  ]
  const additions = eslintAdditions(setup)
  if (switches.length === 0 && additions.length === 0) return []
  const names = [...new Set(switches.map(({ name }) => name))]
  const details = [
    ...switches.map(({ detail }) => detail),
    ...(additions.length > 0
      ? [
          `${listLabels(additions)}.`.replace(/^./, (letter) =>
            letter.toUpperCase()
          ),
        ]
      : []),
  ]
  return [
    {
      id: "configure-tooling",
      title:
        names.length > 0
          ? `Switch to ${listLabels(names)}`
          : "Set up ESLint and Prettier",
      detail: details.join(" "),
    },
  ]
}

const SCAFFOLD_MOBILE: PlanStep = {
  id: "scaffold-mobile",
  title: "Add the mobile app",
  detail: `Expo SDK ${EXPO_SDK} with Expo Router, in apps/mobile.`,
}

const SCAFFOLD_TAURI_MOBILE: PlanStep = {
  id: "scaffold-tauri-mobile",
  title: "Add the Tauri mobile app",
  detail: "An iOS, iPadOS and Android host for apps/web, in apps/mobile.",
}

function mobileScaffoldSteps(setup: ProjectSetup) {
  if (hasTauriMobile(setup)) return [SCAFFOLD_TAURI_MOBILE]
  return setup.mobile ? [SCAFFOLD_MOBILE] : []
}

function setupMobileStep(setup: ProjectSetup): PlanStep {
  return {
    id: "setup-mobile",
    title: "Set up the mobile app",
    detail: `Uniwind, your look and the React Native components${setup.appShell ? ", with the App Shell" : ""}.`,
  }
}

/** A monorepo with only a mobile app: no web app, so no packages/ui. */
function mobileMonorepoSteps(setup: ProjectSetup): PlanStep[] {
  return [
    {
      id: "scaffold-monorepo",
      title: "Create the monorepo",
      detail: "A workspace for your apps, with room to add more.",
    },
    SCAFFOLD_MOBILE,
    ...backendSteps(setup),
    ...addBlocksSteps(setup),
    {
      id: "configure-workspace",
      title: "Configure the workspace",
      detail: "A script to start the mobile app from the root.",
    },
    ...toolingSteps(setup),
    {
      id: "install",
      title: "Install dependencies",
      detail: "Once, at the root.",
    },
    setupMobileStep(setup),
    ...mountStep(setup),
    ...wireBackendSteps(setup),
    ...connectBlocksSteps(setup),
    ...agentSteps(setup),
    projectDocsStep(setup),
    ...formatSteps(setup),
    FIRST_COMMIT,
  ]
}

function monorepoSteps(setup: ProjectSetup): PlanStep[] {
  if (!hasWebApp(setup)) return mobileMonorepoSteps(setup)
  const framework = getFrameworkLabel(setup.framework)
  return [
    {
      id: "scaffold-web",
      title: "Create the monorepo",
      detail: setup.web
        ? `${framework} in apps/web, and the components in packages/ui.`
        : `${framework} in apps/web as ${hasTauriMobile(setup) ? "the shared app renderer" : "the window's UI"}, and the components in packages/ui.`,
    },
    {
      id: "configure-monorepo",
      title: "Point shared code at packages/ui",
      detail: "Libs and hooks live beside the components that import them.",
    },
    {
      id: "add-web-items",
      title: setup.web ? "Add the web app's components" : "Add the components",
      detail: `Installs ${describeWebItems(setup)}.`,
    },
    ...mobileScaffoldSteps(setup),
    ...(setup.desktop === "none"
      ? []
      : [
          {
            id: "scaffold-desktop" as const,
            title: `Add the ${setup.desktop === "tauri" ? "Tauri" : "Electron"} desktop app`,
            detail: "A window around apps/web, in apps/desktop.",
          },
        ]),
    ...backendSteps(setup),
    ...addBlocksSteps(setup),
    {
      id: "configure-workspace",
      title: "Configure the workspace",
      detail: "One script per app, and the versions the apps must share.",
    },
    ...toolingSteps(setup),
    {
      id: "install",
      title: "Install dependencies",
      detail: "Once, at the root.",
    },
    ...(hasExpoApp(setup) ? [setupMobileStep(setup)] : []),
    ...mountStep(setup),
    ...wireBackendSteps(setup),
    ...connectBlocksSteps(setup),
    ...agentSteps(setup),
    projectDocsStep(setup),
    ...formatSteps(setup),
    FIRST_COMMIT,
  ]
}

function expoSteps(setup: ProjectSetup): PlanStep[] {
  return [
    {
      id: "scaffold-mobile",
      title: "Create the Expo app",
      detail: `Expo SDK ${EXPO_SDK} with Expo Router.`,
    },
    {
      id: "setup-mobile",
      title: "Set up Fabricator UI",
      detail: `Uniwind, your look and the React Native components${setup.appShell ? ", with the App Shell" : ""}.`,
    },
    ...mountStep(setup),
    ...addBlocksSteps(setup),
    ...connectBlocksSteps(setup),
    ...agentSteps(setup),
    projectDocsStep(setup),
    FIRST_COMMIT,
  ]
}

function existingSteps(setup: ProjectSetup): PlanStep[] {
  return [
    {
      id: "setup-existing",
      title: "Set up Fabricator UI in your project",
      detail:
        Object.keys(setup.look).length > 0
          ? `Applies your look and installs ${describeWebItems(setup)}. Commit your work first.`
          : "Adds the registry, and installs what you chose. Your theme stays as it is.",
    },
    ...(setup.appShell || setup.sound ? mountStep(setup) : []),
    ...addBlocksSteps(setup),
    ...connectBlocksSteps(setup),
    ...agentSteps(setup),
  ]
}

function webSteps(setup: ProjectSetup): PlanStep[] {
  const isLaravel = setup.framework === "laravel"
  return [
    {
      id: isLaravel ? "scaffold-laravel" : "scaffold-web",
      title: `Create the ${getFrameworkLabel(setup.framework)} project`,
      detail: `With ${getBaseLabel(setup.base)}, ${describeWebItems(setup)}.`,
    },
    ...mountStep(setup),
    ...addBlocksSteps(setup),
    ...connectBlocksSteps(setup),
    ...agentSteps(setup),
    projectDocsStep(setup),
    FIRST_COMMIT,
  ]
}

export function planSetup(rawSetup: ProjectSetup): PlanStep[] {
  const setup = normalizeProjectSetup(rawSetup)
  if (setup.distribution === "package") {
    const extras = [
      ...(setup.appShell ? ["the App Shell"] : []),
      ...(setup.sound ? ["interface sounds"] : []),
    ]
    const wired = extras.length
      ? ` Writes ${listLabels(extras)} into the app, importing from the package.`
      : ""
    const detail = `Adds ${REACT_PACKAGE} with Tailwind CSS, and fabricator.theme.ts${Object.keys(setup.look).length ? " with your look" : ""}.${wired}`
    if (setup.project === "existing") {
      return [
        {
          id: "setup-package",
          title: "Install the component package",
          detail: `Adds the package to the selected React or Expo app.${wired}`,
        },
        ...addBlocksSteps(setup),
        ...connectBlocksSteps(setup),
        ...agentSteps(setup),
      ]
    }
    const hasWeb = hasWebApp(setup)
    return [
      hasWeb
        ? {
            id: "scaffold-package-web",
            title: "Create the web monorepo",
            detail: `${getFrameworkLabel(setup.framework)} in apps/web. ${detail}`,
          }
        : {
            id: "scaffold-monorepo",
            title: "Create the monorepo",
            detail: "A workspace for the Expo app.",
          },
      ...mobileScaffoldSteps(setup),
      ...(setup.desktop === "none"
        ? []
        : [
            {
              id: "scaffold-desktop" as const,
              title: "Add the desktop window",
              detail: `The ${setup.desktop === "electron" ? "Electron" : "Tauri"} window loads apps/web.`,
            },
          ]),
      ...backendSteps(setup),
      ...addBlocksSteps(setup),
      {
        id: "configure-workspace",
        title: "Configure the workspace",
        detail: "Run the selected apps from the root.",
      },
      ...(hasExpoApp(setup)
        ? [
            {
              id: "configure-package-mobile" as const,
              title: "Configure the Expo package",
              detail: `Adds ${REACT_NATIVE_PACKAGE}, its theme, and the Expo root provider.${wired}`,
            },
          ]
        : []),
      ...toolingSteps(setup),
      {
        id: "install",
        title: "Install dependencies",
        detail: "Once, at the root.",
      },
      ...wireBackendSteps(setup),
      ...connectBlocksSteps(setup),
      ...agentSteps(setup),
      projectDocsStep(setup),
      ...formatSteps(setup),
      FIRST_COMMIT,
    ]
  }
  if (setup.project === "existing") return existingSteps(setup)
  if (setup.project === "monorepo") return monorepoSteps(setup)
  return isWebFramework(setup.framework) ? webSteps(setup) : expoSteps(setup)
}

export type NextStep = { label: string; code: string }

/** Unlike dlx, these run a package the project already has. */
const LOCAL_RUNNERS: Record<PackageManager, string> = {
  npm: "npx",
  pnpm: "pnpm exec",
  yarn: "yarn",
  bun: "bunx --bun",
}

export function getExpoBuildCommand(
  packageManager: PackageManager,
  platform: "ios" | "android"
) {
  return `${LOCAL_RUNNERS[packageManager]} expo run:${platform}`
}

/**
 * What to do once the setup has run. In an existing app the CLI knows the
 * package it installed (`target`); without it, both are listed.
 */
export function getNextSteps(
  rawSetup: ProjectSetup,
  packageManager: PackageManager,
  target?: "web" | "expo"
): NextStep[] {
  const setup = normalizeProjectSetup(rawSetup)
  if (setup.project === "existing" && setup.distribution === "package") {
    const web = {
      label: "Web and desktop component",
      code: `import { Button } from "${REACT_PACKAGE}/button"`,
    }
    const expo = {
      label: "Expo component",
      code: `import { Button } from "${REACT_NATIVE_PACKAGE}/button"`,
    }
    const theme = {
      label: "Colours, shape, density, motion and fonts",
      code: "fabricator.theme.ts",
    }
    if (target === "web") return [web, theme]
    if (target === "expo") return [expo, theme]
    return [
      {
        label: "Fabricator utilities in your Tailwind CSS",
        code: `@import "${REACT_PACKAGE_TAILWIND}";`,
      },
      web,
      expo,
    ]
  }
  if (setup.project === "existing") return []
  const run = (code: string) => forPackageManager(code, packageManager)
  const open = { label: "Open the project", code: `cd ${projectName(setup)}` }

  if (setup.project === "monorepo") {
    const hasBackend = setup.backend !== "none"
    const dashboard =
      setup.backend === "none"
        ? null
        : getBackendDashboardUrl(setup.backend, projectName(setup))
    return [
      open,
      ...(setup.web
        ? [
            {
              label: hasBackend
                ? "Start the backend and the web app"
                : "Start the web app",
              code: run("npm run dev"),
            },
          ]
        : hasBackend
          ? [{ label: "Start the backend", code: run("npm run dev:backend") }]
          : []),
      ...(dashboard
        ? [
            {
              label: `Open ${setup.backend === "supabase" ? "Studio" : "the dashboard"}`,
              code: dashboard,
            },
          ]
        : []),
      ...(setup.auth === "supabase"
        ? [
            {
              label: "Read the sign-up codes while you develop",
              code: `http://127.0.0.1:${getBackendPorts(projectName(setup)).supabaseMail}`,
            },
          ]
        : []),
      ...(hasTauriMobile(setup)
        ? [
            {
              label: "Initialize the Apple host",
              code: run("npm run init:mobile:ios"),
            },
            { label: "Start on iPhone", code: run("npm run dev:mobile:ios") },
            { label: "Start on iPad", code: run("npm run dev:mobile:ipad") },
            {
              label: "Initialize the Android host",
              code: run("npm run init:mobile:android"),
            },
            {
              label: "Start on Android",
              code: run("npm run dev:mobile:android"),
            },
          ]
        : setup.mobile
          ? [{ label: "Start the mobile app", code: run("npm run dev:mobile") }]
          : []),
      ...(setup.desktop === "none"
        ? []
        : [
            {
              // Electron has no install script: its first start downloads
              // the binary, about 110 MB.
              label:
                setup.desktop === "electron"
                  ? "Open the desktop app (the first start downloads Electron)"
                  : "Open the desktop app",
              code: run("npm run dev:desktop"),
            },
          ]),
    ]
  }
  if (!isWebFramework(setup.framework)) {
    return [
      open,
      {
        label: "Build and run the app",
        code: getExpoBuildCommand(packageManager, "ios"),
      },
    ]
  }
  return [
    open,
    {
      label: "Start the app",
      code:
        setup.framework === "laravel" ? "composer run dev" : run("npm run dev"),
    },
  ]
}

const DARK_MODE_GUIDES: Partial<Record<Framework, string>> = {
  next: "/docs/dark-mode/next",
  vite: "/docs/dark-mode/vite",
  start: "/docs/dark-mode/tanstack-start",
  astro: "/docs/dark-mode/astro",
}

/** The docs page for adding a theme toggle to this setup. */
export function getDarkModeGuide(rawSetup: ProjectSetup) {
  const setup = normalizeProjectSetup(rawSetup)
  const guide =
    setup.project === "existing" ? undefined : DARK_MODE_GUIDES[setup.framework]
  return guide ?? "/docs/dark-mode"
}

export type Prerequisite = {
  id: "bun" | "rust" | "native-build" | "laravel" | "docker"
  title: string
  detail: string
  href: string
}

export function getPrerequisites(rawSetup: ProjectSetup): Prerequisite[] {
  const setup = normalizeProjectSetup(rawSetup)
  if (setup.project === "existing") return []
  return [
    ...(needsBun(setup)
      ? [
          {
            id: "bun" as const,
            title: `Bun ${MIN_BUN_VERSION} or later`,
            detail:
              "It installs the project and runs its linting, formatting and tasks. The CLI stops before writing anything without it.",
            href: "https://bun.com/docs/installation",
          },
        ]
      : []),
    ...(backendNeedsDocker(setup.backend)
      ? [
          {
            id: "docker" as const,
            title: "Docker",
            detail: `${setup.backend === "convex" ? "Convex" : "Supabase"} runs in it while you develop. The project is created either way.`,
            href: "https://docs.docker.com/get-docker/",
          },
        ]
      : []),
    ...(setup.framework === "laravel"
      ? [
          {
            id: "laravel" as const,
            title: "The Laravel installer",
            detail:
              "It creates the app. The CLI stops before writing anything without it.",
            href: "https://laravel.com/docs/installation",
          },
        ]
      : []),
    ...(setup.desktop === "tauri" || hasTauriMobile(setup)
      ? [
          {
            id: "rust" as const,
            title: "Rust",
            detail:
              "Tauri compiles with it. The project is created either way.",
            href: "https://www.rust-lang.org/tools/install",
          },
        ]
      : []),
    ...(setup.mobile || !isWebFramework(setup.framework)
      ? [
          {
            id: "native-build" as const,
            title: "Xcode or Android Studio",
            detail: "To build the app for a simulator or a device.",
            href: hasTauriMobile(setup)
              ? "https://v2.tauri.app/start/prerequisites/"
              : "https://docs.expo.dev/get-started/set-up-your-environment/",
          },
        ]
      : []),
  ]
}
