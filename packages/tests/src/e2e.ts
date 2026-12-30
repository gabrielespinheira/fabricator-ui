/**
 * End-to-end install tests for the fabricator-ui CLI and the @fabricator
 * registry. See ../README.md.
 */
import { spawn, spawnSync } from "node:child_process"
import fs from "node:fs"
import { createRequire } from "node:module"
import os from "node:os"
import path from "node:path"

import { getMirrorName, mirrorTarball } from "../../../scripts/mirror-package"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const CLI = path.join(ROOT, "packages/cli/dist/index.js")
const REGISTRY_URL = (
  process.env.FABRICATOR_REGISTRY_URL ?? "http://localhost:4000"
).replace(/\/$/, "")
// dropdown-menu, select, sidebar and tabs pull in the Fluid Hover lib (every
// base has Fabricator overrides for them); every installed file is typechecked.
const COMPONENTS = [
  "dialog",
  "select",
  "field",
  "sidebar",
  "calendar",
  "dropdown-menu",
  "tabs",
  // Input Group carries InputSearch, which replaced the Search component.
  "input-group",
  // Fabricator-only items: sounds (lib + component) and the radius themes.
  "sounds",
  "radius-small",
  "radius-medium",
  "radius-large",
  "radius-xlarge",
]

// Fabricator-only components (no upstream item of the same name).
const FABRICATOR_ONLY_COMPONENTS = [
  "app-shell",
  "app-nav",
  "tab-strip",
  "workspace-switcher",
  "user-menu",
]

const args = process.argv.slice(2)
const only = getArg("--only")?.split(",")
const keep = args.includes("--keep")

function getArg(name: string) {
  const index = args.indexOf(name)
  return index === -1 ? undefined : args[index + 1]
}

const LOCAL_NPM_PORT = 4873
const LOCAL_NPM = `http://localhost:${LOCAL_NPM_PORT}`

// Bun caches manifests and tarballs by name, version and registry, so a repack
// of an unchanged version would install an earlier run's files, or fail its
// integrity check. Each run gets its own cache.
const BUN_CACHE = fs.mkdtempSync(path.join(os.tmpdir(), "fabricator-e2e-bun-"))
process.on("exit", () => {
  if (!keep) fs.rmSync(BUN_CACHE, { recursive: true, force: true })
})

const env = {
  ...process.env,
  FABRICATOR_REGISTRY_URL: REGISTRY_URL,
  BUN_INSTALL_CACHE_DIR: BUN_CACHE,
  // Installs the icons and native modules this checkout builds: see local-npm.ts.
  BUN_CONFIG_REGISTRY: LOCAL_NPM,
  npm_config_registry: LOCAL_NPM,
  pnpm_config_registry: LOCAL_NPM,
  // Scaffold and install with Bun unless a scenario selects another manager.
  npm_config_user_agent: "bun/1.4.0",
  CI: "1",
}

function run(
  command: string,
  commandArgs: string[],
  cwd: string,
  extraEnv: NodeJS.ProcessEnv = {}
) {
  console.log(`  $ ${command} ${commandArgs.join(" ")}`)
  const result = spawnSync(command, commandArgs, {
    cwd,
    env: { ...env, ...extraEnv },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  })
  if (result.status !== 0) {
    throw new Error(
      `${command} ${commandArgs.join(" ")} failed (${result.status}):\n${result.stdout}\n${result.stderr}`.slice(
        -4000
      )
    )
  }
  return result.stdout
}

function cli(cliArgs: string[], cwd: string, extraEnv: NodeJS.ProcessEnv = {}) {
  return run(
    process.execPath.endsWith("bun") ? "node" : process.execPath,
    [CLI, ...cliArgs],
    cwd,
    extraEnv
  )
}

function hasCommand(command: string) {
  return spawnSync(command, ["--version"], { stdio: "ignore" }).status === 0
}

const USER_AGENTS = {
  bun: "bun/1.4.0",
  npm: "npm/11.0.0",
  pnpm: "pnpm/11.25.0",
} as const

// Either Bun default overrides the package manager that ran create.
function toolingArgs(manager: keyof typeof USER_AGENTS) {
  return manager === "bun"
    ? []
    : ["--tooling", "biome", "--runner", "turborepo"]
}

function assertPackageManager(root: string, manager: keyof typeof USER_AGENTS) {
  const lockfile = {
    bun: "bun.lock",
    npm: "package-lock.json",
    pnpm: "pnpm-lock.yaml",
  }[manager]
  assert(fs.existsSync(path.join(root, lockfile)), `Missing ${lockfile}`)
}

type WebFramework = "next" | "vite" | "start" | "react-router" | "astro"

const FRAMEWORK_ROOTS: Record<WebFramework, string> = {
  next: "app/layout.tsx",
  vite: "src/main.tsx",
  start: "src/routes/__root.tsx",
  "react-router": "app/root.tsx",
  astro: "src/layouts/main.astro",
}

/** The pages behind the App Shell's sample nav, so its links work. */
const FRAMEWORK_PAGES: Partial<Record<WebFramework, string[]>> = {
  next: ["app/inbox/page.tsx", "app/projects/launch/page.tsx"],
  start: ["src/routes/inbox.tsx", "src/routes/projects/index.tsx"],
  "react-router": ["app/routes/inbox.tsx", "app/routes/projects.launch.tsx"],
}

function assertMounted(appDir: string, framework: WebFramework) {
  const root = fs.readFileSync(
    path.join(appDir, FRAMEWORK_ROOTS[framework]),
    "utf8"
  )
  assert(root.includes("SoundEffects"), `${framework}: sounds aren't mounted`)
  if (framework === "astro") return
  assert(root.includes("<AppShellRoot"), `${framework}: shell isn't mounted`)
  for (const page of FRAMEWORK_PAGES[framework] ?? []) {
    assert(
      fs.existsSync(path.join(appDir, page)),
      `${framework}: ${page} is missing`
    )
  }
}

