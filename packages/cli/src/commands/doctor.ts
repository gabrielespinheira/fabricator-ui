import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { EXPO_SDK } from "@fabricator-ui/setup"
import { Command } from "commander"

import {
  getPackageDeclaration,
  getPackageOnlyDirectory,
  getPackageStatus,
  NATIVE_REACT_MINIMUM,
} from "../setup/package-install"
import {
  getBaseFromStyle,
  getRegistryUrl,
  getRemovedBase,
  readComponentsJson,
  STYLE_PATTERN,
  type ComponentsJson,
  type ReadResult,
} from "../utils/config"
import { highlight, logger } from "../utils/logger"
import { NAMESPACE } from "../utils/names"
import {
  isReactNativeProject,
  nativeRegistryTemplate,
  readPackageJson,
  usesNativeRegistry,
} from "../utils/native"
import { hasCommand } from "../utils/process"
import { assertSupportedRenderer } from "../utils/retired-renderers"
import { captureShadcn } from "../utils/shadcn"
import { findUnmetUiSdkRequirements } from "../utils/ui-sdk-requirements"
import {
  fabricatorRegistryTemplate,
  getBaseUrl,
  MIGRATION_GUIDE_URL,
  NATIVE_ENGINE_STYLE,
  REMOVED_BASES,
} from "../utils/urls"
import {
  findWorkspaceRoot,
  isWorkspaceAliasStale,
  listWorkspaceApps,
} from "../utils/workspace"
import { fail, resolveCwd } from "./shared"

export type CheckStatus = "pass" | "warn" | "fail"

export interface Check {
  status: CheckStatus
  label: string
  fix?: string
}

interface ShadcnInfo {
  project?: { tailwindVersion?: string | null; tailwindCss?: string | null }
}

type PackageJson = Partial<
  Record<
    "dependencies" | "devDependencies" | "peerDependencies",
    Record<string, string>
  >
>

export interface DoctorInput {
  componentsJson: ReadResult
  info?: ShadcnInfo
  infoError?: string
  packageJson?: PackageJson
  /** `undefined` when components.json has no `tailwind.css`; `null` when the file does not exist. */
  css?: string | null
  cssPath?: string
  metroConfig?: string | null
  baseUrl: string
}

const STYLE_IDS = "<base>-<style>, e.g. base-nova"

function dependencyVersion(
  pkg: PackageJson | undefined,
  name: string
): string | undefined {
  return (
    pkg?.dependencies?.[name] ??
    pkg?.devDependencies?.[name] ??
    pkg?.peerDependencies?.[name]
  )
}

/** First number in a semver range: `^19.2.0` → 19. `undefined` for `latest`, `workspace:*`, … */
export function majorVersion(range: string): number | undefined {
  const match = /(\d+)/.exec(range)
  return match ? Number(match[1]) : undefined
}

