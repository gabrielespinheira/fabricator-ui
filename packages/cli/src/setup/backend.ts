// The backend in packages/backend, and the wiring that lets every app reach it:
// a client in each app's lib/backend.ts and a status row on its home page.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"
import {
  type Backend,
  type Framework,
  getBackendEnv,
  getBackendLabel,
  getBackendPorts,
  getPublicEnvPrefix,
  hasExpoApp,
  hasWebApp,
  type PackageManager,
  projectName,
  type ProjectSetup,
  REACT_NATIVE_PACKAGE,
  REACT_PACKAGE,
  SUPABASE_LOCAL_PUBLISHABLE_KEY,
} from "@fabricator-ui/setup"
import { z } from "zod"

import { copyTemplate, getTemplatesRoot } from "./templates"

export type ChosenBackend = Exclude<Backend, "none">

/** What the backend's package and the apps pin, as this CLI was tested with. */
export const BACKEND_VERSIONS = {
  convex: "1.52.0",
  convexAuth: "2.1.0",
  /** Convex Auth's emails, and the peer it asks for. */
  convexResend: "0.2.8",
  convexHelpers: "^0.1.106",
  /** The convex-backend commit both Docker images are built from. */
  convexImage: "fa68909b90cbb3d19f59ba9155bc9b86dbc54008",
  /** Expo SDK 58's pin; setup's `expo install --fix` moves it with the SDK. */
  expoCrypto: "~58.0.9",
  expoSecureStore: "~58.0.4",
  asyncStorage: "2.2.0",
  supabase: "3.7.0",
  supabaseJs: "2.120.1",
  supabaseSsr: "0.12.7",
  hono: "5.0.3",
  honoNodeServer: "2.1.13",
  tsx: "4.23.16",
  typesBun: "1.4.5",
  typesNode: "22.20.7",
  typescript: "^5",
} as const

export const BACKEND_PACKAGE = "@workspace/backend"

/** Lowercase letters, digits and dashes: a Docker Compose and Supabase project id. */
export function toProjectSlug(name: string) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40)
    .replace(/-$/, "")
  return /^[a-z]/.test(slug) ? slug : `app-${slug || "project"}`
}

/** npm links workspace packages by name; the others take the protocol. */
export function workspaceVersion(packageManager: PackageManager) {
  return packageManager === "npm" ? "*" : "workspace:*"
}

function isBun(packageManager: PackageManager) {
  return packageManager === "bun"
}

export function buildBackendPackage(
  backend: ChosenBackend,
  packageManager: PackageManager
) {
  const base = {
    name: BACKEND_PACKAGE,
    version: "0.0.0",
    private: true,
    type: "module",
  }
  if (backend === "convex") {
    return {
      ...base,
      exports: { "./api": "./convex/_generated/api.js" },
      scripts: {
        dev: "node scripts/dev.mjs",
        stop: "node scripts/stop.mjs",
        typecheck: "tsc --noEmit",
      },
      dependencies: { convex: BACKEND_VERSIONS.convex },
      devDependencies: { typescript: BACKEND_VERSIONS.typescript },
    }
  }
  if (backend === "supabase") {
    return {
      ...base,
      exports: { "./types": "./src/database.types.ts" },
      scripts: {
        dev: "node scripts/dev.mjs",
        stop: "node scripts/stop.mjs",
        "db:types":
          "supabase gen types typescript --local > src/database.types.ts",
        typecheck: "tsc --noEmit",
      },
      devDependencies: {
        supabase: BACKEND_VERSIONS.supabase,
        typescript: BACKEND_VERSIONS.typescript,
      },
    }
  }
  const bun = isBun(packageManager)
  return {
    ...base,
    exports: { "./client": "./src/client.ts" },
    scripts: {
      dev: bun ? "bun --hot src/server.ts" : "tsx watch src/server.ts",
      start: bun ? "bun src/server.ts" : "tsx src/server.ts",
      typecheck: "tsc --noEmit",
    },
    dependencies: {
      hono: BACKEND_VERSIONS.hono,
      ...(bun ? {} : { "@hono/node-server": BACKEND_VERSIONS.honoNodeServer }),
    },
    devDependencies: bun
      ? {
          "@types/bun": BACKEND_VERSIONS.typesBun,
          typescript: BACKEND_VERSIONS.typescript,
        }
      : {
          "@types/node": BACKEND_VERSIONS.typesNode,
          tsx: BACKEND_VERSIONS.tsx,
          typescript: BACKEND_VERSIONS.typescript,
        },
  }
}

