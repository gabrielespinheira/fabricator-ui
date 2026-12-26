import { existsSync, readdirSync, statSync } from "node:fs"
import { devNull } from "node:os"
import path from "node:path"
import { DEFAULT_PROJECT_SETUP } from "@fabricator-ui/setup"
import { Command } from "commander"

import { findAuthBackend } from "../setup/auth-backend"
import {
  addSetupOptions,
  hasSetupFlags,
  type SetupFlags,
  setupFromInitFlags,
} from "../setup/flags"
import { findPackageTarget } from "../setup/package-install"
import { writeProjectDocs } from "../setup/project-docs"
import { runSetup } from "../setup/run-setup"
import {
  ensureRegistry,
  getBaseFromStyle,
  readComponentsJson,
} from "../utils/config"
import { detectFramework } from "../utils/frameworks"
import { highlight, logger } from "../utils/logger"
import { rewriteNames } from "../utils/names"
import {
  isReactNativeProject,
  type ProjectPackageJson,
  readPackageJson,
} from "../utils/native"
import {
  buildInstallArgs,
  detectPackageManager,
} from "../utils/package-manager"
import { runLogged } from "../utils/process"
import { assertSupportedRenderer } from "../utils/retired-renderers"
import { exitLike, formatShadcnCommand, runShadcn } from "../utils/shadcn"
import {
  type Base,
  buildInitUrl,
  buildNativeInitUrl,
  fabricatorRegistryTemplate,
  formatBases,
  getBaseUrl,
  isBase,
} from "../utils/urls"
import {
  alignWorkspaceAliases,
  removeUnusedScaffoldLucide,
  syncWorkspaceAfterAdd,
} from "../utils/workspace"
import { initNative } from "./init-native"
import { exitIfRemovedBase, fail, promptSelect, resolveCwd } from "./shared"

export interface InitOptions extends SetupFlags {
  template?: string
  base?: string
  preset?: string
  monorepo?: boolean
  rtl?: boolean
  pointer?: boolean
  yes?: boolean
  force?: boolean
  cwd: string
  name?: string
  silent?: boolean
  cssVariables?: boolean
  reinstall?: boolean
  dryRun?: boolean
  platform?: string
}

/** Arguments for `shadcn init <initUrl> [components…] [flags]`. */
export function buildInitArgs(
  initUrl: string,
  components: string[],
  options: InitOptions & { base: Base }
): string[] {
  const args = ["init", initUrl, ...rewriteNames(components)]
  if (options.template) args.push("--template", options.template)
  args.push("--base", options.base)
  if (options.monorepo === true) args.push("--monorepo")
  if (options.monorepo === false) args.push("--no-monorepo")
  if (options.rtl === true) args.push("--rtl")
  if (options.rtl === false) args.push("--no-rtl")
  if (options.pointer) args.push("--pointer")
  if (options.yes) args.push("--yes")
  if (options.force) args.push("--force")
  args.push("--cwd", options.cwd)
  if (options.name) args.push("--name", options.name)
  if (options.silent) args.push("--silent")
  if (options.cssVariables === false) args.push("--no-css-variables")
  if (options.reinstall === true) args.push("--reinstall")
  if (options.reinstall === false) args.push("--no-reinstall")
  return args
}

/** The follow-up that swaps the template's upstream `button` for Fabricator's. */
export function buildStarterButtonArgs(
  projectDir: string,
  silent?: boolean
): string[] {
  return [
    "add",
    "@fabricator/button",
    "--overwrite",
    "--yes",
    "--cwd",
    projectDir,
    ...(silent ? ["--silent"] : []),
  ]
}

function listDirectories(dir: string): Set<string> {
  try {
    return new Set(
      readdirSync(dir).filter((entry) => {
        try {
          return statSync(path.join(dir, entry)).isDirectory()
        } catch {
          return false
        }
      })
    )
  } catch {
    return new Set()
  }
}

/**
 * Where shadcn created the project:
 * - cwd already had a package.json → shadcn initialised in place;
 * - `--name` given → `<cwd>/<name>`;
 * - otherwise the single new directory with a package.json, falling back to
 *   the template's default name (`<template>-app`).
 * Monorepo templates keep the app in `apps/web`.
 */
