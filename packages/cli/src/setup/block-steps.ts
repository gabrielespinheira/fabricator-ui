// The setup's blocks and its sign-in, in two steps: their files and dependencies
// go in before the project installs, their routes and the session once the apps
// have a root layout.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import {
  AUTH_BLOCK,
  getBlock,
  hasExpoApp,
  hasWebApp,
  projectName,
} from "@fabricator-ui/setup"

import { type BlockPage, writeBlockRoutes } from "../blocks/block-routes"
import {
  addDependencies,
  getBlockItems,
  getSourceRoot,
  writeBlock,
} from "../blocks/install-blocks"
import { detectFramework } from "../utils/frameworks"
import { buildInstallArgs } from "../utils/package-manager"
import { runLogged } from "../utils/process"
import {
  alignWorkspaceAliases,
  findWorkspaceRoot,
  getUiPackageDir,
  listWorkspaceApps,
  syncWorkspaceAfterAdd,
} from "../utils/workspace"
import {
  type AuthApp,
  type AuthAppOptions,
  canSignIn,
  connectAuthApp,
  getScheme,
  writeAuthBlock,
} from "./auth-app"
import {
  type AuthBackend,
  findAuthBackend,
  writeAuthBackend,
} from "./auth-backend"
import { hasAuthServer } from "./backend"
import { getWebDevUrl } from "./desktop"
import { type SetupContext, sourceStep } from "./steps"

/**
 * The registry items the blocks import, for a copy-in app. A new project installs
 * them with the rest; an existing one adds them alone, keeping the files it has.
 */
export async function getSetupBlockItems(
  { setup, baseUrl }: SetupContext,
  isNative: boolean,
  isExisting = false
) {
  if (setup.distribution === "package") return []
  if ((setup.project === "existing") !== isExisting) return []
  const names = [
    ...(setup.auth === "none" ? [] : [AUTH_BLOCK]),
    ...setup.blocks,
  ]
  return names.length > 0 ? getBlockItems(baseUrl, names, isNative) : []
}

type TargetApp = Omit<AuthApp, "framework"> & {
  framework: AuthApp["framework"] | undefined
}

/** The apps a setup changes. An existing project is the app it ran in, or all. */
function getApps({ setup, cwd, webDir, mobileDir }: SetupContext): TargetApp[] {
  if (setup.project !== "existing") {
    return [
      ...(hasWebApp(setup)
        ? [
            {
              dir: webDir,
              framework: setup.framework,
              hasServer: hasAuthServer(setup, setup.framework),
            },
          ]
        : []),
      ...(hasExpoApp(setup)
        ? [{ dir: mobileDir, framework: "expo" as const, hasServer: false }]
        : []),
    ]
  }
  const dirs =
    findWorkspaceRoot(cwd) === cwd
      ? listWorkspaceApps(cwd, { includePackages: true }).map(({ dir }) => dir)
      : []
  return (dirs.length > 0 ? dirs : [cwd]).map((dir) => {
    const framework = detectFramework(dir)
    const root = findWorkspaceRoot(dir)
    // A desktop window loads a static build of the web app.
    const hasDesktop = root && existsSync(path.join(root, "apps/desktop"))
    return {
      dir,
      framework,
      hasServer: framework === "next" && !hasDesktop,
    }
  })
}

const isWeb = (app: TargetApp) => app.framework !== "expo"

/** `my-app` → `My app`, for the words on the sign-in pages. */
export function toAppName(name: string) {
  const words = name.replace(/[-_]+/g, " ").trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** The name `create` gave the project: its backend's ports come from it. */
function getProjectName(root: string) {
  const file = path.join(root, "package.json")
  const manifest: { name?: unknown } = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : {}
  return typeof manifest.name === "string" ? manifest.name : path.basename(root)
}

function getAuthPlan(context: SetupContext) {
  const { setup, baseUrl, packageManager } = context
  if (setup.auth === "none") return undefined
  const apps = getApps(context).filter((app): app is AuthApp =>
    canSignIn(app.framework)
  )
  const [first] = apps
  if (!first) {
    throw new Error(
      "Sign-in is set up in Next.js, Vite, TanStack Start, React Router and Expo apps. Run this in one of them."
    )
  }
  const backend = findAuthBackend(first.dir, setup.auth)
  const root = findWorkspaceRoot(first.dir) ?? first.dir
  const name =
    setup.project === "existing" ? getProjectName(root) : projectName(setup)
  const mobile = [
    ...apps.filter((app) => app.framework === "expo").map(({ dir }) => dir),
    path.join(root, "apps/mobile"),
  ].find((dir) => getScheme(dir))
  const web =
    apps.find(isWeb)?.framework ?? detectFramework(path.join(root, "apps/web"))
  const scheme = mobile && getScheme(mobile)
  const options: AuthAppOptions = {
    baseUrl,
    packageManager,
    projectName: name,
    appName: toAppName(name.replace(/^@[^/]+\//, "")),
    scheme,
  }
  return {
    apps,
    backend,
    options,
    siteUrl: web ? getWebDevUrl(web) : `${scheme ?? "myapp"}://`,
  }
}

const SKIPPED_FOLDERS = ["node_modules", "dist", "build", "out"]

function listSources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      return entry.name.startsWith(".") || SKIPPED_FOLDERS.includes(entry.name)
        ? []
        : listSources(file)
    }
    return /\.[jt]sx?$/.test(entry.name) ? [file] : []
  })
}

