// Sign-in in one app: the auth-01 block wired to the backend's own auth library,
// a session around the app, and /auth for anyone signed out.

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"
import {
  AUTH_BLOCK,
  AUTH_FRAMEWORKS,
  AUTH_ROUTE,
  type Framework,
  getBackendEnv,
  getPublicEnvPrefix,
  type PackageManager,
} from "@fabricator-ui/setup"
import { z } from "zod"

import { relativeImport } from "../blocks/block-files"
import { stepAside, writeBlockRoutes } from "../blocks/block-routes"
import {
  addDependencies,
  getBlockImports,
  getMissingDependencies,
  getSourceRoot,
  writeBlock,
} from "../blocks/install-blocks"
import {
  insertAccountStatus,
  mountAccountMenu,
  mountAuthRoot,
} from "../mount/auth"
import type { AuthBackend } from "./auth-backend"
import {
  BACKEND_PACKAGE,
  BACKEND_VERSIONS,
  buildBackendClientFile,
  HOME_FILES,
  workspaceVersion,
} from "./backend"
import { renderTemplate } from "./desktop"
import { getTemplatesRoot } from "./templates"

export type AuthApp = {
  dir: string
  framework: Framework
  /** Next.js checks the session on its server; a static export can't. */
  hasServer: boolean
}

export type AuthAppOptions = {
  baseUrl: string
  packageManager: PackageManager
  /** The project's name: its ports in packages/backend come from it. */
  projectName: string
  appName: string
  /** The mobile app's URL scheme, when the project has one. */
  scheme: string | undefined
}

export function canSignIn(framework: Framework | undefined) {
  return (
    framework !== undefined &&
    (framework === "expo" || AUTH_FRAMEWORKS.includes(framework))
  )
}

const appJson = z.looseObject({
  expo: z.looseObject({
    scheme: z.union([z.string(), z.array(z.string())]).optional(),
    plugins: z.array(z.unknown()).optional(),
  }),
})

function readAppJson(dir: string) {
  const file = path.join(dir, "app.json")
  if (!existsSync(file)) return undefined
  return appJson.safeParse(JSON.parse(readFileSync(file, "utf8"))).data
}

/** What opens the Expo app from a link: `myapp` in `myapp://auth`. */
export function getScheme(dir: string) {
  const scheme = readAppJson(dir)?.expo.scheme
  return typeof scheme === "string" ? scheme : scheme?.[0]
}

function addExpoPlugin(dir: string, name: string) {
  const config = readAppJson(dir)
  if (!config) return
  const plugins = config.expo.plugins ?? []
  if (plugins.some((plugin) => [plugin].flat()[0] === name)) return
  writeFileSync(
    path.join(dir, "app.json"),
    `${JSON.stringify({ ...config, expo: { ...config.expo, plugins: [...plugins, name] } }, null, 2)}\n`
  )
}

/** The block without its sample actions, in the project's name. */
export function toProjectAuthBlock(
  file: { path: string; content: string },
  appName: string
) {
  if (file.path === "page.tsx" || file.path === "lib/auth-sample.ts") {
    return undefined
  }
  return file.content
    .replace(/^import \{ sampleAuthActions \} from .*\n/m, "")
    .replace("  actions = sampleAuthActions,", "  actions,")
    .replace("  actions?: AuthActions", "  actions: AuthActions")
    .replace(
      /pass your auth library's calls as `actions` in place\n\/\/ of lib\/auth-sample, and open your app in `onSignedIn`\./,
      "change this file; lib/auth.ts holds the calls\n// behind it."
    )
    .replace("Welcome back. Use your work account.", "Welcome back.")
    .replace("Free for 14 days. No card needed.", "It takes a minute.")
    .replaceAll("Acme Inc", () => appName)
    .replaceAll("Acme", () => appName)
    .replaceAll("acme.com", "example.com")
}

