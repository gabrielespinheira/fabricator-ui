import { AUTH_PROVIDERS, type AuthProviderName } from "@fabricator-ui/setup"
import { Command } from "commander"

import { findAuthBackend } from "../setup/auth-backend"
import { setupFromInitFlags } from "../setup/flags"
import { getPackageOnlyDirectory } from "../setup/package-install"
import { runSetup } from "../setup/run-setup"
import { readComponentsJson } from "../utils/config"
import { detectPackageManager } from "../utils/package-manager"
import { findWorkspaceRoot, listWorkspaceApps } from "../utils/workspace"
import { fail, resolveCwd } from "./shared"

export type AuthAddOptions = { cwd?: string; dryRun?: boolean; json?: boolean }

function parseProvider(
  value: string | undefined
): AuthProviderName | undefined {
  if (value === undefined) return undefined
  const provider = AUTH_PROVIDERS.find((choice) => choice.value === value)
  if (!provider) {
    throw new Error(`Unknown sign-in "${value}". Use convex or supabase.`)
  }
  return provider.value
}

/** Sign-in for an app that already uses Fabricator UI, or every one in a monorepo. */
export async function addAuth(
  value: string | undefined,
  options: AuthAddOptions
) {
  const cwd = resolveCwd(options.cwd)
  // At a monorepo's root every app gets it; they install the same way.
  const [first] =
    findWorkspaceRoot(cwd) === cwd
      ? listWorkspaceApps(cwd, { includePackages: true })
      : []
  const appDir = first?.dir ?? cwd
  const isPackage = Boolean(getPackageOnlyDirectory(appDir))
  if (!isPackage && !readComponentsJson(appDir).exists) {
    throw new Error(
      "Set up Fabricator UI in this app first: fabcli init. Then run this again."
    )
  }
  const { provider } = findAuthBackend(appDir, parseProvider(value))
  const setup = setupFromInitFlags({
    auth: provider,
    distribution: isPackage ? "package" : "source",
  })
  await runSetup(setup, {
    cwd,
    packageManager: detectPackageManager(findWorkspaceRoot(cwd) ?? cwd),
    only: ["add-blocks", "connect-blocks"],
    ...(options.dryRun ? { dryRun: true } : {}),
    ...(options.json ? { json: true } : {}),
  })
}

export function createAuthCommand(): Command {
  const auth = new Command("auth").description(
    "sign-in pages wired to Convex Auth or Supabase Auth"
  )
  auth
    .command("add")
    .description("add sign-in to this app, or to a monorepo's apps")
    .argument(
      "[provider]",
      "convex or supabase (default: the one the project uses)"
    )
    .option("-y, --yes", "accepted for scripts; this command never asks")
    .option("--dry-run", "print the plan and write nothing")
    .option("--json", "machine-readable output, for agents")
    .option(
      "-c, --cwd <cwd>",
      "the working directory (default: current directory)"
    )
    .action(async (provider: string | undefined, options: AuthAddOptions) => {
      try {
        await addAuth(provider, options)
      } catch (error) {
        fail(error)
      }
    })
  return auth
}