/** Remembers the code in these folders. The result puts back what changed. */
export function keepSources(dirs: (string | undefined)[]) {
  const sources = new Map(
    dirs
      .flatMap((dir) => (dir && existsSync(dir) ? listSources(dir) : []))
      .map((file) => [file, readFileSync(file, "utf8")])
  )
  return () => {
    for (const [file, content] of sources) {
      if (!existsSync(file) || readFileSync(file, "utf8") !== content) {
        writeFileSync(file, content)
      }
    }
  }
}

/** An existing or single project has no install step after this one. */
function installsLater({ setup }: SetupContext) {
  return setup.project === "monorepo"
}

export async function addBlocks(context: SetupContext) {
  const { setup, baseUrl, packageManager, logFile, stream } = context
  const plan = getAuthPlan(context)
  if (plan) {
    const { apps, backend, options, siteUrl } = plan
    // First, since it stops at a sign-in the project already has.
    context.notes.push(
      ...writeAuthBackend(backend, { appName: options.appName, siteUrl })
    )
    for (const app of apps) await writeAuthBlock(app, backend, options)
  }
  const allApps = getApps(context)
  for (const app of allApps) {
    for (const name of setup.blocks) {
      const block = await writeBlock(app.dir, name, {
        baseUrl,
        framework: app.framework,
      })
      addDependencies(app.dir, block.dependencies)
    }
  }
  if (installsLater(context)) return
  for (const app of plan ? plan.apps : allApps) {
    const items = await getSetupBlockItems(context, !isWeb(app), true)
    if (items.length === 0) continue
    alignWorkspaceAliases(app.dir)
    const restore = keepSources([app.dir, getUiPackageDir(app.dir)])
    // Without --overwrite it asks about each file that differs, and with no one
    // to answer it stops there and calls that a success.
    await sourceStep(context, [
      "add",
      ...items,
      "--yes",
      "--overwrite",
      "--cwd",
      app.dir,
    ])
    restore()
    syncWorkspaceAfterAdd(app.dir)
  }
  const root = findWorkspaceRoot(context.root) ?? context.root
  await runLogged(packageManager, buildInstallArgs(packageManager), {
    cwd: root,
    logFile,
    stream,
  })
}

export async function connectBlocks(context: SetupContext) {
  const { setup, notes } = context
  const plan = getAuthPlan(context)
  // Said once for the web app and the mobile one: the addresses are the same.
  const ready = new Set<string>()
  const left: string[] = []
  for (const app of getApps(context)) {
    const folder = path.posix.join(
      getSourceRoot(app.dir, app.framework),
      "blocks"
    )
    const pages: BlockPage[] = setup.blocks.map((name) => ({
      route: getBlock(name).route,
      file: `${folder}/${name}/${isWeb(app) ? "page" : name}.tsx`,
    }))
    const notesLeft = writeBlockRoutes(app.dir, app.framework, pages)
    for (const { route, file } of pages) {
      if (!notesLeft.some((note) => note.includes(file))) ready.add(route)
    }
    left.push(...notesLeft)
  }
  if (ready.size > 0) notes.push(getPagesNote([...ready]))
  notes.push(...left)
  if (!plan) return
  for (const app of plan.apps) {
    notes.push(...connectAuthApp(app, plan.backend, plan.options))
  }
  notes.push(...getAuthNotes(plan.backend, setup.desktop !== "none"))
}

function getPagesNote(routes: string[]) {
  const list = new Intl.ListFormat("en").format(routes)
  return routes.length === 1
    ? `Your new page is at ${list}. Link it from your navigation.`
    : `Your new pages are at ${list}. Link them from your navigation.`
}

function getAuthNotes(
  { provider, isShared }: AuthBackend,
  hasDesktop: boolean
) {
  return [
    ...(provider === "convex" && !isShared
      ? [
          "Run `npx convex dev` to push the sign-in functions and generate their types. Set SITE_URL on the deployment if your app isn't at the address in convex/auth.ts.",
        ]
      : []),
    ...(provider === "convex" && hasDesktop
      ? [
          "Convex Auth's links open in the browser, so people create their account on the website and then sign in on the desktop.",
        ]
      : []),
    `Point the Help, Status, Terms and Privacy links in blocks/${AUTH_BLOCK} at your own pages.`,
  ]
}