function monorepoScenario(
  packageManager: keyof typeof USER_AGENTS,
  desktop: "electron" | "tauri"
) {
  return {
    name: `monorepo-${packageManager}-${desktop}`,
    run(dir: string) {
      if (!hasCommand(packageManager)) {
        console.log(`  Skipped: ${packageManager} isn't installed.`)
        return
      }
      const userAgent = { npm_config_user_agent: USER_AGENTS[packageManager] }
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "--mobile",
          "--desktop",
          desktop,
          "--agents",
          "claude,codex",
          ...toolingArgs(packageManager),
          "--yes",
          "-c",
          dir,
        ],
        dir,
        userAgent
      )
      const root = path.join(dir, "app")
      assertPackageManager(root, packageManager)
      const web = path.join(root, "apps/web")
      const mobile = path.join(root, "apps/mobile")
      const desktopDir = path.join(root, "apps/desktop")
      const readme = assertScaffoldDocs(root)
      assert(readme.includes("--cwd apps/web"), "Missing web component command")
      assert(
        readme.includes("--cwd apps/mobile"),
        "Missing native component command"
      )

      // Libs live beside the components that import them.
      assert(
        fs.existsSync(path.join(root, "packages/ui/src/lib/fluid-hover.tsx")),
        "fluid-hover isn't in packages/ui"
      )
      assert(
        readJson(path.join(root, "packages/ui/package.json")).exports[
          "./lib/fluid-hover"
        ],
        "packages/ui doesn't export its .tsx lib"
      )
      assert(
        readJson(path.join(web, "package.json")).dependencies[FABRICATOR_ICONS],
        "apps/web doesn't depend on the icons"
      )
      assertMounted(web, "next")
      const layout = fs.readFileSync(
        path.join(web, "components/app-shell-layout.tsx"),
        "utf8"
      )
      assert(
        layout.includes("window={shellWindow}"),
        "the web layout has no runtime window"
      )

      // One file per app, written from the same options.
      assert(
        fs
          .readFileSync(
            path.join(mobile, "src/components/app-shell-layout.tsx"),
            "utf8"
          )
          .includes("icons-react-native"),
        "the mobile layout isn't the native one"
      )
      assert(
        fs
          .readFileSync(path.join(mobile, "src/app/_layout.tsx"), "utf8")
          .includes("<FabricatorRoot>"),
        "the mobile root isn't mounted"
      )
      assert(
        !fs.existsSync(path.join(mobile, "src/components/app-tabs.tsx")),
        "Expo's demo is still there"
      )
      const { expo } = readJson(path.join(mobile, "app.json"))
      assert(expo.name === "app", `The mobile app is called ${expo.name}`)
      assert(
        expo.ios.bundleIdentifier === "app.app.mobile" &&
          expo.android.package === "app.app.mobile",
        "A first native build would have to ask for the app's ids"
      )
      assert(
        JSON.stringify(expo.plugins).includes(
          "@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf"
        ),
        "The app doesn't embed Inter's weights"
      )
      createRequire(path.join(mobile, "package.json")).resolve(
        "@fabricator-ui/theme/fonts/GeistMonoCode-Medium.ttf"
      )

      // Assistants and the first commit.
      assert(
        fs.existsSync(path.join(root, ".claude/skills/fabricator/SKILL.md")),
        "Claude Code has no skill"
      )
      assert(
        fs.existsSync(path.join(root, ".agents/skills/fabricator/SKILL.md")),
        "Codex has no skill"
      )
      // Claude Code reads AGENTS.md itself when there's no CLAUDE.md.
      assert(
        !fs.existsSync(path.join(root, "CLAUDE.md")),
        "A new project got a CLAUDE.md"
      )
      // One root tsconfig.json in place of the template's config package.
      assert(
        !fs.existsSync(path.join(root, "packages/typescript-config")) &&
          !fs.existsSync(path.join(root, ".npmrc")),
        "The scaffold kept packages/typescript-config or an empty .npmrc"
      )
      // Each assistant gets the official skills for the stack it chose.
      for (const skill of ["vercel-react-best-practices", "expo-router"]) {
        for (const folder of [".claude/skills", ".agents/skills"]) {
          assert(
            fs.existsSync(path.join(root, folder, skill, "SKILL.md")),
            `${folder} has no ${skill} skill`
          )
        }
      }
      assert(
        !fs.existsSync(path.join(root, ".mcp.json")) &&
          !fs.existsSync(path.join(root, ".codex/config.toml")),
        "Setting up assistants configured an MCP server"
      )
      assert(
        run("git", ["status", "--porcelain"], root).trim() === "",
        "The first commit left files out"
      )

      // Everything builds.
      run(packageManager, ["run", "build"], web)
      run(packageManager, ["run", "build:static"], web)
      assert(
        fs.existsSync(path.join(web, "out/index.html")),
        "No static build for the window to load"
      )
      run("npx", ["-y", "expo-doctor"], mobile)
      run(
        "npx",
        ["expo", "export", "--platform", "ios", "--output-dir", "dist-ios"],
        mobile
      )
      assertInstalledTypes(mobile)
      if (desktop === "tauri" && hasCommand("cargo")) {
        run(
          "cargo",
          ["check", "--manifest-path", "src-tauri/Cargo.toml"],
          desktopDir
        )
      }
      if (desktop === "electron") {
        assert(
          fs.existsSync(path.join(desktopDir, "electron/main.mjs")),
          "Electron's main process is missing"
        )
      }
    },
  }
}

function readJson(file: string) {
  return JSON.parse(fs.readFileSync(file, "utf8"))
}

/** Biome and Vite+ leave nothing of the template's ESLint and Prettier. */
/**
 * No script calls a Bun built-in that a script of the same name shadows: on a
 * Bun before 1.5, `bun lint` inside a `lint` script runs that script forever.
 */
function assertNoShadowedBunBuiltIns(root: string) {
  const files = spawnSync("git", ["ls-files", "*package.json"], {
    cwd: root,
    encoding: "utf8",
  })
    .stdout.split("\n")
    .filter(Boolean)
  const problems = files.flatMap((file) => {
    const scripts: Record<string, string> =
      readJson(path.join(root, file)).scripts ?? {}
    return Object.entries(scripts).flatMap(([name, command]) =>
      ["lint", "fmt", "check", "compile"]
        .filter(
          (builtIn) =>
            builtIn in scripts &&
            new RegExp(`\\bbun ${builtIn}\\b`).test(command)
        )
        .map((builtIn) => `${file}: ${name} calls bun ${builtIn}`)
    )
  })
  assert(problems.length === 0, `Scripts shadow Bun built-ins: ${problems}`)
}

