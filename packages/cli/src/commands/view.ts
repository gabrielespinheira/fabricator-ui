import { Command } from "commander"

import { checkRequests } from "../registry/catalog"
import { exitLike, runRegistry } from "../registry/run"
import { assertSupportedRenderer } from "../utils/retired-renderers"
import { fail, resolveCwd, resolveReadAddresses } from "./shared"

export interface ViewOptions {
  cwd?: string
  upstream?: boolean
}

export async function view(
  items: string[],
  rawOptions: ViewOptions
): Promise<void> {
  const cwd = resolveCwd(rawOptions.cwd)
  checkRequests(items, ["view", ...items, "--cwd", cwd], rawOptions.upstream)
  if (!rawOptions.upstream) await assertSupportedRenderer(cwd)
  const addresses = resolveReadAddresses(cwd, items, {
    upstream: rawOptions.upstream,
  })
  exitLike(await runRegistry(["view", ...addresses, "--cwd", cwd]))
}

export function createViewCommand(): Command {
  return new Command("view")
    .description("view Fabricator UI items from the registry")
    .argument("<items...>", "item names or addresses")
    .option(
      "-c, --cwd <cwd>",
      "the working directory (default: current directory)"
    )
    .option("--upstream", "print the command to view upstream items")
    .action(async (items: string[], options: ViewOptions) => {
      try {
        await view(items, options)
      } catch (error) {
        fail(error)
      }
    })
}