function templateTokens(
  backend: ChosenBackend,
  setup: ProjectSetup,
  packageManager: PackageManager
) {
  const name = projectName(setup)
  const ports = getBackendPorts(name)
  const bun = isBun(packageManager)
  return {
    PROJECT_NAME: name,
    PROJECT_SLUG: toProjectSlug(name),
    COMPOSE_PROJECT: `${toProjectSlug(name)}-backend`,
    PM: packageManager,
    API_PORT: String(ports.api),
    RUNTIME_TYPES: bun ? "bun" : "node",
    RUNTIME_LABEL: bun ? "Bun" : "Node",
    CONVEX_IMAGE_TAG: BACKEND_VERSIONS.convexImage,
    CONVEX_PORT: String(ports.convex),
    CONVEX_SITE_PORT: String(ports.convexSite),
    CONVEX_DASHBOARD_PORT: String(ports.convexDashboard),
    SUPABASE_API_PORT: String(ports.supabaseApi),
    SUPABASE_DB_PORT: String(ports.supabaseDb),
    SUPABASE_SHADOW_DB_PORT: String(ports.supabaseShadowDb),
    SUPABASE_STUDIO_PORT: String(ports.supabaseStudio),
    SUPABASE_MAIL_PORT: String(ports.supabaseMail),
    SUPABASE_ANALYTICS_PORT: String(ports.supabaseAnalytics),
    SUPABASE_POOLER_PORT: String(ports.supabasePooler),
    SUPABASE_INSPECTOR_PORT: String(ports.supabaseInspector),
    SUPABASE_PUBLISHABLE_KEY: SUPABASE_LOCAL_PUBLISHABLE_KEY,
    CONVEX_DOCS: getConvexDocsPath(packageManager),
  }
}

/**
 * Convex's docs for the installed version, from the project root. pnpm keeps
 * the package in packages/backend; the others hoist it to the root.
 */
export function getConvexDocsPath(packageManager: PackageManager) {
  const modules =
    packageManager === "pnpm" ? "packages/backend/node_modules" : "node_modules"
  return `${modules}/convex/docs/what-to-use-when.md`
}

function writeJson(file: string, value: unknown) {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
}

const dependencyMap = z.record(z.string(), z.string())

/** Writes packages/backend from its template. Leaves an existing one alone. */
export function writeBackendPackage(
  root: string,
  setup: ProjectSetup,
  packageManager: PackageManager
) {
  const { backend } = setup
  if (backend === "none") return
  const dir = path.join(root, "packages/backend")
  if (existsSync(path.join(dir, "package.json"))) return
  copyTemplate(
    path.join(getTemplatesRoot(), `backend-${backend}`),
    dir,
    templateTokens(backend, setup, packageManager)
  )
  renameSync(path.join(dir, "gitignore"), path.join(dir, ".gitignore"))
  if (backend === "hono") {
    const runtime = isBun(packageManager) ? "bun" : "node"
    const other = runtime === "bun" ? "node" : "bun"
    renameSync(
      path.join(dir, `src/server.${runtime}.ts`),
      path.join(dir, "src/server.ts")
    )
    rmSync(path.join(dir, `src/server.${other}.ts`))
  }
  writeJson(
    path.join(dir, "package.json"),
    buildBackendPackage(backend, packageManager)
  )
}

