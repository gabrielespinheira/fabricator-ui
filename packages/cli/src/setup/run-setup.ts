// Runs a plan: one line per step, child output in a log file, and the log's tail
// when something fails.

import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { spinner } from "@clack/prompts"
import {
  getNextSteps,
  getPrerequisites,
  getSetupPackageManager,
  getTauriMobileSetupError,
  MIN_BUN_VERSION,
  needsBun,
  normalizeProjectSetup,
  type PackageManager,
  planSetup,
  type PlanStep,
  projectName,
  type ProjectSetup,
  type StepId,
} from "@fabricator-ui/setup"

import { highlight, logger } from "../utils/logger"
import { getBaseUrl } from "../utils/urls"
import { findPackageTarget } from "./package-install"
import { checkPackageScaffold } from "./package-scaffold"
import { INTERACTIVE_STEPS, type SetupContext, STEPS } from "./steps"

export type RunOptions = {
  cwd: string
  packageManager: PackageManager
  dryRun?: boolean
  json?: boolean
  force?: boolean
  /** Runs just these steps: `auth add` leaves the rest of the project alone. */
  only?: readonly StepId[]
}

function getPaths(setup: ProjectSetup, cwd: string) {
  const root =
    setup.project === "existing" ? cwd : path.join(cwd, projectName(setup))
  const isMonorepo = setup.project === "monorepo"
  return {
    root,
    webDir: isMonorepo ? path.join(root, "apps/web") : root,
    mobileDir: isMonorepo ? path.join(root, "apps/mobile") : root,
    desktopDir: path.join(root, "apps/desktop"),
  }
}

function printPlan(steps: PlanStep[]) {
  for (const [index, step] of steps.entries()) {
    logger.log(`${highlight.dim(`${index + 1}.`)} ${step.title}`)
    logger.log(`   ${highlight.dim(step.detail)}`)
  }
}

function formatSeconds(milliseconds: number) {
  return `${Math.round(milliseconds / 1000)}s`
}

function printFailure(step: PlanStep, error: unknown, logFile: string) {
  logger.break()
  logger.error(
    `${step.title} failed: ${error instanceof Error ? error.message : String(error)}`
  )
  try {
    const tail = readFileSync(logFile, "utf8").trim().split("\n").slice(-20)
    logger.log(highlight.dim(tail.join("\n")))
  } catch {
    // Nothing was logged yet.
  }
  logger.break()
  logger.log(`Full log: ${highlight.info(logFile)}`)
  logger.log("Run the same command again to pick up where it stopped.")
}

function printSummary(
  context: SetupContext,
  packageTarget: "web" | "expo" | undefined,
  isPartial: boolean
) {
  const { setup, packageManager, notes } = context
  logger.break()
  logger.success(isPartial ? "Done." : `${projectName(setup)} is ready.`)
  const prerequisites = getPrerequisites(setup)
  if (prerequisites.length > 0) {
    logger.break()
    logger.log("Before you run it:")
    for (const item of prerequisites) {
      logger.log(`  ${item.title}: ${highlight.dim(item.href)}`)
    }
  }
  if (notes.length > 0) {
    logger.break()
    logger.log(notes.length === 1 ? "One thing left for you:" : "Left for you:")
    for (const note of notes) logger.log(`  ${note}`)
  }
  const next = isPartial
    ? []
    : getNextSteps(setup, packageManager, packageTarget)
  if (next.length > 0) {
    logger.break()
    logger.log("Next:")
    for (const step of next) {
      logger.log(`  ${highlight.info(step.code)}  ${highlight.dim(step.label)}`)
    }
  }
}

function isAtLeast(version: string, minimum: string) {
  const parts = (value: string) =>
    value
      .split("-")[0]!
      .split(".")
      .map((part) => Number(part) || 0)
  const [have, need] = [parts(version), parts(minimum)]
  for (let index = 0; index < need.length; index++) {
    const diff = (have[index] ?? 0) - need[index]!
    if (diff !== 0) return diff > 0
  }
  return true
}