function assertNoEslintOrPrettier(root: string) {
  const leftovers = [
    ".prettierrc",
    ".eslintrc.js",
    "packages/eslint-config",
    "apps/web/eslint.config.js",
    "packages/ui/eslint.config.js",
  ].filter((file) => fs.existsSync(path.join(root, file)))
  assert(leftovers.length === 0, `ESLint or Prettier left: ${leftovers}`)
  const { devDependencies = {} } = readJson(path.join(root, "package.json"))
  assert(
    !Object.keys(devDependencies).some((name) => /eslint|prettier/.test(name)),
    "The root still installs ESLint or Prettier"
  )
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function assertScaffoldDocs(root: string) {
  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8")
  assert(
    readme.startsWith(`# ${path.basename(root)}\n`),
    "README has the wrong title"
  )
  assert(
    readme.includes("[DESIGN.md](DESIGN.md)"),
    "README has no design guide link"
  )
  assert(fs.existsSync(path.join(root, "DESIGN.md")), "Design guide is missing")
  const agents = fs.readFileSync(path.join(root, "AGENTS.md"), "utf8")
  assert(
    agents.includes("[DESIGN.md](DESIGN.md)"),
    "AGENTS.md has no design guide link"
  )
  return readme
}

const FABRICATOR_ICONS = "@fabricator-ui/icons"
const LUCIDE = "lucide-react"

function assertMonorepoIcons(root: string) {
  for (const workspace of ["apps/web", "packages/ui"]) {
    const { dependencies } = readJson(
      path.join(root, workspace, "package.json")
    )
    assert(!dependencies[LUCIDE], `${workspace}/package.json has ${LUCIDE}`)
  }
  assert(
    readJson(path.join(root, "packages/ui/package.json")).dependencies[
      FABRICATOR_ICONS
    ],
    `packages/ui/package.json lacks ${FABRICATOR_ICONS}`
  )
}

function assertRegistry(appDir: string) {
  const config = readJson(path.join(appDir, "components.json"))
  const entry = config.registries?.["@fabricator"]
  const url: string | undefined = typeof entry === "string" ? entry : entry?.url
  const expected = `${REGISTRY_URL}/r/fabricator/{style}/{name}.json`
  assert(
    url === expected,
    `components.json @fabricator is ${url}, expected ${expected}`
  )
  assert(
    /^base-[a-z]+$/.test(config.style),
    `components.json style ${config.style} is not a valid shadcn style id`
  )
  return config
}

// A project's components, its dependencies and its registry entry all agree on
// one icon pack. `iconLibrary` stays "lucide" either way: shadcn knows no other.
function assertIconPack(appDir: string, pack: "fabricator" | "lucide") {
  const config = readJson(path.join(appDir, "components.json"))
  const isFabricator = pack === "fabricator"
  assert(
    config.iconLibrary === "lucide",
    `components.json iconLibrary is ${config.iconLibrary}`
  )
  const params = config.registries?.["@fabricator"]?.params
  assert(
    isFabricator ? params?.icons === "fabricator" : params === undefined,
    `@fabricator params are ${JSON.stringify(params)}, expected ${pack} icons`
  )

  const { dependencies } = readJson(path.join(appDir, "package.json"))
  const [wanted, unwanted] = isFabricator
    ? [FABRICATOR_ICONS, LUCIDE]
    : [LUCIDE, FABRICATOR_ICONS]
  assert(dependencies[wanted], `package.json lacks ${wanted}`)
  // A Lucide project can still need the package itself: the sidebar's animated
  // toggle and File Tree's file icons import it in either pack. The pack is
  // which module components' icons come from, checked below.
  if (isFabricator) {
    assert(!dependencies[unwanted], `package.json has ${unwanted}`)
  }

  const uiDir = path.join(appDir, "src/components/ui")
  const sources = fs
    .readdirSync(uiDir)
    .map((file) => fs.readFileSync(path.join(uiDir, file), "utf8"))
  assert(
    sources.some((source) => source.includes(`from "${wanted}"`)),
    `no installed component imports ${wanted}`
  )
  const stray = sources.filter(
    (source) =>
      source.includes(`from "${unwanted}"`) ||
      source.includes("IconPlaceholder")
  )
  assert(
    stray.length === 0,
    `${stray.length} components import ${unwanted} or keep IconPlaceholder`
  )
}

// Projects created from /init get the Fabricator schema URL.
function assertInitSchema(appDir: string) {
  const config = readJson(path.join(appDir, "components.json"))
  assert(
    config.$schema === "https://fabricator.sharphaw.com/schema.json",
    `components.json $schema is ${config.$schema}`
  )
}

function dialogMarkup() {
  return `<Dialog>
          <DialogTrigger render={<Button />}>Open</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Fabricator</DialogTitle>
              <DialogDescription>Installed from @fabricator.</DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>`
}

function writeViteApp(appDir: string) {
  fs.writeFileSync(
    path.join(appDir, "src/App.tsx"),
    `import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function App() {
  return (
    <SidebarProvider>
      <main className="flex min-h-svh flex-col items-center justify-center gap-4">
        ${dialogMarkup()}
        <Field>
          <FieldLabel>Date</FieldLabel>
          <Calendar />
        </Field>
      </main>
    </SidebarProvider>
  )
}
`
  )
}

// A plain shadcn project created from ui.shadcn.com, untouched by Fabricator.
function scaffoldShadcnApp(dir: string) {
  // The compatibility client lives outside the workspace and the app.
  const client = path.join(dir, "client")
  fs.mkdirSync(client)
  fs.writeFileSync(
    path.join(client, "package.json"),
    JSON.stringify({ private: true, dependencies: { shadcn: "4.24.1" } })
  )
  run("bun", ["install"], client)
  const bin = path.join(client, "node_modules/shadcn/dist/index.js")
  run(
    "node",
    [bin, "init", "-t", "vite", "-n", "app", "--defaults", "-y", "-c", dir],
    dir
  )
  return path.join(dir, "app")
}

// The command the App Shell card shows: the shell written out from its options.
// The project's own build then typechecks the file against this base's parts.
function installConfiguredShell(appDir: string) {
  const query = "switcher=command&collapse=offcanvas&peek=hover&tabs=main"
  cli(
    [
      "add",
      "app-shell",
      `${REGISTRY_URL}/init/app-shell?${query}`,
      "-y",
      "-o",
      "-c",
      appDir,
    ],
    appDir
  )
  const layout = fs.readFileSync(
    path.join(appDir, "src/components/app-shell-layout.tsx"),
    "utf8"
  )
  for (const expected of [
    'variant="command"',
    'peek="hover"',
    "<AppNavBottomBar",
    "<TabStripNew />",
    "@/components/ui/app-shell",
  ]) {
    assert(layout.includes(expected), `app-shell-layout lacks ${expected}`)
  }
  assert(
    !layout.includes("@/registry/"),
    "app-shell-layout still imports from the registry"
  )
}

// Imports every installed component, so a bad import fails the bundle.
function writeExpoScreen(appDir: string) {
  const uiDir = path.join(appDir, "src/components/ui")
  const names = fs
    .readdirSync(uiDir)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => file.replace(/\.tsx$/, ""))
  fs.rmSync(path.join(appDir, "src/app/explore.tsx"), { force: true })
  fs.writeFileSync(
    path.join(appDir, "src/app/index.tsx"),
    `${names.map((name, index) => `import * as C${index} from "@/components/ui/${name}"`).join("\n")}
import { Text, View } from "react-native"

import { Button } from "@/components/ui/button"

const ALL = [${names.map((_name, index) => `C${index}`).join(", ")}]

export default function Index() {
  return (
    <View className="bg-background flex-1 items-center justify-center gap-4">
      <Text className="text-foreground">{ALL.length} modules</Text>
      <Button variant="outline" size="sm">Save</Button>
    </View>
  )
}
`
  )
  fs.writeFileSync(
    path.join(appDir, "src/app/_layout.tsx"),
    `import "../global.css"

import { Stack } from "expo-router"

import { FabricatorRoot } from "@/components/ui/fabricator-root"

export default function RootLayout() {
  return (
    <FabricatorRoot>
      <Stack />
    </FabricatorRoot>
  )
}
`
  )
  return names
}

// Only the library's files: Expo's template has type errors of its own.
function assertInstalledTypes(appDir: string) {
  const result = spawnSync("npx", ["tsc", "--noEmit"], {
    cwd: appDir,
    env,
    encoding: "utf8",
  })
  const errors = result.stdout
    .split("\n")
    .filter((line) => /^src\/(components\/ui|lib)\/.*error TS/.test(line))
  assert(
    errors.length === 0,
    `Installed files have type errors:\n${errors.join("\n")}`
  )
}

type Scenario = { name: string; run: (dir: string) => void | Promise<void> }

type ScenarioBackend = "convex" | "supabase" | "hono"

const BACKEND_LABELS: Record<ScenarioBackend, string> = {
  convex: "Convex",
  supabase: "Supabase",
  hono: "Hono",
}

/** The URL and key an app's lib/backend.ts falls back to. */
function readBackendDefaults(clientFile: string) {
  const source = fs.readFileSync(clientFile, "utf8")
  const url = /"(http:\/\/127\.0\.0\.1:\d+)"/.exec(source)?.[1]
  assert(url, `No local URL in ${clientFile}`)
  return { url, key: /"(sb_publishable_[^"]+)"/.exec(source)?.[1] }
}

