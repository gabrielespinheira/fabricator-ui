import { Command } from "commander"

import { exitLike, runRegistry } from "../registry/run"
import { NAMESPACE } from "../utils/names"
import { fail, resolveCwd } from "./shared"

export interface SearchOptions {
  query?: string
  type?: string
  limit?: string
  offset?: string
  json?: boolean
  cwd?: string
}

export function buildSearchArgs(
  registry: string,
  query: string | undefined,
  options: SearchOptions & { cwd: string }
): string[] {
  const args = ["search", registry]
  if (query) args.push("--query", query)
  if (options.type) args.push("--type", options.type)
  if (options.limit) args.push("--limit", options.limit)
  if (options.offset) args.push("--offset", options.offset)
  if (options.json) args.push("--json")
  args.push("--cwd", options.cwd)
  return args
}

export async function search(
  query: string | undefined,
  rawOptions: SearchOptions
): Promise<void> {
  const cwd = resolveCwd(rawOptions.cwd)
  const options = { ...rawOptions, cwd }
  const q = query ?? rawOptions.query
  exitLike(await runRegistry(buildSearchArgs(NAMESPACE, q, options)))
}

export function createSearchCommand(): Command {
  return new Command("search")
    .alias("list")
    .description("search Fabricator UI items")
    .argument("[query]", "query string")
    .option("-q, --query <query>", "query string")
    .option(
      "-t, --type <type>",
      "filter by item type, e.g. ui, block, hook (comma-separated)"
    )
    .option("-l, --limit <number>", "maximum number of items to display")
    .option("-o, --offset <number>", "number of items to skip")
    .option("--json", "output as JSON")
    .option(
      "-c, --cwd <cwd>",
      "the working directory (default: current directory)"
    )
    .action(async (query: string | undefined, options: SearchOptions) => {
      try {
        await search(query, options)
      } catch (error) {
        fail(error)
      }
    })
}
