// `create` on a terminal asks for what its flags leave open, in the page's order.

import { confirm, log, text } from "@clack/prompts"
import {
  ASSISTANTS,
  AUTH_PROVIDERS,
  BACKENDS,
  BASES,
  BLOCKS,
  canHaveBackend,
  canHaveBlocks,
  DEFAULT_PROJECT_NAME,
  DEFAULT_PROJECT_SETUP,
  DESKTOP_RUNTIMES,
  FRAMEWORKS,
  getAuthSetupError,
  getPackageSetupError,
  hasTauriMobile,
  hasWebApp,
  isAuthBackend,
  isWebFramework,
  MOBILE_RUNTIMES,
  MONOREPO_FRAMEWORKS,
  type ProjectSetup,
  resolveApps,
  RUNNERS,
  SPINNER_VALUES,
  TOOLINGS,
} from "@fabricator-ui/setup"

import {
  exitIfCancelled,
  promptCheckboxes,
  type PromptChoice,
  promptSelect,
} from "../commands/shared"
import type { SetupFlags } from "./flags"

function toChoices<T extends string>(
  options: readonly { value: T; label: string; description?: string }[]
): PromptChoice<T>[] {
  return options.map(({ value, label, description }) => ({
    title: label,
    value,
    description,
  }))
}

/** Whether the flags already say what kind of project this is. */
function namesTheProject(flags: SetupFlags) {
  return (
    flags.monorepo !== undefined ||
    flags.web === false ||
    flags.mobile ||
    flags.mobileRuntime ||
    flags.desktop ||
    flags.template === "expo" ||
    flags.template === "laravel"
  )
}

function namesTheApps(flags: SetupFlags) {
  return (
    flags.web === false ||
    flags.mobile ||
    flags.mobileRuntime ||
    flags.desktop ||
    flags.template === "expo"
  )
}

async function askForApps(next: ProjectSetup) {
  if (next.project === "new") {
    const app = await promptSelect("Which app?", [
      { title: "Web", value: "web", description: "in the browser" },
      { title: "Mobile", value: "mobile", description: "React Native, Expo" },
    ])
    next.web = app === "web"
    next.mobile = app === "mobile"
    return
  }
  const apps = await promptCheckboxes(
    "Which apps? (space selects, enter confirms)",
    [
      { title: "Web", value: "web", description: "in the browser" },
      {
        title: "Mobile",
        value: "mobile",
        description: "React Native or Tauri",
      },
      { title: "Desktop", value: "desktop", description: "a native window" },
    ],
    { required: true, initial: ["web"] }
  )
  next.web = apps.includes("web")
  next.mobile = apps.includes("mobile")
  next.desktop = apps.includes("desktop")
    ? await promptSelect("Desktop runtime", toChoices(DESKTOP_RUNTIMES))
    : "none"
}

/**
 * The package, unless the answers so far rule it out (contract: docs/plans/
 * theme-contract.md). Asked only when both are possible and no flag chose.
 */
export async function askForDistribution(
  next: ProjectSetup,
  flags: SetupFlags
): Promise<ProjectSetup["distribution"]> {
  if (flags.distribution === "source") return "source"
  const issue = getPackageSetupError({ ...next, name: "" })
  if (issue) {
    if (flags.distribution === "package") throw new Error(issue)
    // A flag that ruled the package out has already said so.
    if (next.distribution === "package") {
      log.info(`Copying components into the project: ${issue}`)
    }
    return "source"
  }
  if (flags.distribution === "package" || flags.icons) {
    return next.distribution
  }
  return promptSelect(
    "How should components install?",
    [
      {
        title: "As a package (recommended)",
        value: "package" as const,
        description: "one dependency; eject a component to change its code",
      },
      {
        title: "Copied into the project",
        value: "source" as const,
        description: "every component's code in your repo",
      },
    ],
    { initial: "package" }
  )
}