/** Writes the block and what it needs, before the project installs. */
export async function writeAuthBlock(
  app: AuthApp,
  backend: AuthBackend,
  { baseUrl, packageManager, appName }: AuthAppOptions
) {
  const block = await writeBlock(app.dir, AUTH_BLOCK, {
    baseUrl,
    framework: app.framework,
    transform: (file) => toProjectAuthBlock(file, appName),
  })
  const isNative = app.framework === "expo"
  addDependencies(app.dir, {
    ...block.dependencies,
    ...getMissingDependencies(
      app.dir,
      getAuthFiles(app, backend, "").map((file) =>
        file.content
          .replaceAll("__UI__", getUiModule(app.dir))
          .replace(/__BACKEND_(?:API|TYPES)__/g, "./backend")
      )
    ),
    ...(backend.isShared
      ? { [BACKEND_PACKAGE]: workspaceVersion(packageManager) }
      : {}),
    ...(backend.provider === "convex"
      ? {
          convex: BACKEND_VERSIONS.convex,
          "@convex-dev/auth": BACKEND_VERSIONS.convexAuth,
          ...(isNative && {
            "expo-secure-store": BACKEND_VERSIONS.expoSecureStore,
          }),
        }
      : {
          "@supabase/supabase-js": BACKEND_VERSIONS.supabaseJs,
          ...(app.hasServer && {
            "@supabase/ssr": BACKEND_VERSIONS.supabaseSsr,
          }),
          ...(isNative && {
            "@react-native-async-storage/async-storage":
              BACKEND_VERSIONS.asyncStorage,
          }),
        }),
  })
  if (isNative && backend.provider === "convex") {
    addExpoPlugin(app.dir, "expo-secure-store")
  }
}

function getUiModule(appDir: string) {
  const imports = getBlockImports(appDir)
  return imports.kind === "package" ? imports.packageName : imports.aliases.ui
}

function listFiles(dir: string, prefix = ""): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name)
    const relative = path.posix.join(prefix, name)
    return statSync(file).isDirectory() ? listFiles(file, relative) : [relative]
  })
}

/** The templates one app takes, later folders over earlier ones. */
function getAuthFiles(app: AuthApp, backend: AuthBackend, sourceRoot: string) {
  const root = path.join(getTemplatesRoot(), "auth")
  const platform = app.framework === "expo" ? "native" : "web"
  const { provider } = backend
  const folders = [
    platform,
    `${provider}/app`,
    `${provider}/${platform}`,
    ...(app.hasServer ? [`${provider}/next`] : []),
  ]
  const files = new Map<string, string>()
  for (const folder of folders) {
    for (const name of listFiles(path.join(root, folder))) {
      files.set(name, readFileSync(path.join(root, folder, name), "utf8"))
    }
  }
  if (app.hasServer) {
    // proxy.ts decides who gets in.
    files.delete("components/auth-gate.tsx")
    if (provider === "supabase") files.delete("components/auth-root.tsx")
  }
  return [...files].map(([name, content]) => ({
    path: path.posix.join(sourceRoot, name),
    content,
  }))
}

const APP_LINK = `
/** Someone who started in the mobile app finishes there. */
function openInApp(link: AuthLink): AuthLink {
  return link.error === "wrong-device"
    ? { ...link, appUrl: \`__SCHEME__://auth\${getSearch()}\` }
    : link
}
`

/** Lets the web page an emailed link opens hand it to the mobile app. */
function withAppLinks(content: string, scheme: string | undefined) {
  if (!content.includes("__SIGN_UP_LINK__")) return content
  if (!scheme) {
    return content
      .replace("__SIGN_UP_LINK__", "useSignUpLink(code, openApp)")
      .replace("__RESET_LINK__", "link")
  }
  return content
    .replace("__SIGN_UP_LINK__", "openInApp(useSignUpLink(code, openApp))")
    .replace("__RESET_LINK__", "openInApp(link)")
    .replace(
      'import { AuthFlow } from "../blocks/auth-01/components/auth-flow"\n',
      'import { AuthFlow } from "../blocks/auth-01/components/auth-flow"\nimport type { AuthLink } from "../blocks/auth-01/lib/auth-model"\n'
    )
    .replace(
      "\n/** /auth, and what",
      `${APP_LINK.replace("__SCHEME__", scheme)}\n/** /auth, and what`
    )
}

const PROVIDER_ENV = {
  convex: { BACKEND_URL: "CONVEX_URL" },
  supabase: {
    BACKEND_URL: "SUPABASE_URL",
    BACKEND_KEY: "SUPABASE_PUBLISHABLE_KEY",
  },
} as const

/** How this app reads the backend's address, with our local one as its default. */
function getEnvReaders(
  { framework }: AuthApp,
  backend: AuthBackend,
  projectName: string
) {
  const prefix = getPublicEnvPrefix(framework)
  const object =
    framework === "next" || framework === "expo"
      ? "process.env"
      : "import.meta.env"
  const local = getBackendEnv(backend.provider, projectName)
  return Object.fromEntries(
    Object.entries(PROVIDER_ENV[backend.provider]).map(([key, own]) => [
      key,
      backend.isShared
        ? `${object}.${prefix}${key} ?? "${local[key]}"`
        : `${object}.${prefix}${own}!`,
    ])
  )
}

