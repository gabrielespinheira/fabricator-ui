import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { devNull } from "node:os"
import path from "node:path"
import { confirm, isCancel } from "@clack/prompts"
import { Command } from "commander"
import { z } from "zod"

import pkg from "../../package.json" with { type: "json" }
import { resolveVersion } from "../setup/package-install"
import { writeSkill } from "../setup/skill"
import { fetchLatestVersions } from "../update/npm-registry"
import {
  buildPackageInstalls,
  checkPackage,
  findDeclaredPackages,
  isOlderVersion,
  type PackageCheck,
  type PackageStatus,
} from "../update/packages"
import { highlight, logger } from "../utils/logger"
import { readPackageJson } from "../utils/native"
import { detectPackageManager } from "../utils/package-manager"
import { runLogged } from "../utils/process"
import { captureShadcn, exitLike, runShadcn } from "../utils/shadcn"
import {
  findWorkspaceRoot,
  listPackageFolders,
  listWorkspaceApps,
} from "../utils/workspace"
import { fail, requireComponentsJson, resolveCwd } from "./shared"

const installedItemsSchema = z.object({
  components: z.array(z.unknown()).optional(),
})

type UpdateOptions = {
  cwd?: string
  yes?: boolean
  dryRun?: boolean
  force?: boolean
}

export function parseInstalledItems(stdout: string): string[] {
  const { components = [] } = installedItemsSchema.parse(JSON.parse(stdout))
  return components.filter((name): name is string => typeof name === "string")
}

export function buildComponentUpdateArgs(
  items: string[],
  options: { cwd: string; dryRun?: boolean }
) {
  return [
    "add",
    ...items.map((name) => `@fabricator/${name}`),
    ...(options.dryRun ? ["--dry-run"] : ["--overwrite"]),
    "--yes",
    "--cwd",
    options.cwd,
  ]
}