export function findScaffoldedProject(input: {
  cwd: string
  hadPackageJson: boolean
  before: Set<string>
  name?: string
  template?: string
}) {
  let root: string | undefined
  if (input.hadPackageJson) {
    root = input.cwd
  } else if (input.name) {
    root = path.resolve(input.cwd, input.name)
  } else {
    const created = [...listDirectories(input.cwd)].filter(
      (dir) =>
        !input.before.has(dir) &&
        existsSync(path.join(input.cwd, dir, "package.json"))
    )
    if (created.length === 1) root = path.join(input.cwd, created[0]!)
    else if (input.template) {
      const fallback = path.join(input.cwd, `${input.template}-app`)
      if (!input.before.has(`${input.template}-app`) && existsSync(fallback))
        root = fallback
    }
  }
  if (!root) return undefined
  for (const candidate of [root, path.join(root, "apps", "web")]) {
    if (existsSync(path.join(candidate, "components.json"))) {
      return { root, appDir: candidate }
    }
  }
  return undefined
}

async function initExistingProject(
  options: InitOptions & { base: Base },
  baseUrl: string
): Promise<void> {
  const registryArgs = [
    "registry",
    "add",
    `@fabricator=${fabricatorRegistryTemplate(baseUrl)}`,
    "--cwd",
    options.cwd,
    ...(options.silent ? ["--silent"] : []),
  ]
  const applyUrl = buildInitUrl(
    { base: options.base, preset: options.preset },
    baseUrl
  )
  const applyArgs = [
    "apply",
    "--preset",
    applyUrl,
    "--cwd",
    options.cwd,
    ...(options.yes ? ["--yes"] : []),
    ...(options.silent ? ["--silent"] : []),
  ]

  if (options.dryRun) {
    logger.info(
      `${highlight.info("components.json")} found: this is an existing project.`
    )
    if (options.yes) {
      logger.log(formatShadcnCommand(registryArgs))
    } else {
      logger.log(
        `Option 1, add the @fabricator registry only (keep your current theme):`
      )
      logger.log(`  ${formatShadcnCommand(registryArgs)}`)
      logger.log(`Option 2, apply the Fabricator theme:`)
      logger.log(`  ${formatShadcnCommand(applyArgs)}`)
    }
    return
  }

  const choice = options.yes
    ? "registry"
    : await promptSelect(
        `A ${highlight.info("components.json")} already exists. What would you like to do?`,
        [
          {
            title:
              "Add the @fabricator registry only (keep your current theme)",
            value: "registry" as const,
            description:
              "Fabricator components use your current theme colours.",
          },
          {
            title: "Apply the Fabricator theme",
            value: "apply" as const,
            description:
              "Applies the Fabricator theme and reinstalls your components. Commit your work first.",
          },
        ]
      )

  if (choice === "registry") {
    const result = await runShadcn(registryArgs)
    if (result.code === 0 && !result.signal && !options.silent) {
      logger.break()
      logger.log(`Add components with ${highlight.info("fabcli add <name>")}.`)
    }
    return exitLike(result)
  }

  const result = await runShadcn(applyArgs)
  if (result.code === 0 && !result.signal) {
    const ensured = ensureRegistry(
      options.cwd,
      fabricatorRegistryTemplate(baseUrl)
    )
    if (ensured.status === "added")
      logger.info(
        `Added the ${highlight.info("@fabricator")} registry to components.json.`
      )
  }
  return exitLike(result)
}

/** Which platform to set up: the flag, or what the project already is. */
export function resolvePlatform(
  platform: string | undefined,
  pkg: ProjectPackageJson | undefined
): "web" | "native" {
  if (platform === "web" || platform === "native") return platform
  if (platform !== undefined) {
    throw new Error(`Invalid platform: ${platform}. Use web or native.`)
  }
  return isReactNativeProject(pkg) ? "native" : "web"
}

/**
 * The package unless the project already copies components in, `init` names
 * components or a source-only option, or the app isn't one the package serves.
 * A reason is the note to print when the package was possible to want.
 */