const getSession = (app: AuthApp) => (app.hasServer ? "cookies" : "device")

/** lib/backend.ts for an app whose backend isn't packages/backend. */
function buildOwnClient(
  app: AuthApp,
  backend: AuthBackend,
  env: Record<string, string>
) {
  if (backend.provider === "convex") {
    return `import { ConvexReactClient } from "convex/react"

let client: ConvexReactClient | undefined

/** One client for the app, made on first use. AuthRoot provides it to hooks. */
export function getConvex() {
  client ??= new ConvexReactClient(${env.BACKEND_URL})
  return client
}
`
  }
  const source = buildBackendClientFile(
    "supabase",
    { framework: app.framework, isPackage: true, session: getSession(app) },
    "app"
  )
  const start = source.indexOf("// The session is in cookies")
  const client = source.slice(
    start === -1 ? source.indexOf("export const supabase") : start,
    source.indexOf("/** Calls the database's health()")
  )
  const imports = source
    .split("\n")
    .filter(
      (line) =>
        line.startsWith("import ") &&
        !line.includes("expo-constants") &&
        !line.includes("import type { Database }")
    )
  return `${imports.join("\n")}

const url = ${env.BACKEND_URL}
const key = ${env.BACKEND_KEY}

${client.replaceAll("<Database>", "").trimEnd()}
`
}

const ROOT_FILES: Partial<Record<Framework, string[]>> = {
  next: ["app/layout.tsx", "src/app/layout.tsx"],
  vite: ["src/main.tsx"],
  start: ["src/routes/__root.tsx"],
  "react-router": ["app/root.tsx"],
  expo: ["src/app/_layout.tsx", "app/_layout.tsx"],
}

function findFile(dir: string, candidates: string[] | undefined) {
  return candidates?.find((name) => existsSync(path.join(dir, name)))
}

function write(file: string, content: string) {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, content)
}

const HANDLERS = {
  signin: "convexProxyHandler",
  refresh: "refreshHandler",
  signout: "signOutHandler",
}

/** Writes the app's side. Returns what a person has to finish. */
export function connectAuthApp(
  app: AuthApp,
  backend: AuthBackend,
  { projectName, scheme }: AuthAppOptions
) {
  const { dir, framework } = app
  const notes: string[] = []
  const root = getSourceRoot(dir, framework)
  const at = (name: string) => path.posix.join(root, name)
  const env = getEnvReaders(app, backend, projectName)
  const convexApi = path.posix.join(
    path.relative(dir, backend.dir).split(path.sep).join("/"),
    "convex/_generated/api"
  )
  const fill = (file: string, content: string) =>
    renderTemplate(
      withAppLinks(content, framework === "expo" ? undefined : scheme),
      {
        UI: getUiModule(dir),
        BACKEND_API: backend.isShared
          ? `${BACKEND_PACKAGE}/api`
          : relativeImport(file, convexApi),
        BACKEND_URL: env.BACKEND_URL ?? "",
        BACKEND_KEY: env.BACKEND_KEY ?? "",
        BACKEND_TYPES: `${BACKEND_PACKAGE}/types`,
        CONVEX_DIR: backend.isShared ? "packages/backend/convex" : "convex",
        DATA_RULES:
          backend.provider === "convex"
            ? "each Convex function"
            : "row level security",
        SCHEME: scheme ?? "myapp",
      }
    )

  const client = path.join(dir, at("lib/backend.ts"))
  if (!existsSync(client)) {
    write(client, buildOwnClient(app, backend, env))
    notes.push(
      `Check that ${path.basename(dir)} has ${Object.values(env)
        .map((reader) => reader.replace(/^.*\.env\.|!$/g, ""))
        .join(" and ")} set.`
    )
  } else {
    const upgraded = upgradeClient(app, backend, projectName, client)
    if (upgraded) notes.push(upgraded)
  }

  const accountMenu = at("lib/account-menu.ts")
  const accountStatus = at("components/account-status.tsx")
  const hasMenu = connectAccountMenu(app, accountMenu)
  for (const file of getAuthFiles(app, backend, root)) {
    // One place says who is signed in: the App Shell, or the home page.
    if (file.path === (hasMenu ? accountStatus : accountMenu)) continue
    const target = path.join(dir, file.path)
    const content = fill(file.path, file.content)
    if (!existsSync(target)) {
      write(target, backend.isShared ? content : withoutDatabaseTypes(content))
    } else if (
      file.path.endsWith("proxy.ts") &&
      readFileSync(target, "utf8") !== content
    ) {
      notes.push(
        `${file.path} already exists. Send anyone signed out to ${AUTH_ROUTE} from it, with the helpers in ${at("lib/auth-server.ts")}.`
      )
    }
  }

  if (app.hasServer && backend.provider === "convex") {
    for (const [name, handler] of Object.entries(HANDLERS)) {
      const file = at(`app/auth/${name}/route.ts`)
      if (existsSync(path.join(dir, file))) continue
      write(
        path.join(dir, file),
        `import { authHandlers } from "${relativeImport(file, at("lib/auth-server.ts"))}"\n\nexport const POST = authHandlers.${handler}\n`
      )
    }
  }

  const screen = at("components/auth-screen.tsx")
  if (framework === "expo") {
    const routes = findFile(dir, ["src/app", "app"]) ?? "src/app"
    const file = `${routes}/auth.tsx`
    if (!existsSync(path.join(dir, file))) {
      write(
        path.join(dir, file),
        `import AuthScreen from "${relativeImport(file, screen)}"\n\nexport default AuthScreen\n`
      )
    }
    notes.push(...stepAside(dir, [AUTH_ROUTE]))
  } else {
    notes.push(
      ...writeBlockRoutes(dir, framework, [{ route: AUTH_ROUTE, file: screen }])
    )
  }

  const authRoot = at("components/auth-root.tsx")
  if (existsSync(path.join(dir, authRoot))) {
    const layout = findFile(dir, ROOT_FILES[framework])
    const source = layout && readFileSync(path.join(dir, layout), "utf8")
    const next =
      source && mountAuthRoot(source, relativeImport(layout, authRoot))
    if (layout && next) writeFileSync(path.join(dir, layout), next)
    else {
      notes.push(
        `Wrap your app in <AuthRoot> from ${authRoot}, in the file that renders it.`
      )
    }
    if (source && /<Convex(?:Auth)?Provider\b/.test(source)) {
      notes.push(`Remove the <ConvexProvider> in ${layout}: AuthRoot is one.`)
    }
  }

  if (!hasMenu && !connectAccountStatus(app, accountStatus)) {
    notes.push(
      `Render <AccountStatus /> from ${accountStatus} where people see who they are and sign out.`
    )
  }
  return notes
}