/** Whether the health check answers true, the way the apps ask. */
async function isBackendHealthy(
  backend: ScenarioBackend,
  { url, key }: { url: string; key?: string }
) {
  const request =
    backend === "hono"
      ? fetch(`${url}/health`)
      : backend === "convex"
        ? fetch(`${url}/api/query`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              path: "health:check",
              args: {},
              format: "json",
            }),
          })
        : fetch(`${url}/rest/v1/rpc/health`, {
            method: "POST",
            headers: { apikey: key ?? "", "Content-Type": "application/json" },
            body: "{}",
          })
  const response = await request.catch(() => null)
  if (!response?.ok) return false
  const body: unknown = await response.json().catch(() => null)
  return (
    body === true ||
    (typeof body === "object" &&
      body !== null &&
      "value" in body &&
      body.value === true)
  )
}

/**
 * Starts `dev:backend` and waits for the health check. Convex and Supabase
 * need Docker; without it, this says so and returns.
 */
async function assertBackendRuns(
  root: string,
  backend: ScenarioBackend,
  packageManager: keyof typeof USER_AGENTS = "bun"
) {
  if (
    backend !== "hono" &&
    spawnSync("docker", ["info"], { stdio: "ignore" }).status !== 0
  ) {
    console.log(
      `  Skipped running ${BACKEND_LABELS[backend]}: Docker isn't running.`
    )
    return
  }
  const defaults = readBackendDefaults(
    fs.existsSync(path.join(root, "apps/web"))
      ? path.join(
          root,
          "apps/web",
          fs.existsSync(path.join(root, "apps/web/src/lib"))
            ? "src/lib/backend.ts"
            : "lib/backend.ts"
        )
      : path.join(root, "apps/mobile/src/lib/backend.ts")
  )
  console.log(`  $ ${packageManager} run dev:backend`)
  const server = spawn(packageManager, ["run", "dev:backend"], {
    cwd: root,
    env,
    stdio: "ignore",
    detached: true,
  })
  // A first Supabase start pulls its images, which takes minutes.
  const deadline = Date.now() + (backend === "supabase" ? 30 : 5) * 60_000
  try {
    while (!(await isBackendHealthy(backend, defaults))) {
      assert(
        Date.now() < deadline,
        `${BACKEND_LABELS[backend]} never answered true`
      )
      await new Promise((resolve) => setTimeout(resolve, 2000))
    }
  } finally {
    if (server.pid) process.kill(-server.pid, "SIGTERM")
    if (backend !== "hono") run(packageManager, ["run", "backend:stop"], root)
  }
}

/** A backend monorepo's own checks, and each app's typecheck and build. */
function assertBackendProject(
  root: string,
  backend: ScenarioBackend,
  packageManager: keyof typeof USER_AGENTS = "bun"
) {
  const backendDir = path.join(root, "packages/backend")
  assert(
    readJson(path.join(backendDir, "package.json")).name ===
      "@workspace/backend",
    "No @workspace/backend package"
  )
  const scripts = readJson(path.join(root, "package.json")).scripts ?? {}
  assert(scripts["dev:backend"], "The root can't start the backend")
  const hasWeb = fs.existsSync(path.join(root, "apps/web"))
  for (const app of [
    ...(hasWeb ? ["apps/web"] : []),
    ...(fs.existsSync(path.join(root, "apps/mobile"))
      ? ["apps/mobile/src"]
      : []),
  ]) {
    const appDir = path.join(root, app)
    const lib = fs.existsSync(path.join(appDir, "lib"))
      ? path.join(appDir, "lib")
      : path.join(appDir, "src/lib")
    assert(
      fs.existsSync(path.join(lib, "backend.ts")),
      `No backend client in ${app}`
    )
  }
  run(packageManager, ["run", "check"], root)
  run(packageManager, ["run", "typecheck"], backendDir)
  if (hasWeb) run(packageManager, ["run", "build"], path.join(root, "apps/web"))
  if (fs.existsSync(path.join(root, "apps/mobile"))) {
    run("npx", ["tsc", "--noEmit"], path.join(root, "apps/mobile"))
  }
  // The format step mustn't touch what the backend's own CLI writes.
  assert(
    run("git", ["status", "--porcelain"], root).trim() === "",
    "The new project has uncommitted changes"
  )
}

function backendScenario(
  name: string,
  backend: ScenarioBackend,
  createArgs: string[],
  packageManager: keyof typeof USER_AGENTS = "bun"
): Scenario {
  return {
    name,
    async run(dir: string) {
      if (!hasCommand(packageManager)) {
        console.log(`  Skipped: ${packageManager} isn't installed.`)
        return
      }
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "--backend",
          backend,
          ...toolingArgs(packageManager),
          ...createArgs,
          "--yes",
          "-c",
          dir,
        ],
        dir,
        { npm_config_user_agent: USER_AGENTS[packageManager] }
      )
      const root = path.join(dir, "app")
      assertPackageManager(root, packageManager)
      assertBackendProject(root, backend, packageManager)
      await assertBackendRuns(root, backend, packageManager)
    },
  }
}