function isGitDirty(cwd: string) {
  try {
    return (
      execFileSync("git", ["status", "--porcelain"], {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim() !== ""
    )
  } catch {
    return false
  }
}

/** The folders whose copy-in components a run at `cwd` updates. */
function findComponentFolders(cwd: string) {
  if (existsSync(path.join(cwd, "components.json"))) return [cwd]
  if (findWorkspaceRoot(cwd) !== cwd) return []
  return listWorkspaceApps(cwd).map(({ dir }) => dir)
}

function findPackageChecks(root: string): PackageCheck[] {
  return listPackageFolders(root).flatMap((directory) =>
    findDeclaredPackages(readPackageJson(directory) ?? {}).map((declared) => ({
      ...declared,
      directory,
      installed: resolveVersion(directory, declared.name),
    }))
  )
}

async function readInstalledItems(cwd: string) {
  const info = await captureShadcn(["info", "--json", "--cwd", cwd])
  if (info.code !== 0)
    throw new Error(`Couldn't read the components in ${cwd}.`)
  return parseInstalledItems(info.stdout)
}

function describePackage(status: PackageStatus) {
  const current = status.installed ?? status.range
  switch (status.state) {
    case "outdated":
      return `${current} → ${highlight.success(status.latest)}`
    case "current":
      return highlight.dim(`${current}, up to date`)
    case "unmanaged":
      return highlight.dim(`${status.range}, update it where it's defined`)
  }
}

/** Components a package app ejected (`fabricator.ejected`), which an update leaves alone. */
export function readEjected(directory: string) {
  const manifest = readPackageJson(directory) as
    | { fabricator?: { ejected?: Record<string, string> } }
    | undefined
  return Object.entries(manifest?.fabricator?.ejected ?? {})
}

function printPlan(
  root: string,
  statuses: PackageStatus[],
  components: { directory: string; items: string[] }[]
) {
  const where = (directory: string) => {
    const relative = path.relative(root, directory)
    return relative ? ` ${highlight.dim(`(${relative})`)}` : ""
  }
  if (statuses.length > 0) {
    logger.log(highlight.bold("Packages"))
    for (const status of statuses)
      logger.log(
        `  ${status.name} ${describePackage(status)}${where(status.directory)}`
      )
    for (const directory of new Set(statuses.map((status) => status.directory)))
      for (const [name, version] of readEjected(directory))
        logger.log(
          highlight.dim(
            `  ${name} stays as ejected from ${version}${where(directory)}: update its file yourself, or eject it again with --force.`
          )
        )
  }
  for (const { directory, items } of components) {
    logger.log(`${highlight.bold("Components")}${where(directory)}`)
    logger.log(
      items.length > 0
        ? `  ${items.join(", ")}`
        : highlight.dim("  none installed")
    )
  }
}

function warnIfCliOutdated(latest: string | undefined) {
  if (!latest || !isOlderVersion(pkg.version, latest)) return
  logger.warn(
    `This is fabricator-ui ${pkg.version}; ${latest} is out. Run ${highlight.info("npx fabricator-ui@latest update")} for its fixes and agent skill.`
  )
}

function updateSkill(root: string) {
  const assistants = [
    ...(existsSync(path.join(root, ".claude/skills/fabricator"))
      ? (["claude"] as const)
      : []),
    ...(existsSync(path.join(root, ".agents/skills/fabricator"))
      ? (["codex"] as const)
      : []),
  ]
  if (assistants.length === 0) return
  writeSkill(root, [...assistants])
  logger.info("Updated the agent skill.")
}

async function update(names: string[], options: UpdateOptions) {
  const cwd = resolveCwd(options.cwd)
  const root = findWorkspaceRoot(cwd) ?? cwd
  const componentFolders = findComponentFolders(cwd)
  for (const directory of componentFolders) requireComponentsJson(directory)
  const checks = names.length > 0 ? [] : findPackageChecks(root)
  if (names.length > 0 && componentFolders.length === 0)
    requireComponentsJson(cwd)
  if (checks.length === 0 && componentFolders.length === 0) {
    throw new Error(
      `No Fabricator UI packages or components in ${cwd}. Run fabricator-ui init first, or pass -c <path>.`
    )
  }

  const latest = await fetchLatestVersions([
    ...new Set([pkg.name, ...checks.map(({ name }) => name)]),
  ])
  warnIfCliOutdated(latest[pkg.name])
  const statuses = checks.flatMap((check) => {
    const version = latest[check.name]
    return version ? [checkPackage(check, version)] : []
  })
  const components = await Promise.all(
    componentFolders.map(async (directory) => ({
      directory,
      items: names.length > 0 ? names : await readInstalledItems(directory),
    }))
  )
  printPlan(root, statuses, components)

  const packageManager = detectPackageManager(root)
  const installs = buildPackageInstalls(packageManager, statuses)
  const componentRuns = components.filter(({ items }) => items.length > 0)
  if (installs.length === 0 && componentRuns.length === 0) {
    logger.success("Everything is up to date.")
    return
  }
  if (options.dryRun) {
    for (const { directory, items } of componentRuns) {
      const result = await runShadcn(
        buildComponentUpdateArgs(items, { cwd: directory, dryRun: true })
      )
      if (result.code !== 0 || result.signal) return exitLike(result)
    }
    return
  }
  if (isGitDirty(root) && !options.force) {
    throw new Error(
      "Updating changes package.json and overwrites your component files, and this project has uncommitted work. Commit it first, or pass --force."
    )
  }
  if (!options.yes && process.stdin.isTTY) {
    const isSure = await confirm({
      message:
        componentRuns.length > 0
          ? "Update? Your edits to these components will show up as a git diff."
          : "Update these packages?",
    })
    if (isCancel(isSure) || !isSure) return
  }

  for (const { directory, args } of installs) {
    await runLogged(packageManager, args, {
      cwd: directory,
      logFile: devNull,
      stream: true,
    })
  }
  for (const { directory, items } of componentRuns) {
    const result = await runShadcn(
      buildComponentUpdateArgs(items, { cwd: directory })
    )
    if (result.code !== 0 || result.signal) return exitLike(result)
  }
  updateSkill(root)
  logger.success("Fabricator UI is up to date.")
}

export function createUpdateCommand(): Command {
  return new Command("update")
    .alias("upgrade")
    .description(
      "update your Fabricator UI packages, icons and components to their latest versions"
    )
    .argument(
      "[items...]",
      "components to update (default: every package and installed component)"
    )
    .option("-y, --yes", "skip the confirmation")
    .option("-f, --force", "update over uncommitted work")
    .option("--dry-run", "show what would change")
    .option(
      "-c, --cwd <cwd>",
      "the working directory (default: current directory)"
    )
    .action(async (items: string[], options: UpdateOptions) => {
      try {
        await update(items, options)
      } catch (error) {
        fail(error)
      }
    })
}