function getNativeChecks(
  input: DoctorInput,
  config: ComponentsJson | undefined
) {
  const checks: Check[] = []
  const reactNative = dependencyVersion(input.packageJson, "react-native")
  const minor = reactNative
    ? Number(/\d+\.(\d+)/.exec(reactNative)?.[1])
    : Number.NaN
  if (reactNative && !Number.isNaN(minor) && minor < 86) {
    checks.push({
      status: "fail",
      label: `React Native ${reactNative} is too old`,
      fix: "Fabricator UI needs React Native 0.86 or newer: Reanimated 4 peers on it.",
    })
  }

  if (!usesNativeRegistry(config)) {
    checks.push({
      status: "fail",
      label: `${NAMESPACE} registry serves web components to a React Native project`,
      fix: `Set "${NAMESPACE}" in "registries" to "${nativeRegistryTemplate(input.baseUrl)}".`,
    })
  } else {
    checks.push({ status: "pass", label: "React Native registry configured" })
  }

  if (dependencyVersion(input.packageJson, "uniwind")) {
    checks.push({ status: "pass", label: "Uniwind installed" })
  } else {
    checks.push({
      status: "fail",
      label: "uniwind is not a dependency",
      fix: `Run ${highlight.info("fabricator-ui init")}: components style themselves through Uniwind.`,
    })
  }

  if (input.metroConfig?.includes("withUniwindConfig")) {
    checks.push({ status: "pass", label: "Metro runs Uniwind" })
  } else {
    checks.push({
      status: "fail",
      label: "metro.config.js doesn't use withUniwindConfig",
      fix: 'Wrap the export in withUniwindConfig from "uniwind/metro": classes do nothing without it.',
    })
  }

  if (input.css && /@import\s+["']uniwind["']/.test(input.css)) {
    checks.push({ status: "pass", label: "Stylesheet imports Uniwind" })
  } else if (input.css) {
    checks.push({
      status: "fail",
      label: "The stylesheet doesn't import Uniwind",
      fix: 'Add @import "uniwind"; after @import "tailwindcss"; in it.',
    })
  }
  return checks
}

// UI SDK's peer range for React's types.
/** What UI SDK needs on top: its layer first, one version of it, React 19. */
function getUiSdkChecks(input: DoctorInput): Check[] {
  const checks: Check[] = []
  if (typeof input.css === "string") {
    const start = input.css.replace(/^(?:\s|\/\*[\s\S]*?\*\/)*/, "")
    checks.push(
      start.startsWith("@layer ui-sdk;")
        ? {
            status: "pass",
            label: `${input.cssPath} starts with @layer ui-sdk;`,
          }
        : {
            status: "fail",
            label: `${input.cssPath} doesn't start with @layer ui-sdk;`,
            fix: `Move ${highlight.info("@layer ui-sdk;")} to the first line, above every @import, so your styles win over UI SDK's.`,
          }
    )
  }
  const react = dependencyVersion(input.packageJson, "@ui-sdk/react")
  const core = dependencyVersion(input.packageJson, "@ui-sdk/core")
  if (react && core) {
    checks.push(
      react === core
        ? { status: "pass", label: `@ui-sdk/react and @ui-sdk/core ${react}` }
        : {
            status: "fail",
            label: `@ui-sdk/react (${react}) and @ui-sdk/core (${core}) differ`,
            fix: "Install both at the same version, or run fabricator-ui update. Two versions load two cores.",
          }
    )
  }
  // React itself has its own check above, for every project.
  const unmet = findUnmetUiSdkRequirements(input.packageJson).filter(
    ({ name }) => name !== "react"
  )
  for (const { name, declared, minimum } of unmet) {
    checks.push({
      status: "fail",
      label: `${name} ${declared} is older than UI SDK needs (${minimum})`,
      fix: `Install ${name}@^${minimum}.`,
    })
  }
  return checks
}

export function collectChecks(input: DoctorInput): Check[] {
  const checks: Check[] = []
  const read = input.componentsJson
  if (isReactNativeProject(input.packageJson)) {
    checks.push(
      ...getNativeChecks(
        input,
        read.exists && "config" in read ? read.config : undefined
      )
    )
  }

  if (!read.exists) {
    checks.push({
      status: "fail",
      label: "components.json not found",
      fix: `Run ${highlight.info("fabricator-ui init")} in your project, or pass ${highlight.info("-c <path>")}.`,
    })
  } else if ("error" in read) {
    checks.push({
      status: "fail",
      label: `components.json is not valid JSON (${read.error})`,
      fix: "Fix the syntax error, or re-run fabricator-ui init --force.",
    })
  } else {
    checks.push({ status: "pass", label: "components.json found and valid" })
  }
  const config: ComponentsJson | undefined =
    read.exists && "config" in read ? read.config : undefined

  if (config) {
    const style = config.style
    const removedBase = getRemovedBase(config)
    if (removedBase) {
      checks.push({
        status: "fail",
        label: `style "${String(style)}" names ${REMOVED_BASES[removedBase]}, which Fabricator UI removed`,
        fix: `Move the project to Base UI: ${MIGRATION_GUIDE_URL}`,
      })
    } else if (
      (typeof style === "string" && STYLE_PATTERN.test(style)) ||
      (usesNativeRegistry(config) && style === NATIVE_ENGINE_STYLE)
    ) {
      checks.push({
        status: "pass",
        label: `style is a valid style id (${String(style)})`,
      })
    } else {
      checks.push({
        status: "fail",
        label: `style ${style === undefined ? "is missing" : `"${String(style)}" is not a valid style id`}`,
        fix: `Set "style" to ${STYLE_IDS}. Never use a Fabricator name there; the look comes from the registry URL.`,
      })
    }

    const registry = getRegistryUrl(config, NAMESPACE)
    if (registry && /\/r\/\{style\}\//.test(registry)) {
      checks.push({
        status: "warn",
        label: `${NAMESPACE} registry uses the retired blend-mode URL`,
        fix: `It redirects to the Fabricator style. Set "${NAMESPACE}" in "registries" to "${fabricatorRegistryTemplate(input.baseUrl)}".`,
      })
    } else if (registry) {
      const source = registry.includes("/r/fabricator/")
        ? "Fabricator UI"
        : "custom URL"
      checks.push({
        status: "pass",
        label: `${NAMESPACE} registry configured (${source})`,
      })
    } else {
      checks.push({
        status: "fail",
        label: `${NAMESPACE} registry not configured`,
        fix: `Run ${highlight.info("fabricator-ui init")} and choose "Add the @fabricator registry only", or add "${NAMESPACE}": "${fabricatorRegistryTemplate(input.baseUrl)}" to "registries".`,
      })
    }

    const tailwindConfig = config.tailwind?.config
    const version = input.info?.project?.tailwindVersion
    if (version === "v4" || (version == null && tailwindConfig === "")) {
      checks.push({ status: "pass", label: "Tailwind CSS v4" })
    } else if (
      version === "v3" ||
      (typeof tailwindConfig === "string" && tailwindConfig !== "")
    ) {
      checks.push({
        status: "fail",
        label: `Tailwind CSS ${version ?? "v3"} detected (tailwind.config is set)`,
        fix: "Fabricator UI needs Tailwind v4. See https://tailwindcss.com/docs/upgrade-guide.",
      })
    } else {
      checks.push({
        status: "warn",
        label: "Could not detect the Tailwind CSS version",
        fix: "Make sure the project uses Tailwind v4.",
      })
    }
  }

  const react = dependencyVersion(input.packageJson, "react")
  if (!input.packageJson) {
    checks.push({
      status: "fail",
      label: "package.json not found",
      fix: "Run doctor from your app's directory (-c <path>).",
    })
  } else if (!react) {
    checks.push({
      status: "fail",
      label: "react is not a dependency",
      fix: "Install React 19: npm install react@19 react-dom@19.",
    })
  } else {
    const major = majorVersion(react)
    if (major === undefined) {
      checks.push({
        status: "warn",
        label: `Could not read the React version (${react})`,
        fix: "Fabricator UI needs React 19.",
      })
    } else if (major >= 19) {
      checks.push({ status: "pass", label: `React ${major}` })
    } else {
      checks.push({
        status: "fail",
        label: `React ${major} detected`,
        fix: "Fabricator UI needs React 19: npm install react@19 react-dom@19.",
      })
    }
  }

  if (config) {
    if (input.css === undefined) {
      checks.push({
        status: "warn",
        label: 'components.json has no "tailwind.css" path',
        fix: "Set tailwind.css to your global stylesheet.",
      })
    } else if (input.css === null) {
      checks.push({
        status: "fail",
        label: `CSS file not found (${input.cssPath})`,
        fix: 'Fix "tailwind.css" in components.json.',
      })
    } else if (isReactNativeProject(input.packageJson)) {
      // Uniwind's import is checked with the native checks.
    } else if (
      /@import\s+(url\()?\s*["']shadcn\/tailwind\.css["']/.test(input.css)
    ) {
      checks.push({
        status: "pass",
        label: `${input.cssPath} imports shadcn/tailwind.css`,
      })
    } else {
      checks.push({
        status: "fail",
        label: `${input.cssPath} does not import shadcn/tailwind.css`,
        fix: `Add ${highlight.info('@import "shadcn/tailwind.css";')} and install the ${highlight.info("shadcn")} package, or run ${highlight.info("fabricator-ui apply")}.`,
      })
    }
  }

  if (config && getBaseFromStyle(config.style) === "ui-sdk") {
    checks.push(...getUiSdkChecks(input))
  }

  if (input.packageJson) {
    if (dependencyVersion(input.packageJson, "cn")) {
      checks.push({ status: "pass", label: "cn is installed" })
    } else {
      checks.push({
        status: "warn",
        label: "cn is not a dependency",
        fix: `It is installed with ${highlight.info("@fabricator/utils")} on your next ${highlight.info("fabricator-ui add")}, or run ${highlight.info("npm install cn")}.`,
      })
    }
  }

  if (input.infoError) {
    checks.push({
      status: "warn",
      label: `could not read project info: ${input.infoError}`,
    })
  }

  return checks
}

function readJson<T>(file: string): T | undefined {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T
  } catch {
    return undefined
  }
}

async function gather(cwd: string): Promise<DoctorInput> {
  const componentsJson = readComponentsJson(cwd)
  const input: DoctorInput = { componentsJson, baseUrl: getBaseUrl() }
  const metroPath = path.join(cwd, "metro.config.js")
  input.metroConfig = existsSync(metroPath)
    ? readFileSync(metroPath, "utf8")
    : null

  if (componentsJson.exists) {
    const result = await captureShadcn(["info", "--json", "--cwd", cwd])
    if (result.code === 0) {
      try {
        input.info = JSON.parse(result.stdout) as ShadcnInfo
      } catch {
        input.infoError = "unreadable output"
      }
    } else {
      input.infoError =
        (result.stderr || result.stdout).trim().split("\n").find(Boolean) ??
        `exit code ${result.code}`
    }
  }

  const pkgPath = path.join(cwd, "package.json")
  if (existsSync(pkgPath))
    input.packageJson = readJson<PackageJson>(pkgPath) ?? {}

  const config =
    componentsJson.exists && "config" in componentsJson
      ? componentsJson.config
      : undefined
  const cssSetting =
    typeof config?.tailwind?.css === "string" && config.tailwind.css
      ? config.tailwind.css
      : undefined
  if (cssSetting) {
    input.cssPath = cssSetting
    const cssFile = path.resolve(cwd, cssSetting)
    input.css = existsSync(cssFile) ? readFileSync(cssFile, "utf8") : null
  }
  return input
}

/**
 * What a monorepo needs beyond each app's own checks. Everything comes in, so it's
 * pure: the toolchains are looked up by the caller.
 */
export function getWorkspaceChecks(input: {
  apps: { name: string; isNative: boolean; sdk?: string }[]
  hasDesktopTauri: boolean
  tauriMobile?: {
    hasRenderer: boolean
    hasAppleProject: boolean
    hasAndroidProject: boolean
  }
  hasCargo: boolean
  unalignedApps: string[]
}): Check[] {
  const checks: Check[] = []
  for (const name of input.unalignedApps) {
    checks.push({
      status: "fail",
      label: `apps/${name} writes libs where packages/ui can't import them`,
      fix: `Run ${highlight.info(`fabricator-ui add button -c apps/${name}`)}: it points "lib" and "hooks" at the shared package.`,
    })
  }
  for (const app of input.apps) {
    if (!app.isNative || !app.sdk) continue
    const major = majorVersion(app.sdk)
    if (major !== undefined && major < EXPO_SDK) {
      checks.push({
        status: "warn",
        label: `apps/${app.name} is on Expo SDK ${major}; the registry is tested on ${EXPO_SDK}`,
        fix: `Upgrade with ${highlight.info(`npx expo install expo@^${EXPO_SDK}.0.0 --fix`)}.`,
      })
    }
  }
  if (input.hasDesktopTauri || input.tauriMobile) {
    checks.push(
      input.hasCargo
        ? { status: "pass", label: "Rust is installed, for Tauri" }
        : {
            status: "warn",
            label: "Rust isn't installed, and Tauri compiles with it",
            fix: "Install it from https://www.rust-lang.org/tools/install.",
          }
    )
  }
  if (input.tauriMobile) {
    const { hasRenderer, hasAppleProject, hasAndroidProject } =
      input.tauriMobile
    checks.push(
      hasRenderer
        ? {
            status: "pass",
            label: "Tauri mobile uses the Vite renderer in apps/web",
          }
        : {
            status: "fail",
            label: "Tauri mobile renderer setup is missing",
            fix: "Run fabricator-ui apps add mobile tauri from the workspace root.",
          },
      hasAppleProject
        ? { status: "pass", label: "Tauri Apple host is initialized" }
        : {
            status: "warn",
            label: "Tauri Apple host needs initialization",
            fix: "Run the workspace script init:mobile:ios after installing Apple prerequisites.",
          },
      hasAndroidProject
        ? { status: "pass", label: "Tauri Android host is initialized" }
        : {
            status: "warn",
            label: "Tauri Android host needs initialization",
            fix: "Run the workspace script init:mobile:android after installing Android prerequisites.",
          }
    )
  }
  return checks
}

const ICONS: Record<CheckStatus, string> = {
  pass: highlight.success("✔"),
  warn: highlight.warn("⚠"),
  fail: highlight.error("✖"),
}

async function doctorWorkspace(root: string) {
  const apps = listWorkspaceApps(root, { includePackages: true })
  const mobile = path.join(root, "apps/mobile/src-tauri")
  const hasMobile = existsSync(path.join(mobile, "tauri.conf.json"))
  logger.log(`${highlight.bold("fabricator-ui doctor")} ${highlight.dim(root)}`)
  logger.break()
  const checks = getWorkspaceChecks({
    apps: apps.map((app) => {
      const sdk = readPackageJson(app.dir)?.dependencies?.expo
      return { name: app.name, isNative: app.isNative, ...(sdk ? { sdk } : {}) }
    }),
    hasDesktopTauri: existsSync(path.join(root, "apps/desktop/src-tauri")),
    ...(hasMobile && {
      tauriMobile: {
        hasRenderer: existsSync(
          path.join(root, "apps/web/vite.tauri-mobile.config.mjs")
        ),
        hasAppleProject: existsSync(path.join(mobile, "gen/apple")),
        hasAndroidProject: existsSync(path.join(mobile, "gen/android")),
      },
    }),
    hasCargo: await hasCommand("cargo"),
    unalignedApps: apps
      .filter((app) => !app.isNative && isWorkspaceAliasStale(app.dir))
      .map((app) => app.name),
  })
  for (const check of checks) {
    logger.log(`${ICONS[check.status]} ${check.label}`)
    if (check.fix) logger.log(`    ${highlight.dim("→")} ${check.fix}`)
  }
  if (checks.some((check) => check.status === "fail")) process.exitCode = 1
  for (const app of apps) {
    logger.break()
    await doctor({ cwd: app.dir })
  }
}

export async function doctor(options: { cwd?: string }): Promise<void> {
  const cwd = resolveCwd(options.cwd)
  await assertSupportedRenderer(cwd)
  const packageOnly = getPackageOnlyDirectory(cwd)
  const packageDirectory =
    packageOnly ?? (getPackageDeclaration(cwd) ? cwd : undefined)
  if (packageDirectory) {
    const status = getPackageStatus(packageDirectory)
    logger.log(`${status.package} ${status.version ?? "could not be resolved"}`)
    logger.log(
      status.reactNative
        ? `React ${status.react ?? "unresolved"} and React Native ${status.reactNative}${status.hasCompatibleReact ? "" : ` needs React ${NATIVE_REACT_MINIMUM.react} and React Native ${NATIVE_REACT_MINIMUM.reactNative} or newer`}.`
        : `React ${status.react ?? "unresolved"} and React DOM ${status.reactDom ?? "unresolved"}${status.hasCompatibleReact ? "" : " require matching React 19 versions"}.`
    )
    logger.log(
      status.hasStyles
        ? "Package stylesheet is imported."
        : `Check that ${status.package}/styles.css is loaded at the app entry.`
    )
    if (!status.version || !status.hasCompatibleReact) process.exitCode = 1
    if (packageOnly) return
  }
  if (
    findWorkspaceRoot(cwd) === cwd &&
    !existsSync(path.join(cwd, "components.json")) &&
    listWorkspaceApps(cwd, { includePackages: true }).length > 0
  ) {
    return doctorWorkspace(cwd)
  }
  const input = await gather(cwd)
  const checks = collectChecks(input)
  const read = input.componentsJson
  const base = getBaseFromStyle(
    read.exists && "config" in read ? read.config.style : undefined
  )

  logger.log(
    `${highlight.bold("fabricator-ui doctor")} ${highlight.dim(cwd)}${base ? highlight.dim(` (base: ${base})`) : ""}`
  )
  logger.break()
  for (const check of checks) {
    logger.log(`${ICONS[check.status]} ${check.label}`)
    if (check.fix && check.status !== "pass")
      logger.log(`    ${highlight.dim("→")} ${check.fix}`)
  }
  logger.break()

  const failures = checks.filter((check) => check.status === "fail").length
  const warnings = checks.filter((check) => check.status === "warn").length
  if (failures) {
    logger.log(
      highlight.error(`${failures} problem${failures === 1 ? "" : "s"} found.`)
    )
    process.exitCode = 1
  } else {
    logger.log(
      highlight.success(
        `All good${warnings ? ` (${warnings} warning${warnings === 1 ? "" : "s"})` : ""}.`
      )
    )
  }
}

export function createDoctorCommand(): Command {
  return new Command("doctor")
    .description("check that your project is ready for Fabricator UI")
    .option(
      "-c, --cwd <cwd>",
      "the working directory (default: current directory)"
    )
    .action(async (options: { cwd?: string }) => {
      try {
        await doctor(options)
      } catch (error) {
        fail(error)
      }
    })
}