export function getInitDistribution(
  cwd: string,
  components: string[],
  options: Partial<InitOptions>,
  hasComponentsJson: boolean
): { distribution: "package" | "source"; reason?: string } {
  if (options.distribution === "package" || options.distribution === "source")
    return { distribution: options.distribution }
  // A copy-in project stays copy-in; a template creates one (`create` is the
  // package's way to start a project).
  if (hasComponentsJson || options.template) return { distribution: "source" }
  if (components.length)
    return {
      distribution: "source",
      reason: `${components.join(", ")} named, so their code is copied in.`,
    }
  const sourceOnly = (
    [
      [options.preset && options.preset !== "fabricator", "--preset"],
      [options.rtl, "--rtl"],
      [options.pointer, "--pointer"],
      [options.cssVariables === false, "--no-css-variables"],
      [options.reinstall, "--reinstall"],
      [options.monorepo, "--monorepo"],
      [options.icons, "--icons"],
      [options.spinner, "--spinner"],
    ] as const
  ).find(([isSet]) => isSet)
  if (sourceOnly)
    return { distribution: "source", reason: `${sourceOnly[1]} needs it.` }
  let target: ReturnType<typeof findPackageTarget>
  try {
    target = findPackageTarget(cwd)
  } catch (error) {
    return {
      distribution: "source",
      reason: error instanceof Error ? error.message : String(error),
    }
  }
  const platform = target === "expo" ? "native" : "web"
  if (options.platform && options.platform !== platform)
    return {
      distribution: "source",
      reason: `--platform ${options.platform} in a ${platform} project.`,
    }
  return { distribution: "package" }
}

export async function init(
  components: string[],
  rawOptions: InitOptions
): Promise<void> {
  const cwd = resolveCwd(rawOptions.cwd)
  const baseUrl = getBaseUrl()
  await assertSupportedRenderer(cwd, rawOptions.platform)
  const existing = readComponentsJson(cwd)
  const existingStyle =
    existing.exists && "config" in existing ? existing.config.style : undefined
  if (existing.exists && "config" in existing)
    exitIfRemovedBase(existing.config)
  const base = rawOptions.base ?? getBaseFromStyle(existingStyle) ?? "base"
  if (!isBase(base))
    fail(`Invalid base: ${base}. Use one of: ${formatBases()}.`)
  const detectAuth = () => findAuthBackend(cwd).provider
  if (rawOptions.distribution !== undefined)
    setupFromInitFlags(rawOptions, detectAuth)
  const chosen = getInitDistribution(
    cwd,
    components,
    rawOptions,
    existing.exists
  )
  if (chosen.reason && !rawOptions.silent)
    logger.info(`Copying components into the project: ${chosen.reason}`)
  rawOptions = { ...rawOptions, distribution: chosen.distribution }
  if (rawOptions.distribution === "package") {
    if (rawOptions.template)
      throw new Error("Use create --distribution package to create a project.")
    if (rawOptions.platform) {
      const platform = findPackageTarget(cwd) === "expo" ? "native" : "web"
      if (rawOptions.platform !== platform)
        throw new Error(
          `This is a ${platform === "native" ? "React Native" : "React web"} project. Use --platform ${platform}, or leave it out.`
        )
    }
    if (components.length)
      throw new Error(
        "Package setup installs the preview catalog. Import components by name after setup."
      )
    if (
      (rawOptions.preset && rawOptions.preset !== "fabricator") ||
      rawOptions.rtl ||
      rawOptions.pointer ||
      rawOptions.cssVariables === false ||
      rawOptions.reinstall ||
      rawOptions.monorepo
    ) {
      throw new Error(
        "These init options require --distribution source. Use the theme flags (--primary, --radius, …) to customize the package theme."
      )
    }
  }
  if (hasSetupFlags(rawOptions) && !rawOptions.template) {
    return runSetup(setupFromInitFlags(rawOptions, detectAuth), {
      cwd,
      packageManager: detectPackageManager(cwd),
      ...(rawOptions.dryRun ? { dryRun: true } : {}),
      ...(rawOptions.force ? { force: true } : {}),
    })
  }
  const pkg = readPackageJson(cwd)
  if (
    resolvePlatform(rawOptions.platform, pkg) === "native" &&
    !rawOptions.template
  ) {
    if (!pkg) {
      fail(
        "No package.json here. Create the app first with npx create-expo-app, then run init inside it."
      )
    }
    return initNative(rewriteNames(components), {
      cwd,
      baseUrl,
      initUrl: buildNativeInitUrl(rawOptions.preset, baseUrl),
      yes: rawOptions.yes,
      silent: rawOptions.silent,
      dryRun: rawOptions.dryRun,
    })
  }
  const options = { ...rawOptions, cwd, base }

  if (existing.exists && !options.force && !options.template) {
    return initExistingProject(options, baseUrl)
  }

  const initUrl = buildInitUrl(
    {
      base,
      preset: options.preset,
      iconLibrary: options.icons,
      rtl: options.rtl,
      pointer: options.pointer,
      template: options.template,
      monorepo: options.monorepo,
    },
    baseUrl
  )
  const args = buildInitArgs(initUrl, components, options)

  if (options.dryRun) {
    logger.log(formatShadcnCommand(args))
    if (options.template) {
      const root = existsSync(path.join(cwd, "package.json"))
        ? cwd
        : path.join(cwd, options.name ?? `${options.template}-app`)
      const projectDir = options.monorepo
        ? path.join(root, "apps", "web")
        : root
      logger.log(
        formatShadcnCommand(buildStarterButtonArgs(projectDir, options.silent))
      )
    }
    return
  }

  const hadPackageJson = existsSync(path.join(cwd, "package.json"))
  const hadNamedDestination = Boolean(
    options.name && existsSync(path.resolve(cwd, options.name))
  )
  const before = listDirectories(cwd)
  const result = await runShadcn(args)
  if (result.code !== 0 || result.signal || !options.template)
    return exitLike(result)

  const project = findScaffoldedProject({
    cwd,
    hadPackageJson,
    before,
    name: options.name,
    template: options.template,
  })
  if (!project) {
    logger.break()
    logger.warn(
      "Could not find the new project's components.json to install the Fabricator button."
    )
    logger.log(
      `  Run ${highlight.info("fabcli add button --overwrite -c <project-dir>")} inside the new project.`
    )
    return
  }

  const { root, appDir: projectDir } = project

  ensureRegistry(projectDir, fabricatorRegistryTemplate(baseUrl))
  alignWorkspaceAliases(projectDir)
  if (!options.silent) {
    logger.break()
    logger.info(
      "Replacing the template's starter button with the Fabricator button."
    )
  }
  const followUp = await runShadcn(
    buildStarterButtonArgs(projectDir, options.silent)
  )
  if (followUp.code !== 0 && !followUp.signal) {
    logger.warn(
      `The project was created, but installing ${highlight.info("@fabricator/button")} failed.`
    )
    logger.log(
      `  Retry with ${highlight.info(`fabcli add button --overwrite -c ${projectDir}`)}.`
    )
  }
  syncWorkspaceAfterAdd(projectDir)
  if (
    followUp.code === 0 &&
    !followUp.signal &&
    !hadPackageJson &&
    !hadNamedDestination
  ) {
    if (root !== projectDir && removeUnusedScaffoldLucide(projectDir)) {
      const packageManager = detectPackageManager(root)
      await runLogged(packageManager, buildInstallArgs(packageManager), {
        cwd: root,
        logFile: devNull,
        stream: !options.silent,
      })
    }
    const framework = detectFramework(projectDir)
    if (framework) {
      writeProjectDocs(
        root,
        {
          ...DEFAULT_PROJECT_SETUP,
          name: path.basename(root),
          project: root === projectDir ? "new" : "monorepo",
          framework,
          base,
        },
        detectPackageManager(root)
      )
    }
  }
  return exitLike(followUp)
}