const scenarios: Scenario[] = [
  backendScenario("backend-convex", "convex", [
    "--mobile",
    "--desktop",
    "electron",
  ]),
  backendScenario("backend-supabase", "supabase", ["--mobile"]),
  backendScenario("backend-hono", "hono", [
    "--mobile",
    "--desktop",
    "electron",
  ]),
  // Node, not Bun, runs Hono for every other package manager.
  backendScenario("backend-hono-node", "hono", ["-t", "vite"], "npm"),
  backendScenario("backend-mobile-only", "hono", ["--mobile", "--no-web"]),
  ...(["mobile", "mixed"] as const).map((target) => ({
    name: `package-${target}`,
    run(dir: string) {
      cli(
        [
          "create",
          "package-app",
          "--mobile",
          "--distribution",
          "package",
          ...(target === "mobile" ? ["--no-web"] : ["--desktop", "electron"]),
          "--yes",
        ],
        dir
      )
      const root = path.join(dir, "package-app")
      const mobile = path.join(root, "apps/mobile")
      const manifest = path.join(mobile, "package.json")
      assert(
        readJson(manifest).dependencies["@fab-js/react-native"],
        "missing native package"
      )
      for (const filename of [
        "components.json",
        "src/components/ui",
        "src/lib/utils.ts",
      ]) {
        assert(
          !fs.existsSync(path.join(mobile, filename)),
          `copied registry file ${filename}`
        )
      }
      assert(
        fs
          .readFileSync(path.join(mobile, "src/app/_layout.tsx"), "utf8")
          .includes("@fab-js/react-native/fabricator-root"),
        "missing packaged root"
      )
      assert(
        fs
          .readFileSync(path.join(mobile, "src/app/index.tsx"), "utf8")
          .includes("@fab-js/react-native/button"),
        "missing package import"
      )
      // Inter's cuts are embedded at build time, from where the install put them.
      const fonts = JSON.stringify(
        readJson(path.join(mobile, "app.json")).expo.plugins
      )
      assert(fonts.includes('"fontFamily":"Inter"'), "Inter isn't registered")
      createRequire(manifest).resolve(
        "@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf"
      )
      createRequire(manifest).resolve(
        "@fab-js/theme/fonts/GeistMonoCode-Bold.ttf"
      )
      const stylesheet = createRequire(manifest).resolve(
        "@fab-js/react-native/styles.css"
      )
      assert(
        fs.readFileSync(stylesheet, "utf8").includes('@source "./"'),
        "missing package style discovery"
      )
      run("bun", ["run", "tsc", "--noEmit"], mobile)
      for (const platform of ["ios", "android"]) {
        run(
          "bun",
          [
            "run",
            "expo",
            "export",
            "--platform",
            platform,
            "--output-dir",
            `dist-${platform}`,
          ],
          mobile
        )
      }
      assert(
        cli(["add", "button", "--cwd", mobile], root).includes(
          "@fab-js/react-native/button"
        ),
        "incorrect mobile import hint"
      )
      if (target === "mixed") {
        const web = path.join(root, "apps/web")
        assert(
          readJson(path.join(web, "package.json")).dependencies[
            "@fab-js/react"
          ],
          "missing web package"
        )
        run("bun", ["run", "build:static"], web)
        assert(
          fs.existsSync(path.join(web, "out/index.html")),
          "desktop renderer did not export"
        )
      }
    },
  })),
  ...(["next", "vite"] as const).map((framework) => ({
    name: `package-${framework}`,
    run(dir: string) {
      cli(
        [
          // The package is the default install: no --distribution.
          "create",
          "package-app",
          "-t",
          framework,
          "--yes",
        ],
        dir
      )
      const root = path.join(dir, "package-app")
      const web = path.join(root, "apps/web")
      const manifest = path.join(web, "package.json")
      const pkg = readJson(manifest)
      const packageCss = createRequire(manifest).resolve(
        "@fab-js/react/styles.css"
      )
      assert(
        fs
          .readFileSync(packageCss, "utf8")
          .startsWith("@layer theme, base, components, utilities;"),
        "package CSS lost its layer order"
      )
      assert(
        Object.keys(pkg.dependencies)
          .filter((name) => name.startsWith("@fab-js/"))
          .sort()
          .join() === "@fab-js/icons,@fab-js/react,@fab-js/theme",
        "expected the package, its theme and the icons the App Shell imports"
      )
      assert(
        fs
          .readFileSync(
            path.join(
              web,
              framework === "next"
                ? "fabricator.theme.ts"
                : "src/fabricator.theme.ts"
            ),
            "utf8"
          )
          .includes("defineTheme("),
        "missing fabricator.theme.ts"
      )
      const components = path.join(
        web,
        framework === "next" ? "components" : "src/components"
      )
      for (const file of ["app-shell-layout.tsx", "app-shell-root.tsx"]) {
        const source = fs.readFileSync(path.join(components, file), "utf8")
        assert(
          !source.includes("@/registry/"),
          `${file} imports registry source`
        )
      }
      const entry = fs.readFileSync(
        path.join(
          web,
          framework === "next" ? "app/layout.tsx" : "src/main.tsx"
        ),
        "utf8"
      )
      assert(
        entry.includes("<AppShellRoot>") &&
          entry.includes('from "@fab-js/react/sound-effects"'),
        "the App Shell or sounds weren't mounted"
      )
      assert(
        entry.includes("<FabricatorRoot theme={theme}>") &&
          (framework !== "next" ||
            entry.includes("{...getThemeAttributes(theme)}")),
        "FabricatorRoot or the theme attributes weren't mounted"
      )
      assert(
        !fs.existsSync(path.join(web, "components.json")),
        "copied source setup into a package app"
      )
      assert(
        !fs.existsSync(path.join(root, "packages/ui")),
        "copied registry components into a package app"
      )
      const stylesheet = path.join(
        web,
        framework === "next" ? "app/globals.css" : "src/index.css"
      )
      const starter = path.join(
        web,
        framework === "next" ? "app/page.tsx" : "src/app.tsx"
      )
      fs.writeFileSync(
        starter,
        `import { Button } from "@fab-js/react/button"\nimport { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@fab-js/react/dialog"\nimport { Input } from "@fab-js/react/input"\nexport default function Page() { return <Dialog><DialogTrigger render={<Button />}>Edit</DialogTrigger><DialogContent><DialogTitle>Edit profile</DialogTitle><Input aria-label="Name" /></DialogContent></Dialog> }\n`
      )
      fs.writeFileSync(
        stylesheet,
        '@import "tailwindcss";\nbody { color: inherit; }\n'
      )
      delete pkg.dependencies["@fab-js/react"]
      fs.writeFileSync(manifest, `${JSON.stringify(pkg, null, 2)}\n`)
      // An app without components.json gets the package by default.
      cli(["init", "--look", "radius=xlarge", "--yes", "--cwd", web], root)
      const before = fs.readFileSync(stylesheet, "utf8")
      assert(
        before.includes(
          '@import "tailwindcss";\n@import "@fab-js/react/tailwind.css";'
        ) && before.includes("body { color: inherit; }"),
        "stylesheet entry was not preserved"
      )
      cli(
        [
          "init",
          "--distribution",
          "package",
          "--radius",
          "xlarge",
          "--yes",
          "--cwd",
          web,
        ],
        root
      )
      assert(
        before === fs.readFileSync(stylesheet, "utf8"),
        "rerun changed the stylesheet"
      )
      cli(["doctor", "--cwd", web], root)
      assert(
        cli(["add", "button", "--cwd", web], root).includes(
          "@fab-js/react/button"
        ),
        "add did not report the package import"
      )
      // `add` reads the installed package, so a component the registry gained
      // since the CLI shipped needs no CLI release.
      assert(
        cli(["add", "app-shell", "data-table", "--cwd", web], root).includes(
          "@fab-js/react/data-table"
        ),
        "add did not list the installed package's exports"
      )
      // Eject copies the source in and names the imports to change; the app
      // still builds with both in place.
      assert(
        cli(["eject", "button", "--cwd", web], root).includes(
          "@fab-js/react/button →"
        ),
        "eject didn't list the imports to change"
      )
      assert(
        fs.existsSync(path.join(components, "ui/button.tsx")),
        "eject didn't copy the button"
      )
      run("bun", ["run", "build"], web)
    },
  })),
  ...(["next", "vite", "start", "react-router", "astro"] as const).map(
    (framework) => ({
      name: `create-${framework}`,
      run(dir: string) {
        cli(
          [
            "create",
            "app",
            "--distribution",
            "source",
            "-t",
            framework,
            "--no-monorepo",
            "--yes",
            "-c",
            dir,
          ],
          dir
        )
        const appDir = path.join(dir, "app")
        assertScaffoldDocs(appDir)
        assertRegistry(appDir)
        assertMounted(appDir, framework)
        run("bun", ["run", "build"], appDir)
        // The agent prompt says a fresh project passes this.
        cli(["doctor", "-c", appDir], appDir)
      },
    })
  ),
  {
    name: "create-expo",
    run(dir: string) {
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "-t",
          "expo",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const appDir = path.join(dir, "app")
      assertScaffoldDocs(appDir)
      assert(
        fs
          .readFileSync(path.join(appDir, "src/app/_layout.tsx"), "utf8")
          .includes("<AppShellRoot>"),
        "The native shell isn't mounted"
      )
      for (const page of ["inbox", "projects", "team", "settings"]) {
        assert(
          fs.existsSync(path.join(appDir, `src/app/${page}.tsx`)),
          `The ${page} screen is missing`
        )
      }
      cli(["doctor", "-c", appDir], appDir)
      run(
        "npx",
        ["expo", "export", "--platform", "ios", "--output-dir", "dist"],
        appDir
      )
      assertInstalledTypes(appDir)
    },
  },
  {
    name: "monorepo-web-tinted",
    run(dir: string) {
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "--surface",
          "slate",
          "--primary",
          "#2559b0",
          "--radius",
          "xlarge",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const root = path.join(dir, "app")
      const web = path.join(root, "apps/web")
      assertRegistry(web)
      assertMounted(web, "next")
      cli(["add", "dropdown-menu", "tabs", "-y", "-o"], root)
      run("bun", ["run", "build"], web)
      cli(["doctor"], root)
    },
  },
  {
    name: "monorepo-web",
    run(dir: string) {
      // A monorepo is what `create` makes when nothing says otherwise.
      cli(
        ["create", "app", "--distribution", "source", "--yes", "-c", dir],
        dir
      )
      const root = path.join(dir, "app")
      assertMonorepoIcons(root)
      assertScaffoldDocs(root)
      const web = path.join(root, "apps/web")
      // From the root, the one app is found.
      cli(["add", "dropdown-menu", "tabs", "-y", "-o"], root)
      assertMounted(web, "next")
      run("bun", ["run", "build"], web)
      // The agent prompt's way in, when the setup didn't name the agent.
      cli(["agents", "add", "claude"], root)
      assert(
        fs.existsSync(path.join(root, ".claude/skills/fabricator/SKILL.md")),
        "`agents add` wrote no skill"
      )
      cli(["doctor"], root)
    },
  },
  {
    // Copy-in source, so the blocks run on this checkout's components and not on
    // the published packages'.
    name: "sign-in-and-pages",
    run(dir: string) {
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "--auth",
          "supabase",
          "--blocks",
          "settings-01",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const root = path.join(dir, "app")
      const web = path.join(root, "apps/web")
      for (const file of [
        "apps/web/app/auth/page.tsx",
        "apps/web/app/settings/page.tsx",
        "apps/web/lib/auth.ts",
        "packages/backend/supabase/templates/confirmation.html",
      ]) {
        assert(fs.existsSync(path.join(root, file)), `No ${file}`)
      }
      run("bun", ["run", "typecheck"], root)
      run("bun", ["run", "build"], web)

      // The same two, asked for by an app that already exists.
      cli(["add", "finance-01", "-y"], web)
      cli(["auth", "add", "supabase", "--yes"], root)
      assert(
        fs.existsSync(path.join(web, "app/dashboard/page.tsx")),
        "`add finance-01` wrote no page"
      )
      run("bun", ["run", "typecheck"], root)
    },
  },
  {
    name: "tooling-biome",
    run(dir: string) {
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "--mobile",
          "--tooling",
          "biome",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const root = path.join(dir, "app")
      assertNoEslintOrPrettier(root)
      assert(fs.existsSync(path.join(root, "biome.json")), "No biome.json")
      run("bun", ["run", "check"], root)
      run("bun", ["run", "build"], path.join(root, "apps/web"))
    },
  },
  {
    // The default: Bun lints, formats and runs the tasks. Expo's hoisted
    // [install] section and the tooling share one bunfig.toml.
    name: "tooling-bun",
    run(dir: string) {
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "--mobile",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const root = path.join(dir, "app")
      assertNoEslintOrPrettier(root)
      assertNoShadowedBunBuiltIns(root)
      const bunfig = fs.readFileSync(path.join(root, "bunfig.toml"), "utf8")
      assert(bunfig.includes('linker = "hoisted"'), "Expo's [install] is gone")
      assert(
        bunfig.includes("[fmt]") && bunfig.includes("[lint]"),
        "No Bun tooling in bunfig.toml"
      )
      assert(
        !fs.existsSync(path.join(root, "turbo.json")),
        "Turborepo is still there"
      )
      assert(
        fs.existsSync(path.join(root, "bun.lock")),
        "Not installed with Bun"
      )
      run("bun", ["run", "check"], root)
      // bun run --filter '*' builds every package, dependencies first.
      run("bun", ["run", "build"], root)
    },
  },
  {
    name: "tooling-vite-plus",
    run(dir: string) {
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "-t",
          "vite",
          "--tooling",
          "vite-plus",
          "--runner",
          "vite-plus",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const root = path.join(dir, "app")
      assertNoEslintOrPrettier(root)
      assert(
        fs.existsSync(path.join(root, "vite.config.ts")),
        "No root vite.config.ts"
      )
      assert(
        !fs.existsSync(path.join(root, "turbo.json")),
        "Turborepo is still there"
      )
      run("bun", ["run", "check"], root)
      // Vite+ runs the build in every package, in dependency order.
      run("bun", ["run", "build"], root)
    },
  },
  {
    name: "react-router-eslint",
    run(dir: string) {
      // React Router's template ships Prettier alone; ESLint is added.
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "-t",
          "react-router",
          "--tooling",
          "eslint-prettier",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const root = path.join(dir, "app")
      assert(
        fs.existsSync(path.join(root, "apps/web/eslint.config.js")),
        "React Router got no ESLint"
      )
      run("bun", ["run", "lint"], root)
    },
  },
  {
    name: "desktop-only",
    run(dir: string) {
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "--desktop",
          "electron",
          "--no-web",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const root = path.join(dir, "app")
      const web = path.join(root, "apps/web")
      assert(
        fs.existsSync(path.join(root, "apps/desktop/electron/main.mjs")),
        "No Electron app"
      )
      // The window renders it, so it's there without a website.
      assertMounted(web, "next")
      run("bun", ["run", "build"], web)
      run("bun", ["run", "build:static"], web)
    },
  },
  {
    name: "mobile-only",
    run(dir: string) {
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "--mobile",
          "--no-web",
          "--tooling",
          "eslint-prettier",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const root = path.join(dir, "app")
      assertScaffoldDocs(root)
      const mobile = path.join(root, "apps/mobile")
      assert(
        fs
          .readFileSync(path.join(mobile, "src/app/_layout.tsx"), "utf8")
          .includes("<AppShellRoot>"),
        "The native shell isn't mounted"
      )
      assert(
        !fs.existsSync(path.join(root, "apps/web")) &&
          !fs.existsSync(path.join(root, "packages")),
        "A lone mobile app got web packages"
      )
      assert(
        readJson(path.join(root, "package.json")).scripts?.["dev:mobile"],
        "The root can't start the mobile app"
      )
      // ESLint and Prettier, though there's no template to bring them.
      assert(
        fs.existsSync(path.join(root, ".prettierrc")) &&
          fs.existsSync(path.join(mobile, "eslint.config.js")),
        "A lone mobile app got no ESLint and Prettier"
      )
      run("bun", ["run", "lint"], root)
      run(
        "npx",
        ["expo", "export", "--platform", "ios", "--output-dir", "dist"],
        mobile
      )
    },
  },
  {
    name: "monorepo-grow",
    run(dir: string) {
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "--monorepo",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const root = path.join(dir, "app")
      const web = path.join(root, "apps/web")
      const mobile = path.join(root, "apps/mobile")

      cli(["apps", "add", "desktop", "electron", "-c", root], root)
      assert(
        fs.existsSync(path.join(root, "apps/desktop/electron/main.mjs")),
        "`apps add desktop` wrote no Electron app"
      )
      assert(
        fs
          .readFileSync(
            path.join(web, "components/app-shell-layout.tsx"),
            "utf8"
          )
          .includes("window={shellWindow}"),
        "`apps add desktop` left the web layout without a window"
      )

      cli(["apps", "add", "mobile", "-c", root], root)
      assert(
        fs
          .readFileSync(path.join(mobile, "src/app/_layout.tsx"), "utf8")
          .includes("<FabricatorRoot>"),
        "`apps add mobile` didn't mount the root"
      )
      const scripts = readJson(path.join(root, "package.json")).scripts
      assert(scripts["dev:mobile"], "The root has no dev:mobile script")
      assert(scripts["dev:desktop"], "The root has no dev:desktop script")

      // With two component apps, the root add has to be told which.
      let wasRefused = false
      try {
        cli(["add", "badge", "-y", "-o"], root)
      } catch {
        wasRefused = true
      }
      assert(wasRefused, "`add` guessed between several apps")
      cli(["add", "badge", "--app", "all", "-y", "-o"], root)
      assert(
        fs.existsSync(path.join(root, "packages/ui/src/components/badge.tsx")),
        "`add --app all` skipped the web app"
      )
      assert(
        fs.existsSync(path.join(mobile, "src/components/ui/badge.tsx")),
        "`add --app all` skipped the mobile app"
      )

      assert(
        cli(["doctor", "-c", root], root).includes("mobile"),
        "`doctor` didn't look at the apps"
      )
      cli(["update", "--dry-run", "-c", web], root)
      cli(["update", "--dry-run"], root)

      run("bun", ["run", "build"], web)
      run("bun", ["run", "build:static"], web)
      run(
        "npx",
        ["expo", "export", "--platform", "ios", "--output-dir", "dist-ios"],
        mobile
      )
      assertInstalledTypes(mobile)
    },
  },
  {
    name: "create-everything",
    run(dir: string) {
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "--desktop",
          "tauri",
          "--shell",
          "glass=false",
          "--all",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const root = path.join(dir, "app")
      const web = path.join(root, "apps/web")
      const ui = path.join(root, "packages/ui/src/components")
      for (const component of ["accordion", "sidebar", "tabs"]) {
        assert(
          fs.existsSync(path.join(ui, `${component}.tsx`)),
          `--all left out ${component}`
        )
      }
      const tauri = path.join(root, "apps/desktop/src-tauri")
      assert(
        !fs
          .readFileSync(path.join(tauri, "Cargo.toml"), "utf8")
          .includes("macos-private-api"),
        "A window without glass asks for the private API"
      )
      run("bun", ["run", "build"], web)
      if (hasCommand("cargo")) {
        run(
          "cargo",
          ["check", "--manifest-path", "src-tauri/Cargo.toml"],
          path.dirname(tauri)
        )
      }
    },
  },
  monorepoScenario("bun", "tauri"),
  monorepoScenario("pnpm", "electron"),
  monorepoScenario("npm", "tauri"),
  {
    name: "init-existing-agents",
    run(dir: string) {
      cli(
        [
          "create",
          "app",
          "--distribution",
          "source",
          "-t",
          "vite",
          "--no-monorepo",
          "--no-shell",
          "--no-sounds",
          "--yes",
          "-c",
          dir,
        ],
        dir
      )
      const appDir = path.join(dir, "app")
      cli(
        [
          "init",
          "--shell",
          "--sounds",
          "--agents",
          "claude,codex",
          "--yes",
          "-c",
          appDir,
        ],
        appDir
      )
      assertMounted(appDir, "vite")
      cli(["doctor", "-c", appDir], appDir)
      assert(
        fs.existsSync(path.join(appDir, ".claude/skills/fabricator/SKILL.md")),
        "Claude Code has no skill"
      )
      // An existing project's stack skills come from its dependencies.
      assert(
        fs.existsSync(
          path.join(
            appDir,
            ".agents/skills/vercel-react-best-practices/SKILL.md"
          )
        ),
        "Codex has no React skill"
      )
      run("bun", ["run", "build"], appDir)
    },
  },
  {
    name: "expo",
    run(dir: string) {
      run(
        "bunx",
        ["--bun", "create-expo-app@latest", "app", "--no-install"],
        dir
      )
      const appDir = path.join(dir, "app")
      run("bun", ["install"], appDir)
      cli(["init", "--distribution", "source", "-y", "-c", appDir], appDir)

      const config = readJson(path.join(appDir, "components.json"))
      const expected = `${REGISTRY_URL}/r/fabricator/native/{name}.json`
      assert(
        config.registries?.["@fabricator"] === expected,
        `components.json @fabricator is ${config.registries?.["@fabricator"]}, expected ${expected}`
      )
      // Base styles rewrite asChild at install, which the primitives don't read.
      assert(
        /^radix-[a-z]+$/.test(config.style),
        `components.json style ${config.style} would rewrite asChild`
      )
      assert(
        fs.existsSync(path.join(appDir, "src/fabricator.css")),
        "The theme was not installed"
      )
      const css = fs.readFileSync(path.join(appDir, "src/global.css"), "utf8")
      assert(css.includes('@import "uniwind"'), "global.css lacks Uniwind")
      assert(
        css.includes('@import "./fabricator.css"'),
        "global.css lacks the theme"
      )

      // The template's own collapsible.tsx is replaced: -o answers the prompt.
      cli(["add", "--all", "-y", "-o", "-c", appDir], appDir)
      cli(["add", "native-theme", "sounds", "-y", "-o", "-c", appDir], appDir)
      const names = writeExpoScreen(appDir)
      assert(names.length >= 60, `Only ${names.length} components installed`)
      const button = fs.readFileSync(
        path.join(appDir, "src/components/ui/button.tsx"),
        "utf8"
      )
      assert(button.includes('from "react-native"'), "button.tsx is not native")
      assert(!button.includes("registry/"), "button.tsx has a registry import")

      run(
        "npx",
        [
          "expo",
          "export",
          "--platform",
          "ios",
          "--platform",
          "android",
          "--output-dir",
          "dist",
        ],
        appDir
      )
      assertInstalledTypes(appDir)
    },
  },
  {
    // A web project left on a removed base stops before any write.
    name: "removed-base",
    run(dir: string) {
      fs.writeFileSync(
        path.join(dir, "package.json"),
        JSON.stringify({ name: "app", private: true })
      )
      const componentsJson = JSON.stringify({
        style: "radix-nova",
        registries: {
          "@fabricator": `${REGISTRY_URL}/r/fabricator/{style}/{name}.json`,
        },
      })
      fs.writeFileSync(path.join(dir, "components.json"), componentsJson)
      const result = spawnSync(
        process.execPath.endsWith("bun") ? "node" : process.execPath,
        [CLI, "add", "button", "-y", "-c", dir],
        { cwd: dir, env, encoding: "utf8" }
      )
      assert(result.status === 1, `add exited ${result.status}, expected 1`)
      const output = `${result.stdout}${result.stderr}`
      assert(output.includes("Radix UI"), "The error does not name the base")
      assert(
        output.includes("/docs/installation/migrate-to-base-ui"),
        "The error does not link the migration guide"
      )
      assert(
        fs.readFileSync(path.join(dir, "components.json"), "utf8") ===
          componentsJson,
        "components.json changed"
      )
      assert(
        !fs.existsSync(path.join(dir, "components/ui/button.tsx")),
        "add wrote a component"
      )
    },
  },
  {
    name: "vite-base",
    run(dir: string) {
      cli(
        ["init", "-t", "vite", "-b", "base", "-n", "app", "-y", "-c", dir],
        dir
      )
      const appDir = path.join(dir, "app")
      assertRegistry(appDir)
      assertInitSchema(appDir)
      const button = fs.readFileSync(
        path.join(appDir, "src/components/ui/button.tsx"),
        "utf8"
      )
      const primitive = "@base-ui/react"
      assert(
        button.includes(primitive),
        `button.tsx does not import ${primitive}`
      )
      cli(
        [
          "add",
          ...COMPONENTS,
          ...FABRICATOR_ONLY_COMPONENTS,
          "rating",
          "-y",
          "-o",
          "-c",
          appDir,
        ],
        appDir
      )
      assert(
        fs.existsSync(path.join(appDir, "src/lib/fluid-hover.tsx")),
        "lib/fluid-hover.tsx was not installed"
      )
      for (const lib of ["app-shell-model.ts", "sortable.tsx"]) {
        assert(
          fs.existsSync(path.join(appDir, "src/lib", lib)),
          `lib/${lib} was not installed`
        )
      }
      assertIconPack(appDir, "fabricator")
      writeViteApp(appDir)
      installConfiguredShell(appDir)
      run("bun", ["run", "build"], appDir)
    },
  },
  {
    name: "vite-lucide",
    run(dir: string) {
      // The setup page's command for a project that keeps Lucide.
      const preset = `${REGISTRY_URL}/init?base=base&template=vite&iconLibrary=lucide`
      cli(
        ["init", "-t", "vite", "-p", preset, "-n", "app", "-y", "-c", dir],
        dir
      )
      const appDir = path.join(dir, "app")
      assertScaffoldDocs(appDir)
      assertRegistry(appDir)
      cli(["add", "dialog", "select", "-y", "-o", "-c", appDir], appDir)
      assertIconPack(appDir, "lucide")
      run("bun", ["run", "build"], appDir)
    },
  },
  {
    name: "next-base",
    run(dir: string) {
      cli(
        ["init", "-t", "next", "-b", "base", "-n", "app", "-y", "-c", dir],
        dir
      )
      const appDir = path.join(dir, "app")
      assertRegistry(appDir)
      assertInitSchema(appDir)
      cli(["add", "dialog", "field", "-y", "-o", "-c", appDir], appDir)
      run("bun", ["run", "build"], appDir)
    },
  },
  {
    name: "next-monorepo-init",
    run(dir: string) {
      cli(
        ["init", "-t", "next", "--monorepo", "-n", "app", "-y", "-c", dir],
        dir
      )
      const root = path.join(dir, "app")
      assertMonorepoIcons(root)
      run("bun", ["run", "build"], path.join(root, "apps/web"))
    },
  },
  {
    name: "existing-shadcn",
    run(dir: string) {
      const appDir = scaffoldShadcnApp(dir)
      const before = readJson(path.join(appDir, "components.json"))
      assert(
        !before.registries?.["@fabricator"],
        "fresh shadcn project already has @fabricator"
      )

      // `init` in an existing project only adds the registry (with --yes).
      cli(["init", "-y", "-c", appDir], appDir)
      const after = assertRegistry(appDir)
      assert(after.style === before.style, "init changed the project's style")

      cli(
        [
          "add",
          ...COMPONENTS,
          ...FABRICATOR_ONLY_COMPONENTS,
          "-y",
          "-o",
          "-c",
          appDir,
        ],
        appDir
      )
      // An existing project keeps its icons until it asks for Fabricator's.
      assertIconPack(appDir, "lucide")
      writeViteApp(appDir)
      run("bun", ["run", "build"], appDir)

      // `apply` switches the theme to Fabricator and keeps the build green.
      cli(["apply", "-y", "-c", appDir], appDir)
      run("bun", ["run", "build"], appDir)
    },
  },
  {
    name: "configured-shell-in-shadcn",
    run(dir: string) {
      // The App Shell card's command alone sets up the registry its file needs.
      const appDir = scaffoldShadcnApp(dir)
      installConfiguredShell(appDir)
      assertRegistry(appDir)
      run("bun", ["run", "build"], appDir)
    },
  },
]