/** What an app needs to call the backend. */
export function getAppBackendDependencies(
  backend: ChosenBackend,
  packageManager: PackageManager,
  framework?: Framework
): Record<string, string> {
  return {
    [BACKEND_PACKAGE]: workspaceVersion(packageManager),
    ...(backend === "convex" && { convex: BACKEND_VERSIONS.convex }),
    ...(backend === "convex" &&
      framework === "expo" && { "expo-crypto": BACKEND_VERSIONS.expoCrypto }),
    ...(backend === "supabase" && {
      "@supabase/supabase-js": BACKEND_VERSIONS.supabaseJs,
    }),
  }
}

export function withAppBackendDependencies(
  pkg: Record<string, unknown>,
  dependencies: Record<string, string>
) {
  const current = dependencyMap.parse(pkg.dependencies ?? {})
  return {
    ...pkg,
    dependencies: Object.fromEntries(
      Object.entries({ ...current, ...dependencies }).sort(([a], [b]) =>
        a.localeCompare(b)
      )
    ),
  }
}

/** The root scripts that run and stop the backend, wherever `dev` lives. */
export function getBackendRootScripts(
  backend: ChosenBackend,
  packageManager: PackageManager
): { "dev:backend": string; "backend:stop"?: string } {
  const run = (script: string) =>
    `cd packages/backend && ${packageManager} run ${script}`
  return {
    "dev:backend": run("dev"),
    ...(backend === "hono" ? {} : { "backend:stop": run("stop") }),
  }
}