/** Bun's tooling and runner call `bun lint`, which Bun 1.5 added. */
export function getBunError(readVersion: () => string) {
  let version: string
  try {
    version = readVersion().trim()
  } catch {
    version = ""
  }
  if (version && isAtLeast(version, MIN_BUN_VERSION)) return undefined
  const found = version
    ? `This machine has Bun ${version}.`
    : "Bun isn't installed."
  return `This project lints, formats and runs its tasks with Bun, which needs Bun ${MIN_BUN_VERSION} or later. ${found} Install it from https://bun.com/docs/installation, or choose --tooling biome --runner turborepo.`
}

/** Runs a setup. Sets a failing exit code instead of throwing. */
export async function runSetup(rawSetup: ProjectSetup, options: RunOptions) {
  const issue = getTauriMobileSetupError(rawSetup)
  if (issue) throw new Error(issue)
  const setup = normalizeProjectSetup(rawSetup)
  const { only } = options
  const steps = planSetup(setup).filter(({ id }) => !only || only.includes(id))
  const { cwd, json } = options
  // Bun's tools need Bun, so the project installs with it whatever ran the CLI.
  const packageManager = getSetupPackageManager(setup, options.packageManager)
  let packageTarget: "web" | "expo" | undefined
  // Part of a setup changes an app that has the package already.
  if (setup.distribution === "package" && !only) {
    if (setup.project === "existing")
      packageTarget = findPackageTarget(cwd) === "expo" ? "expo" : "web"
    else checkPackageScaffold(getPaths(setup, cwd).root, projectName(setup))
  }

  if (options.dryRun) {
    if (json) {
      logger.log(JSON.stringify({ setup, steps }, null, 2))
    } else {
      printPlan(steps)
    }
    return
  }

  if (needsBun(setup)) {
    const bunError = getBunError(() =>
      execFileSync("bun", ["--version"], { encoding: "utf8" })
    )
    if (bunError) throw new Error(bunError)
    if (options.packageManager !== "bun" && !json) {
      logger.info("Installing with Bun, which runs this project's tooling.")
    }
  }

  const logFile = path.join(
    mkdtempSync(path.join(tmpdir(), "fabricator-ui-")),
    "setup.log"
  )
  const context: SetupContext = {
    setup,
    cwd,
    ...getPaths(setup, cwd),
    baseUrl: getBaseUrl(),
    packageManager,
    logFile,
    stream: Boolean(process.env.FABRICATOR_VERBOSE),
    force: Boolean(options.force),
    notes: [],
  }
  const results: { id: string; title: string; seconds: number }[] = []
  const useSpinner = Boolean(process.stdout.isTTY) && !json && !context.stream

  for (const step of steps) {
    const startedAt = Date.now()
    const isInteractive = INTERACTIVE_STEPS.includes(step.id)
    const spin = useSpinner && !isInteractive ? spinner() : undefined
    spin?.start(step.title)
    if (!spin && !json) logger.log(step.title)
    try {
      await STEPS[step.id](context)
    } catch (error) {
      spin?.error(step.title)
      if (json) {
        logger.log(
          JSON.stringify(
            {
              ok: false,
              failedStep: step.id,
              error: error instanceof Error ? error.message : String(error),
              logFile,
              steps: results,
            },
            null,
            2
          )
        )
      } else {
        printFailure(step, error, logFile)
      }
      process.exitCode = 1
      return
    }
    const elapsed = Date.now() - startedAt
    results.push({
      id: step.id,
      title: step.title,
      seconds: Math.round(elapsed / 1000),
    })
    spin?.stop(`${step.title} ${highlight.dim(formatSeconds(elapsed))}`)
  }

  if (json) {
    logger.log(
      JSON.stringify(
        {
          ok: true,
          projectDir: context.root,
          steps: results,
          notes: context.notes,
          prerequisites: getPrerequisites(setup),
          nextSteps: only
            ? []
            : getNextSteps(setup, packageManager, packageTarget),
          logFile,
        },
        null,
        2
      )
    )
    return
  }
  printSummary(context, packageTarget, Boolean(only))
}
