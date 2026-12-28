import { ensureRegistry, readComponentsJson } from "../utils/config"
import { fabricatorRegistryTemplate, getBaseUrl } from "../utils/urls"
import {
  checkRequests,
  handoff,
  quoteArg,
  readItem,
  searchItems,
} from "./catalog"
import { install, type RunOptions } from "./install"
import { mcp } from "./mcp"
import { info } from "./project"

export interface RegistryResult {
  code: number
  signal: NodeJS.Signals | null
}
export function formatRegistryCommand(args: string[]) {
  const [op, first, ...rest] = args
  const command =
    op === "init" && first
      ? ["init", "--distribution", "source", "--preset", first, ...rest]
      : op === "registry"
        ? ["init", "--distribution", "source", "--yes", ...args.slice(3)]
        : op === "apply" && first === "--preset"
          ? ["apply", ...rest]
          : args
  return ["npx", "fabcli@latest", ...command].map(quoteArg).join(" ")
}

export async function executeRegistry(
  args: string[],
  options: RunOptions = {}
) {
  const flag = (name: string) =>
    args.includes(name) ? args[args.indexOf(name) + 1] : undefined
  const cwd = flag("--cwd") ?? options.cwd ?? process.cwd()
  const read = readComponentsJson(cwd)
  if ("error" in read) throw new Error(read.error)
  const config = read.exists ? read.config : {}
  switch (args[0]) {
    case "mcp":
      await mcp(config)
      return ""
    case "info":
      return JSON.stringify(info(cwd), null, 2)
    case "registry": {
      const result = ensureRegistry(
        cwd,
        fabricatorRegistryTemplate(getBaseUrl())
      )
      if (result.status === "missing" || result.status === "invalid")
        throw new Error("Expected a valid components.json.")
      return ""
    }
    case "search": {
      const matches = await searchItems(
        config,
        flag("--query"),
        flag("--type"),
        Number(flag("--limit") ?? 100),
        Number(flag("--offset") ?? 0)
      )
      return args.includes("--json")
        ? JSON.stringify(matches, null, 2)
        : matches.items
            .map((i) => i.addCommandArgument + "  " + (i.description ?? i.type))
            .join("\n") || "No matching items."
    }
    case "view": {
      const items = args.slice(
        1,
        args.indexOf("--cwd") < 0 ? undefined : args.indexOf("--cwd")
      )
      checkRequests(items, args)
      return JSON.stringify(
        await Promise.all(items.map((i) => readItem(i, config))),
        null,
        2
      )
    }
    case "init":
    case "apply":
    case "add":
      return install(args, options)
    default:
      return handoff(args)
  }
}
export async function captureRegistry(
  args: string[],
  options: RunOptions = {}
) {
  try {
    return {
      code: 0,
      signal: null,
      stdout: await executeRegistry(args, options),
      stderr: "",
    }
  } catch (e) {
    return {
      code: 1,
      signal: null,
      stdout: "",
      stderr: (e as Error).message + "\n",
    }
  }
}
export async function runRegistry(
  args: string[],
  options: RunOptions = {}
): Promise<RegistryResult> {
  const stdout = await executeRegistry(args, options)
  if (stdout) console.log(stdout)
  return { code: 0, signal: null }
}
export function exitLike(result: RegistryResult) {
  process.exitCode = result.code
}