function connectAccountMenu({ dir, framework }: AuthApp, module: string) {
  const shell = findFile(dir, [
    "components/app-shell-layout.tsx",
    "src/components/app-shell-layout.tsx",
    "app/components/app-shell-layout.tsx",
  ])
  if (!shell) return false
  const file = path.join(dir, shell)
  const next = mountAccountMenu(
    readFileSync(file, "utf8"),
    relativeImport(shell, module),
    framework === "expo"
  )
  if (next) writeFileSync(file, next)
  return Boolean(next)
}

function connectAccountStatus({ dir, framework }: AuthApp, module: string) {
  const home = findFile(dir, HOME_FILES[framework])
  const source = home && readFileSync(path.join(dir, home), "utf8")
  const next =
    source && insertAccountStatus(source, relativeImport(home, module))
  if (home && next) writeFileSync(path.join(dir, home), next)
  return Boolean(next)
}

/** Our own client, from before the project had sign-in, keeps sessions now. */
function upgradeClient(
  app: AuthApp,
  backend: AuthBackend,
  projectName: string,
  file: string
) {
  if (backend.provider === "convex") {
    return readFileSync(file, "utf8").includes("export function getConvex(")
      ? undefined
      : `Export getConvex() from ${path.relative(app.dir, file)}: components/auth-root.tsx takes the client from it.`
  }
  const source = readFileSync(file, "utf8")
  if (!source.includes("persistSession: false")) {
    return source.includes("export const supabase")
      ? undefined
      : `Export your Supabase client as supabase from ${path.relative(app.dir, file)}.`
  }
  const kind = { framework: app.framework, isPackage: true }
  const normalize = (text: string) => text.replace(/[\s;]/g, "")
  if (
    normalize(source) !==
    normalize(buildBackendClientFile("supabase", kind, projectName))
  ) {
    return `Remove persistSession: false from ${path.relative(app.dir, file)}, so people stay signed in.`
  }
  writeFileSync(
    file,
    buildBackendClientFile(
      "supabase",
      { ...kind, session: getSession(app) },
      projectName
    )
  )
  return undefined
}

function withoutDatabaseTypes(content: string) {
  return content
    .replace(/^import type \{ Database \} from .*\n/m, "")
    .replaceAll("<Database>", "")
}