// Packs the workspace packages registry items install and serves them, in its
// own process: every step below blocks this one with spawnSync.
const selected = scenarios.filter(
  (scenario) => !only || only.includes(scenario.name)
)
const packedPackages = [
  "packages/icons",
  "packages/icons-react-native",
  "packages/editor-native",
  "packages/code-editor-native",
  "packages/sweep-native",
  // Copy-in fabricator-root imports the theme package too, so every scenario
  // needs it until it is on npm.
  "packages/theme",
  ...(selected.some(({ name }) => name.startsWith("package-"))
    ? ["packages/react"]
    : []),
  ...(selected.some(
    ({ name }) => name === "package-mobile" || name === "package-mixed"
  )
    ? ["packages/react-native"]
    : []),
].flatMap((packagePath) => {
  const packDir = fs.mkdtempSync(path.join(os.tmpdir(), "fabricator-e2e-npm-"))
  const packageDir = path.join(ROOT, packagePath)
  spawnSync("bun", ["pm", "pack", "--destination", packDir, "--quiet"], {
    cwd: packageDir,
    stdio: "inherit",
  })
  const [tarball] = fs.readdirSync(packDir)
  assert(tarball, `Packing ${packagePath} failed: run \`bun run build\` first`)
  const packed = path.join(packDir, tarball)
  // New apps install the @fab-js mirror of the component packages.
  const manifest = JSON.parse(
    fs.readFileSync(path.join(packageDir, "package.json"), "utf8")
  )
  return getMirrorName(manifest.name)
    ? [packed, mirrorTarball(packed, packDir)]
    : [packed]
})
const localNpm = spawn(
  "bun",
  [
    path.join(import.meta.dirname, "local-npm.ts"),
    String(LOCAL_NPM_PORT),
    ...packedPackages,
  ],
  { stdio: "inherit" }
)
// It must not keep this process alive once the scenarios are done.
localNpm.unref()
process.on("exit", () => localNpm.kill())
for (let attempt = 0; attempt < 50; attempt++) {
  const isUp = await fetch(`${LOCAL_NPM}/${FABRICATOR_ICONS}`).then(
    (response) => response.ok,
    () => false
  )
  if (isUp) break
  await new Promise((resolve) => setTimeout(resolve, 100))
}

