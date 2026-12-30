import { devNull } from "node:os"
import { Command } from "commander"

import {
  type BlockPage,
  findShellRoot,
  getWrittenRoutes,
  stepAside,
  writeBlockRoutes,
} from "../blocks/block-routes"
import { writeBlock } from "../blocks/install-blocks"
import { checkRequests } from "../registry/catalog"
import { exitLike, type RegistryResult, runRegistry } from "../registry/run"
import {
  getComponentPackage,
  getPackageOnlyDirectory,
  readComponentPackage,
} from "../setup/package-install"
import { getCatalogStyle, readComponentsJson } from "../utils/config"
import { detectFramework } from "../utils/frameworks"
import { highlight, logger } from "../utils/logger"
import { NAMESPACE, rewriteNames, usesFabricator } from "../utils/names"
import { isReactNativeProject, readPackageJson } from "../utils/native"
import {
  buildAddArgs,
  buildInstallArgs,
  detectPackageManager,
} from "../utils/package-manager"
import { runLogged } from "../utils/process"
import { assertSupportedRenderer } from "../utils/retired-renderers"
import {
  DEFAULT_STYLE,
  fabricatorItemUrl,
  getBaseUrl,
  isUrl,
} from "../utils/urls"
import {
  findWorkspaceRoot,
  listWorkspaceApps,
  syncWorkspaceAfterAdd,
} from "../utils/workspace"
import { alignExpoDependencies } from "./init-native"
import {
  fail,
  fetchCatalog,
  promptMultiselect,
  requireComponentsJson,
  resolveCwd,
} from "./shared"

export interface AddOptions {
  yes?: boolean
  overwrite?: boolean
  cwd?: string
  all?: boolean
  path?: string
  silent?: boolean
  dryRun?: boolean
  diff?: string | boolean
  view?: string | boolean
  upstream?: boolean
  /** Which monorepo apps: names, comma-separated, or `all`. */
  app?: string
}

/** A React Native project asks `/init/app-shell` for the native file. */
export function adaptItemForProject(item: string, isNative: boolean) {
  if (!isNative || !isUrl(item)) return item
  const url = new URL(item)
  if (!url.pathname.endsWith("/init/app-shell")) return item
  url.searchParams.set("platform", "native")
  return url.toString()
}

/** Flags passed through to `fabcli add` (everything except the item list and `--all`). */
export function buildAddFlags(options: AddOptions & { cwd: string }): string[] {
  const flags: string[] = []
  if (options.yes) flags.push("--yes")
  if (options.overwrite) flags.push("--overwrite")
  flags.push("--cwd", options.cwd)
  if (options.path) flags.push("--path", options.path)
  if (options.silent) flags.push("--silent")
  if (options.dryRun) flags.push("--dry-run")
  if (options.diff !== undefined && options.diff !== false) {
    flags.push(
      "--diff",
      ...(typeof options.diff === "string" ? [options.diff] : [])
    )
  }
  if (options.view !== undefined && options.view !== false) {
    flags.push(
      "--view",
      ...(typeof options.view === "string" ? [options.view] : [])
    )
  }
  return flags
}

/** Config changes are planned together with the source files, even for previews. */
export async function runWithFabricatorRegistry(
  cwd: string,
  args: string[],
  _options: { readOnly?: boolean; silent?: boolean } = {}
): Promise<RegistryResult> {
  requireComponentsJson(cwd)
  return runRegistry(args)
}

/** The apps a run at a monorepo's root applies to. */
async function resolveApps(cwd: string, app: string | undefined) {
  const apps = listWorkspaceApps(cwd, { includePackages: true })
  if (apps.length === 0) return undefined
  if (apps.length === 1 && !app) return apps
  if (app === "all") return apps
  if (app) {
    const names = app.split(",")
    const unknown = names.filter(
      (name) => !apps.some((candidate) => candidate.name === name)
    )
    if (unknown.length > 0) {
      fail(
        `No app named ${unknown.join(", ")}. This monorepo has: ${apps.map(({ name }) => name).join(", ")}.`
      )
    }
    return apps.filter(({ name }) => names.includes(name))
  }
  if (!process.stdin.isTTY) {
    fail(
      `This monorepo has several apps. Pass --app ${apps.map(({ name }) => name).join(",")} or --app all.`
    )
  }
  const picked = await promptMultiselect(
    "Which apps should get this?",
    apps.map(({ name }) => ({ title: name, value: name }))
  )
  return apps.filter(({ name }) => picked.includes(name))
}