/** Next compiles the backend's TypeScript client like packages/ui. */
export function withNextTranspiledBackend(source: string) {
  if (source.includes(`"${BACKEND_PACKAGE}"`)) return source
  const list = /transpilePackages:\s*\[/.exec(source)
  if (list) {
    const at = list.index + list[0].length
    return `${source.slice(0, at)}"${BACKEND_PACKAGE}", ${source.slice(at)}`
  }
  const empty = /const nextConfig: NextConfig = \{\s*\}/.exec(source)
  if (empty) {
    return source.replace(
      empty[0],
      `const nextConfig: NextConfig = {\n  transpilePackages: ["${BACKEND_PACKAGE}"],\n}`
    )
  }
  return null
}

// The app-side files ----------------------------------------------------------

export type AppKind = { framework: Framework; isPackage: boolean }

/** How the browser or the app reads a public variable, per framework. */
function readEnv(framework: Framework, key: string) {
  const name = `${getPublicEnvPrefix(framework)}${key}`
  return framework === "next" || framework === "expo"
    ? `process.env.${name}`
    : `import.meta.env.${name}`
}

const LOOPBACK = String.raw`/\/\/(127\.0\.0\.1|localhost)(?=[:/]|$)/`

/** Web: a phone that opens the dev server over the network can't use 127.0.0.1. */
const WEB_HOST = `
/**
 * 127.0.0.1 is the device the page runs on. A phone that opens the dev server
 * over the network reaches the backend on the same computer instead.
 */
function onDevHost(url: string) {
  if (typeof window === "undefined") return url
  const { hostname } = window.location
  const isNetworkHost =
    /^\\d+\\.\\d+\\.\\d+\\.\\d+$/.test(hostname) || hostname.endsWith(".local")
  return isNetworkHost
    ? url.replace(${LOOPBACK}, \`//\${hostname}\`)
    : url
}
`

/** Expo: simulators, emulators and phones all reach Metro's computer by its address. */
const NATIVE_HOST = `
/**
 * 127.0.0.1 is the phone or emulator itself. Metro's address is the computer
 * that runs the backend, from a simulator, an emulator or a phone.
 */
function onDevHost(url: string) {
  const host = Constants.expoConfig?.hostUri?.split(":")[0]
  return host
    ? url.replace(${LOOPBACK}, \`//\${host}\`)
    : url
}
`

function urlConstant(
  framework: Framework,
  backend: ChosenBackend,
  name: string
) {
  const fallback = getBackendEnv(backend, name).BACKEND_URL
  return `const url = onDevHost(\n  ${readEnv(framework, "BACKEND_URL")} ?? "${fallback}"\n)`
}

/** Convex names each session with random bytes, from Web Crypto. */
const NATIVE_RANDOM = `
// React Native has no Web Crypto; Convex would fall back to Math.random().
const runtime = globalThis as {
  crypto?: { getRandomValues: typeof getRandomValues }
}
runtime.crypto ??= { getRandomValues }
`

const SUPABASE_CLIENT = `export const supabase = createClient<Database>(url, key, {
  auth: { persistSession: false },
})`

/** The client once people sign in: it keeps the session, where each app can. */
function withSession(
  source: string,
  framework: Framework,
  session: "cookies" | "device"
) {
  if (session === "cookies") {
    return source
      .replace(
        'import { createClient } from "@supabase/supabase-js"',
        'import { createBrowserClient } from "@supabase/ssr"\n\nimport { AUTH_COOKIE } from "./auth-config"'
      )
      .replace(
        SUPABASE_CLIENT,
        `// The session is in cookies, so the server and proxy.ts read it too.
export const supabase = createBrowserClient<Database>(url, key, {
  cookieOptions: AUTH_COOKIE,
})`
      )
  }
  if (framework !== "expo") {
    return source.replace(
      SUPABASE_CLIENT,
      "export const supabase = createClient<Database>(url, key)"
    )
  }
  return source
    .replace(
      'import { createClient } from "@supabase/supabase-js"',
      'import AsyncStorage from "@react-native-async-storage/async-storage"\nimport { createClient } from "@supabase/supabase-js"'
    )
    .replace(
      'import Constants from "expo-constants"\n',
      'import Constants from "expo-constants"\nimport { AppState, Platform } from "react-native"\n'
    )
    .replace(
      SUPABASE_CLIENT,
      `export const supabase = createClient<Database>(url, key, {
  auth: {
    ...(Platform.OS !== "web" && { storage: AsyncStorage }),
    detectSessionInUrl: false,
  },
})

// Timers stop in the background, so the session refreshes while the app is open.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") void supabase.auth.startAutoRefresh()
    else void supabase.auth.stopAutoRefresh()
  })
}`
    )
}

/** lib/backend.ts: the configured client, and the check the home page shows. */
export function buildBackendClientFile(
  backend: ChosenBackend,
  app: AppKind & { session?: "cookies" | "device" },
  name: string
) {
  const source = buildClientFile(backend, app, name)
  return app.session && backend === "supabase"
    ? withSession(source, app.framework, app.session)
    : source
}

function buildClientFile(backend: ChosenBackend, app: AppKind, name: string) {
  const isNative = app.framework === "expo"
  const label = getBackendLabel(backend)
  // Astro types import.meta.env in .astro/, which only its dev server writes.
  const astroTypes =
    app.framework === "astro"
      ? '/// <reference types="astro/client" />\n\n'
      : ""
  const header = `${astroTypes}// How this app reaches packages/backend: ${label}, running on this computer
// while you develop. Set ${getPublicEnvPrefix(app.framework)}BACKEND_URL${backend === "supabase" ? ` and ${getPublicEnvPrefix(app.framework)}BACKEND_KEY` : ""} to point it at a deployment.
`
  const host = isNative ? NATIVE_HOST : WEB_HOST
  const nativeImport = isNative
    ? 'import Constants from "expo-constants"\n'
    : ""
  const nameExport = `export const BACKEND_NAME = "${label}"

/**
 * Running answers true. Failing answers something else, or errors.
 * Unreachable doesn't answer at all.
 */
export type BackendHealth = "running" | "failing" | "unreachable"
`

  if (backend === "convex") {
    return `${header}
import { api } from "${BACKEND_PACKAGE}/api"
import { ConvexReactClient } from "convex/react"
${isNative ? 'import Constants from "expo-constants"\nimport { getRandomValues } from "expo-crypto"\n' : ""}
${nameExport}
${urlConstant(app.framework, backend, name)}
${host}${isNative ? NATIVE_RANDOM : ""}
let client: ConvexReactClient | undefined

/**
 * One client for the app, made on first use so server rendering never opens
 * a connection. For hooks such as useQuery, wrap the app in
 * <ConvexProvider client={getConvex()}> once.
 */
export function getConvex() {
  client ??= new ConvexReactClient(url, { skipConvexDeploymentUrlCheck: true })
  return client
}

/**
 * Calls back with the health query's result, and again whenever it changes.
 * Until the backend answers, the client keeps reconnecting and calls nothing.
 */
export function watchHealth(onChange: (health: BackendHealth) => void) {
  const watch = getConvex().watchQuery(api.health.check, {})
  const report = () => {
    try {
      const isHealthy = watch.localQueryResult()
      if (isHealthy !== undefined) onChange(isHealthy ? "running" : "failing")
    } catch {
      onChange("failing")
    }
  }
  report()
  return watch.onUpdate(report)
}
`
  }

  if (backend === "supabase") {
    const fallbackKey = getBackendEnv(backend, name).BACKEND_KEY
    return `${header}
import type { Database } from "${BACKEND_PACKAGE}/types"
import { createClient } from "@supabase/supabase-js"
${nativeImport}
${nameExport}
${urlConstant(app.framework, backend, name)}
// The local stack's publishable key: public, and the same on every machine.
const key =
  ${readEnv(app.framework, "BACKEND_KEY")} ??
  "${fallbackKey}"
${host}
export const supabase = createClient<Database>(url, key, {
  auth: { persistSession: false },
})

/** Calls the database's health() through the API, every 5 seconds until it's running. */
export function watchHealth(onChange: (health: BackendHealth) => void) {
  return poll(async () => {
    const { data, error, status } = await supabase.rpc("health")
    // No status: the request never reached the API.
    if (!status) return "unreachable"
    return !error && data ? "running" : "failing"
  }, onChange)
}

${POLL}`
  }

  return `${header}
import { createClient } from "${BACKEND_PACKAGE}/client"
${nativeImport}
${nameExport}
${urlConstant(app.framework, backend, name)}
${host}
export const api = createClient(url)

/** Calls GET /health, every 5 seconds until it's running. */
export function watchHealth(onChange: (health: BackendHealth) => void) {
  return poll(async () => {
    const response = await api.health.$get()
    return response.ok && (await response.json()) ? "running" : "failing"
  }, onChange)
}

${POLL}`
}

const POLL = `function poll(
  check: () => Promise<BackendHealth>,
  onChange: (health: BackendHealth) => void
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let isStopped = false
  const run = async () => {
    // A request that throws never reached the backend.
    const health = await check().catch(() => "unreachable" as const)
    if (isStopped) return
    onChange(health)
    if (health !== "running") timer = setTimeout(() => void run(), 5000)
  }
  void run()
  return () => {
    isStopped = true
    clearTimeout(timer)
  }
}
`

function componentImport(app: AppKind, component: string) {
  if (app.framework === "expo") {
    return app.isPackage
      ? `${REACT_NATIVE_PACKAGE}/${component}`
      : `@/components/ui/${component}`
  }
  return app.isPackage
    ? `${REACT_PACKAGE}/${component}`
    : `@workspace/ui/components/${component}`
}

const STATUS_STATE = `function useBackendHealth() {
  const [health, setHealth] = useState<BackendHealth | "checking">("checking")
  useEffect(() => {
    // A backend that hasn't answered in 5 seconds isn't running.
    const timeout = setTimeout(() => {
      setHealth((current) => (current === "checking" ? "unreachable" : current))
    }, 5000)
    const stop = watchHealth(setHealth)
    return () => {
      clearTimeout(timeout)
      stop()
    }
  }, [])
  return health
}
`

/** components/backend-status.tsx: whether the backend answers, on the home page. */
export function buildBackendStatusFile(
  app: AppKind,
  packageManager: PackageManager,
  libImport: string
) {
  const command = `${packageManager} run dev:backend`
  // The templates' home stacks its content without a gap; the package
  // scaffold's spaces it already.
  const rowClass = `${app.isPackage ? "" : "mt-3 "}flex flex-wrap items-center gap-2`
  if (app.framework === "expo") {
    return `import { useEffect, useState } from "react"
import { View } from "react-native"

import { Badge } from "${componentImport(app, "badge")}"
import { Spinner } from "${componentImport(app, "spinner")}"
import { Text } from "${componentImport(app, "text")}"
import { BACKEND_NAME, type BackendHealth, watchHealth } from "${libImport}"

${STATUS_STATE}
/** Whether packages/backend answers, so you know the app reaches it. */
export function BackendStatus() {
  const health = useBackendHealth()
  return (
    <View accessibilityLiveRegion="polite" className="gap-2">
      {health === "checking" ? (
        <View className="flex-row items-center gap-2">
          <Spinner />
          <Text className="text-muted-foreground">
            Checking {BACKEND_NAME}…
          </Text>
        </View>
      ) : health === "running" ? (
        <Badge variant="success">{\`\${BACKEND_NAME} is running\`}</Badge>
      ) : health === "failing" ? (
        <Badge variant="warning">{\`\${BACKEND_NAME} isn't healthy\`}</Badge>
      ) : (
        <View className="gap-1">
          <Badge variant="error">{\`Can't reach \${BACKEND_NAME}\`}</Badge>
          <Text className="text-muted-foreground">
            Run ${command} in the project.
          </Text>
        </View>
      )}
    </View>
  )
}
`
  }
  return `"use client"

import { useEffect, useState } from "react"

import { Badge } from "${componentImport(app, "badge")}"
import { Spinner } from "${componentImport(app, "spinner")}"
import { BACKEND_NAME, type BackendHealth, watchHealth } from "${libImport}"

${STATUS_STATE}
/** Whether packages/backend answers, so you know the app reaches it. */
export function BackendStatus() {
  const health = useBackendHealth()
  return (
    <div role="status" className="${rowClass}">
      {health === "checking" ? (
        <>
          <Spinner />
          <span className="text-muted-foreground">
            Checking {BACKEND_NAME}…
          </span>
        </>
      ) : health === "running" ? (
        <Badge variant="success">{BACKEND_NAME} is running</Badge>
      ) : health === "failing" ? (
        <Badge variant="warning">{BACKEND_NAME} isn&apos;t healthy</Badge>
      ) : (
        <>
          <Badge variant="error">Can&apos;t reach {BACKEND_NAME}</Badge>
          <span className="text-muted-foreground">
            Run <code>${command}</code> in the project.
          </span>
        </>
      )}
    </div>
  )
}
`
}

/** Where each framework keeps the home page, first match wins. */
export const HOME_FILES: Record<Framework, string[]> = {
  next: ["app/page.tsx", "src/app/page.tsx"],
  vite: ["src/App.tsx", "src/app.tsx"],
  start: ["src/routes/index.tsx"],
  "react-router": ["app/routes/home.tsx"],
  astro: ["src/pages/index.astro"],
  laravel: [],
  expo: ["src/app/index.tsx", "app/index.tsx"],
}

/** The folder the `@/` alias points at, which holds components/ and lib/. */
export const SOURCE_ROOTS: Record<Framework, string> = {
  next: "",
  vite: "src",
  start: "src",
  "react-router": "app",
  astro: "src",
  laravel: "resources/js",
  expo: "src",
}

function relativeImport(fromFile: string, toFile: string) {
  const relative = path
    .relative(path.dirname(fromFile), toFile.replace(/\.tsx?$/, ""))
    .split(path.sep)
    .join("/")
  return relative.startsWith(".") ? relative : `./${relative}`
}

function lastIndexOf(lines: string[], matches: (line: string) => boolean) {
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    if (matches(lines[index] ?? "")) return index
  }
  return -1
}