export function createInitCommand(): Command {
  const command = new Command("init")
    .description("set up Fabricator UI in an existing project")
    .argument(
      "[components...]",
      "items to install after init (bare names resolve to @fabricator)"
    )
    .option(
      "-t, --template <template>",
      "create a new project: next, start, vite, react-router, laravel, astro"
    )
    .option(
      "-b, --base <base>",
      `component library: ${formatBases()} (default: base, or the project's base)`
    )
    .option(
      "-p, --preset <preset>",
      "Fabricator preset name, preset code or init URL",
      "fabricator"
    )
    .option(
      "--platform <platform>",
      "web or native (React Native), auto-detected from project config"
    )
    .option("--monorepo", "scaffold a monorepo project")
    .option("--no-monorepo", "skip the monorepo prompt")
    .option("--rtl", "enable RTL support")
    .option("--no-rtl", "disable RTL support")
    .option("--pointer", "use a pointer cursor for buttons")
    .option("--css-variables", "use CSS variables for theming")
    .option("--no-css-variables", "do not use CSS variables for theming")
    .option("--reinstall", "re-install existing UI components")
    .option("--no-reinstall", "do not re-install existing UI components")
  return addSetupOptions(command)
    .option("-y, --yes", "skip confirmation prompts")
    .option("-f, --force", "force overwrite of an existing components.json")
    .option(
      "-c, --cwd <cwd>",
      "the working directory (default: current directory)"
    )
    .option("-n, --name <name>", "the name for the new project")
    .option("-s, --silent", "mute output")
    .option("--dry-run", "print the underlying command instead of running it")
    .action(async (components: string[], options: InitOptions) => {
      try {
        await init(components, options)
      } catch (error) {
        fail(error)
      }
    })
}