/** Sign-in with the chosen backend's own library, or one that brings its backend. */
async function askForAuth(next: ProjectSetup, flags: SetupFlags) {
  if (flags.auth !== undefined) return
  const choices = AUTH_PROVIDERS.filter(
    ({ value }) =>
      !getAuthSetupError({ ...next, ...resolveApps(next), auth: value })
  )
  // Without a backend there's nothing for a sign-in to talk to.
  if (!isAuthBackend(next.backend) || choices.length === 0) return
  const isWanted = exitIfCancelled(
    await confirm({
      message: `Set up sign-in with ${choices[0]?.label}?`,
      initialValue: true,
    })
  )
  next.auth = isWanted ? next.backend : "none"
}

/** Fills in what the flags didn't say. */
export async function askForSetup(
  setup: ProjectSetup,
  flags: SetupFlags,
  hasName: boolean
): Promise<ProjectSetup> {
  const next = { ...setup }

  if (!namesTheProject(flags)) {
    next.project = await promptSelect("What are you starting?", [
      {
        title: "A new monorepo",
        value: "monorepo",
        description: "web, mobile and desktop, in one place",
      },
      {
        title: "A new project",
        value: "new",
        description: "one app in one folder",
      },
    ])
  }

  if (!hasName) {
    next.name = exitIfCancelled(
      await text({
        message: "Project name",
        placeholder: DEFAULT_PROJECT_NAME,
        defaultValue: DEFAULT_PROJECT_NAME,
      })
    )
  }

  if (!namesTheApps(flags)) {
    await askForApps(next)
    if (
      next.mobile &&
      next.project === "monorepo" &&
      (!flags.template || flags.template === "vite")
    ) {
      next.mobileRuntime = await promptSelect(
        "Mobile runtime",
        toChoices(MOBILE_RUNTIMES)
      )
      if (hasTauriMobile(next)) next.framework = "vite"
    }
  }

  const apps = resolveApps(next)
  const { project } = apps
  if (hasWebApp(apps)) {
    if (!flags.template && !hasTauriMobile(next)) {
      next.framework = await promptSelect(
        "Framework",
        toChoices(
          FRAMEWORKS.filter(
            ({ value }) =>
              isWebFramework(value) &&
              (project !== "monorepo" || MONOREPO_FRAMEWORKS.includes(value))
          )
        )
      )
    }
    if (!flags.base) {
      next.base = await promptSelect("Component primitives", toChoices(BASES))
    }
  }

  if (project === "monorepo" && canHaveBackend(next) && !flags.backend) {
    next.backend = await promptSelect(
      "Backend",
      [
        {
          title: "None",
          value: "none" as const,
          description: "apps only, for now",
        },
        ...toChoices(BACKENDS),
      ],
      { initial: DEFAULT_PROJECT_SETUP.backend }
    )
  }

  await askForAuth(next, flags)

  if (project === "monorepo" && hasWebApp(apps) && !flags.runner) {
    next.runner = await promptSelect("Task runner", toChoices(RUNNERS), {
      initial: DEFAULT_PROJECT_SETUP.runner,
    })
  }

  if (project === "monorepo" && !flags.tooling) {
    next.tooling = await promptSelect(
      "Linting and formatting",
      toChoices(TOOLINGS),
      { initial: DEFAULT_PROJECT_SETUP.tooling }
    )
  }

  next.distribution = await askForDistribution(next, flags)

  if (!next.look.spinner) {
    const spinner = await promptSelect(
      "Default spinner",
      SPINNER_VALUES.map((value) => ({
        value,
        title: value.charAt(0).toUpperCase() + value.slice(1),
      }))
    )
    // The look holds only what differs from the default.
    if (spinner !== SPINNER_VALUES[0]) next.look = { ...next.look, spinner }
  }

  if (flags.sounds === undefined) {
    next.sound = exitIfCancelled(
      await confirm({ message: "Add interface sounds?", initialValue: true })
    )
  }

  if (!flags.blocks && canHaveBlocks(resolveApps(next))) {
    next.blocks = await promptCheckboxes(
      "Start with some pages? (space selects, enter skips)",
      BLOCKS.map(({ value, label, route }) => ({
        title: label,
        value,
        description: route,
      }))
    )
  }

  if (!flags.agents) {
    next.assistants = await promptCheckboxes(
      "Which AI assistants do you use? (space selects, enter skips)",
      toChoices(ASSISTANTS)
    )
  }

  return next
}