/**
 * Adds the status row after the page's last button or line of text, and its
 * import after the last import. Null when the page doesn't look like that.
 */
export function insertBackendStatus(
  source: string,
  importPath: string,
  isAstro: boolean
) {
  if (source.includes("<BackendStatus")) return source
  const lines = source.split("\n")
  const anchor = lastIndexOf(lines, (line) =>
    /<\/(Button|Text)>\s*$/.test(line)
  )
  const lastImport = lastIndexOf(lines, (line) => /^import\s/.test(line))
  if (anchor === -1 || lastImport === -1) return null
  const indent = /^\s*/.exec(lines[anchor] ?? "")?.[0] ?? ""
  const element = isAstro
    ? "<BackendStatus client:load />"
    : "<BackendStatus />"
  lines.splice(anchor + 1, 0, `${indent}${element}`)
  lines.splice(
    lastImport + 1,
    0,
    `import { BackendStatus } from "${importPath}"`
  )
  return lines.join("\n")
}

/** Next.js checks sessions on its server, which a desktop build doesn't have. */
export function hasAuthServer(
  setup: Pick<ProjectSetup, "desktop">,
  framework: Framework
) {
  return framework === "next" && setup.desktop === "none"
}

/** Writes lib/backend.ts and components/backend-status.tsx, and shows the row. */
export function wireAppToBackend(
  appDir: string,
  app: AppKind,
  setup: ProjectSetup,
  packageManager: PackageManager
): string[] {
  const { backend } = setup
  if (backend === "none") return []
  const sourceRoot = path.join(appDir, SOURCE_ROOTS[app.framework])
  const libFile = path.join(sourceRoot, "lib/backend.ts")
  const statusFile = path.join(sourceRoot, "components/backend-status.tsx")
  const name = projectName(setup)
  if (!existsSync(libFile)) {
    writeFile(
      libFile,
      buildBackendClientFile(
        backend,
        {
          ...app,
          ...(setup.auth !== "none" && {
            session: hasAuthServer(setup, app.framework) ? "cookies" : "device",
          }),
        },
        name
      )
    )
  }
  // Source apps import through the template's `@/` alias, as its own code does.
  const importFrom = (from: string, to: string) =>
    app.isPackage
      ? relativeImport(from, to)
      : `@/${path
          .relative(sourceRoot, to)
          .replace(/\.tsx?$/, "")
          .split(path.sep)
          .join("/")}`
  if (!existsSync(statusFile)) {
    writeFile(
      statusFile,
      buildBackendStatusFile(
        app,
        packageManager,
        importFrom(statusFile, libFile)
      )
    )
  }
  const home = HOME_FILES[app.framework]
    .map((relative) => path.join(appDir, relative))
    .find((file) => existsSync(file))
  const relativeApp = path.relative(path.dirname(path.dirname(appDir)), appDir)
  const next =
    home &&
    insertBackendStatus(
      readFileSync(home, "utf8"),
      importFrom(home, statusFile),
      app.framework === "astro"
    )
  if (!home || !next) {
    return [
      `Show the backend's status in ${relativeApp}: render <BackendStatus /> from ${path.relative(appDir, statusFile)} on a page.`,
    ]
  }
  writeFileSync(home, next)
  return []
}

function writeFile(file: string, content: string) {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, content)
}

/** The apps a setup wires to its backend: the web renderer and the Expo app. */
export function getBackendApps(setup: ProjectSetup) {
  return [
    ...(hasWebApp(setup)
      ? [{ dir: "apps/web", framework: setup.framework }]
      : []),
    ...(hasExpoApp(setup)
      ? [{ dir: "apps/mobile", framework: "expo" as const }]
      : []),
  ]
}