/** After an `add` in a monorepo app: exports, and the app's own dependencies. */
async function finishWorkspaceAdd(cwd: string, silent?: boolean) {
  if (!syncWorkspaceAfterAdd(cwd)) return
  const root = findWorkspaceRoot(cwd)
  if (!root) return
  const packageManager = detectPackageManager(root)
  if (!silent) logger.info("Updating the workspace's dependencies.")
  await runLogged(packageManager, buildInstallArgs(packageManager), {
    cwd: root,
    logFile: devNull,
  })
}

type RegistryItem = { type?: unknown; files?: { target?: string }[] }

/** The items among `names` the registry has. Offline, it has none. */
async function fetchItems(names: string[], baseUrl: string) {
  const found = await Promise.all(
    names.map(async (name) => {
      try {
        const response = await fetch(
          fabricatorItemUrl(baseUrl, DEFAULT_STYLE, name),
          { signal: AbortSignal.timeout(10_000) }
        )
        if (!response.ok) return undefined
        return { name, item: (await response.json()) as RegistryItem }
      } catch {
        return undefined
      }
    })
  )
  return found.filter((entry) => entry !== undefined)
}

/** Which of `names` the registry serves as blocks, which install as source only. */
export async function findBlocks(names: string[], baseUrl = getBaseUrl()) {
  const found = await fetchItems(names, baseUrl)
  return found.flatMap(({ name, item }) =>
    item.type === "registry:block" ? [name] : []
  )
}

/** A block's page has a frame of its own, so the app's App Shell leaves it be. */
export async function frameWrittenPages(
  appDir: string,
  items: string[],
  baseUrl = getBaseUrl()
) {
  if (!findShellRoot(appDir)) return []
  const names = items.flatMap((item) =>
    item.startsWith(`${NAMESPACE}/`) ? [item.slice(NAMESPACE.length + 1)] : []
  )
  const targets = (await fetchItems(names, baseUrl)).flatMap(({ item }) =>
    item.type === "registry:block"
      ? (item.files ?? []).flatMap(({ target }) => (target ? [target] : []))
      : []
  )
  return stepAside(appDir, getWrittenRoutes(appDir, targets))
}

/** Blocks are source in every app: their files, their packages and a route. */
async function addBlocksToPackageApp(
  appDir: string,
  names: string[],
  options: AddOptions
) {
  const framework = detectFramework(appDir)
  const pages: BlockPage[] = []
  const dependencies: Record<string, string> = {}
  for (const name of names) {
    const block = await writeBlock(appDir, name, {
      baseUrl: getBaseUrl(),
      framework,
      force: options.overwrite,
      dryRun: options.dryRun,
    })
    Object.assign(dependencies, block.dependencies)
    if (block.page) pages.push(block.page)
    if (!options.silent) {
      logger.log(
        `${options.dryRun ? "Would write" : "Wrote"} ${highlight.info(name)} to ${block.folder} (${block.files.length} files).`
      )
    }
  }
  const specs = Object.entries(dependencies).map(
    ([name, version]) => `${name}@${version}`
  )
  if (options.dryRun) {
    if (specs.length) logger.log(`Would add ${specs.join(", ")}.`)
    for (const { route } of pages) logger.log(`Would open it at ${route}.`)
    return
  }
  if (specs.length > 0) {
    const packageManager = detectPackageManager(
      findWorkspaceRoot(appDir) ?? appDir
    )
    if (!options.silent)
      logger.info(`Adding what they import: ${specs.join(", ")}.`)
    await runLogged(
      packageManager,
      buildAddArgs(packageManager, specs, { isExact: false }),
      { cwd: appDir, logFile: devNull }
    )
  }
  for (const note of writeBlockRoutes(appDir, framework, pages))
    logger.log(note)
  if (options.silent) return
  for (const { route } of pages)
    logger.log(`Open it at ${highlight.info(route)}`)
}