const health = await fetch(
  `${REGISTRY_URL}/r/fabricator/native/registry.json`
).catch(() => null)
if (!health?.ok) {
  console.error(
    `✖ Registry not reachable at ${REGISTRY_URL}. Start it with \`bun run dev\`.`
  )
  process.exit(1)
}
if (!fs.existsSync(CLI)) {
  console.error(
    "✖ packages/cli/dist/index.js is missing. Run `bun run --cwd packages/cli build`."
  )
  process.exit(1)
}

const failures: string[] = []

for (const scenario of selected) {
  const dir = fs.mkdtempSync(
    path.join(os.tmpdir(), `fabricator-e2e-${scenario.name}-`)
  )
  const started = Date.now()
  console.log(`\n▶ ${scenario.name} (${dir})`)
  try {
    await scenario.run(dir)
    console.log(
      `✔ ${scenario.name} in ${((Date.now() - started) / 1000).toFixed(0)}s`
    )
    if (!keep) fs.rmSync(dir, { recursive: true, force: true })
  } catch (error) {
    failures.push(scenario.name)
    console.error(
      `✖ ${scenario.name}\n${error instanceof Error ? error.message : error}`
    )
  }
}

if (failures.length) {
  console.error(
    `\n✖ ${failures.length}/${selected.length} scenarios failed: ${failures.join(", ")}`
  )
  process.exit(1)
}
console.log(`\n✅ ${selected.length} scenarios passed against ${REGISTRY_URL}.`)
