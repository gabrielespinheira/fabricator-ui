import { Command } from "commander"

import { exitLike, runRegistry } from "../registry/run"
import { getPackageOnlyDirectory } from "../setup/package-install"
import { getBaseFromStyle } from "../utils/config"
import { logger } from "../utils/logger"
import { assertSupportedRenderer } from "../utils/retired-renderers"
import { buildInitUrl, formatBases, getBaseUrl, isBase } from "../utils/urls"
import { fail, requireComponentsJson, resolveCwd } from "./shared"

export interface ApplyOptions {
  only?: string
  base?: string
  yes?: boolean
  cwd?: string
  silent?: boolean
}

export function buildApplyArgs(
  applyUrl: string,
  options: ApplyOptions & { cwd: string }
): string[] {
  const args = ["apply", "--preset", applyUrl]
  if (options.only) args.push("--only", options.only)
  if (options.yes) args.push("--yes")
  args.push("--cwd", options.cwd)
  if (options.silent) args.push("--silent")
  return args
}

export async function apply(
  preset: string | undefined,
  rawOptions: ApplyOptions
): Promise<void> {
  const cwd = resolveCwd(rawOptions.cwd)
  if (getPackageOnlyDirectory(cwd)) {
    logger.log(
      "Customize the package with CSS variables in your app stylesheet or set its theme with init --distribution package --primary <colour> (see init --help)."
    )
    return
  }
  await assertSupportedRenderer(cwd)
  const config = requireComponentsJson(cwd)
  const base = rawOptions.base ?? getBaseFromStyle(config.style) ?? "base"
  if (!isBase(base))
    fail(`Invalid base: ${base}. Use one of: ${formatBases()}.`)

  const baseUrl = getBaseUrl()
  const applyUrl = buildInitUrl(
    { base, preset, only: rawOptions.only },
    baseUrl
  )
  const result = await runRegistry(
    buildApplyArgs(applyUrl, { ...rawOptions, cwd })
  )
  exitLike(result)
}

export function createApplyCommand(): Command {
  return new Command("apply")
    .description(
      "apply a Fabricator preset (theme, fonts, components) to an existing project"
    )
    .argument(
      "[preset]",
      "Fabricator preset name, preset code or init URL",
      "fabricator"
    )
    .option("--only <parts>", "apply only parts of the preset: theme, font")
    .option(
      "-b, --base <base>",
      `component library: ${formatBases()} (default: the project's base)`
    )
    .option(
      "-y, --yes",
      "reapply the preset to installed components without prompting"
    )
    .option(
      "-c, --cwd <cwd>",
      "the working directory (default: current directory)"
    )
    .option("-s, --silent", "mute output")
    .action(async (preset: string | undefined, options: ApplyOptions) => {
      try {
        await apply(preset, options)
      } catch (error) {
        fail(error)
      }
    })
}