export async function add(
  components: string[],
  rawOptions: AddOptions
): Promise<void> {
  const cwd = resolveCwd(rawOptions.cwd)
  checkRequests(
    components,
    [
      "add",
      ...components,
      ...(rawOptions.all ? ["--all"] : []),
      ...buildAddFlags({ ...rawOptions, cwd }),
    ],
    rawOptions.upstream
  )
  await assertSupportedRenderer(cwd)
  const preview = Boolean(
    rawOptions.dryRun || rawOptions.diff || rawOptions.view
  )
  const packageApp = !rawOptions.app && getPackageOnlyDirectory(cwd)
  if (packageApp) {
    const packageName = getComponentPackage(packageApp)
    const installed = readComponentPackage(packageApp, packageName)
    const names =
      components.length && !rawOptions.all
        ? components.map((name) => name.replace(/^@fabricator\//, ""))
        : installed.components
    const unknown = names.filter((name) => !installed.subpaths.has(`./${name}`))
    const blocks = unknown.length ? await findBlocks(unknown) : []
    if (unknown.some((name) => !blocks.includes(name)))
      throw new Error(
        `Unknown component or block. Check ${unknown.join(", ")}.`
      )
    if (blocks.length) {
      await addBlocksToPackageApp(packageApp, blocks, {
        ...rawOptions,
        dryRun: preview,
      })
      const others = names.filter((name) => !blocks.includes(name))
      if (others.length === 0) return
      return add(others, rawOptions)
    }
    const peers = installed.missingPeers(
      names.map((name) => `./${name}`),
      readPackageJson(packageApp)?.dependencies
    )
    if (peers.length && !preview) {
      const packageManager = detectPackageManager(
        findWorkspaceRoot(packageApp) ?? packageApp
      )
      if (!rawOptions.silent)
        logger.info(`Adding the native modules they need: ${peers.join(", ")}.`)
      await runLogged(
        packageManager,
        buildAddArgs(packageManager, peers, { isExact: true }),
        { cwd: packageApp, logFile: devNull }
      )
    }
    for (const name of names) logger.log(`Import from ${packageName}/${name}`)
    return
  }
  if (!readComponentsJson(cwd).exists && findWorkspaceRoot(cwd) === cwd) {
    const apps = await resolveApps(cwd, rawOptions.app)
    if (apps) {
      for (const app of apps) {
        if (!rawOptions.silent)
          logger.info(`Adding to ${highlight.info(app.name)}.`)
        await add(components, { ...rawOptions, app: undefined, cwd: app.dir })
      }
      return
    }
  }
  const options = { ...rawOptions, cwd }
  const flags = buildAddFlags(options)

  const config = requireComponentsJson(cwd)
  const isNative = isReactNativeProject(readPackageJson(cwd))
  let items = rewriteNames(components).map((item) =>
    adaptItemForProject(item, isNative)
  )

  if (options.all || items.length === 0) {
    const style = getCatalogStyle(config)
    const catalog = await fetchCatalog(getBaseUrl(), style)
    const ui = catalog.filter((item) => item.type === "registry:ui")
    if (options.all) {
      items = [
        ...new Set([
          ...items,
          ...ui.map((item) => `${NAMESPACE}/${item.name}`),
        ]),
      ]
    } else {
      if (!process.stdin.isTTY)
        fail("No components given. Pass item names or --all.")
      const picked = await promptMultiselect(
        "Which components would you like to add?",
        catalog
          .filter(
            (item) =>
              item.type === "registry:ui" || item.type === "registry:block"
          )
          .map((item) => ({
            title: item.name,
            value: item.name,
            description: item.description,
          }))
      )
      items = rewriteNames(picked)
    }
  }
  if (items.length === 0) fail("Nothing to add.")
  const args = ["add", ...items, ...flags]
  if (!usesFabricator(items)) return exitLike(await runRegistry(args))
  const result = await runWithFabricatorRegistry(cwd, args, {
    readOnly: preview,
    silent: options.silent,
  })
  if (result.code === 0 && !result.signal && !preview) {
    await alignExpoDependencies(cwd, { silent: options.silent })
    await finishWorkspaceAdd(cwd, options.silent)
    if (!isNative)
      for (const note of await frameWrittenPages(cwd, items)) logger.log(note)
  }
  exitLike(result)
}

export function createAddCommand(): Command {
  return new Command("add")
    .description(
      "add Fabricator components to your project (bare names resolve to @fabricator)"
    )
    .argument(
      "[components...]",
      "item names, @namespace/item addresses, URLs or local files"
    )
    .option("-y, --yes", "skip confirmation prompt")
    .option("-o, --overwrite", "overwrite existing files")
    .option(
      "-c, --cwd <cwd>",
      "the working directory (default: current directory)"
    )
    .option("-a, --all", "add all Fabricator UI components")
    .option("-p, --path <path>", "the path to add the component to")
    .option("-s, --silent", "mute output")
    .option("--dry-run", "preview changes without writing files")
    .option("--diff [path]", "show diff for a file")
    .option("--view [path]", "show file contents")
    .option(
      "--upstream",
      "print the external command for the upstream registry"
    )
    .option(
      "--app <apps>",
      "at a monorepo's root: app names, comma-separated, or all"
    )
    .action(async (components: string[], options: AddOptions) => {
      try {
        await add(components, options)
      } catch (error) {
        fail(error)
      }
    })
}
