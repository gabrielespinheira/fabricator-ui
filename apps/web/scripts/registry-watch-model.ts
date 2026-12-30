// Which builds a change to the registry's sources needs, so the website and
// the demos never run compiled components older than their source. Paths are
// relative to apps/web. docs/REGISTRY.md lists what is authored and generated.

export type RegistryWatchTargets = {
  /** The web styles to compile into styles/<style>, such as base-fabricator. */
  styles: readonly string[]
  /** The styles to republish to public/r, where the demos read blocks from. */
  registries: readonly string[]
  /** Whether to rebuild the React Native registry, its demo catalog and the Code Editor's page. */
  native: boolean
}

export type RegistryBuildPlan = {
  indexes: boolean
  examples: boolean
  styles: string[]
  registries: string[]
  native: boolean
}

import { BASES } from "../registry/bases"

const BASE_NAMES = BASES.map((base) => base.name).join("|")

// Committed: the full build formats them, and a targeted build must too, or
// it leaves a diff in every one it writes.
const COMMITTED_OUTPUTS = [
  /^registry\/(?:bases\/)?__index__\.tsx$/,
  /^registry\/(?:bases\/)?__components__\//,
  /^registry\/__blocks__\.json$/,
  /^examples\/__index__\.tsx$/,
  /^examples\/__components__\//,
  /^examples\/native\/__index__\.ts$/,
  /^public\/r\/(?:icons\/)?index\.json$/,
  /^public\/r\/config\.json$/,
]

const OTHER_OUTPUTS = [
  /^registry\/styles\/style-[a-z0-9-]+\.css$/,
  // The temporary trees a style build compiles in, and their JSON.
  new RegExp(`^registry/(?:${BASE_NAMES})-[a-z0-9]+/`),
  /^registry-[a-z0-9-]+\.json$/,
  /^examples\/__styles__\//,
  /^styles\//,
  /^public\//,
  /^generated\//,
  /^app\/fabricator\.css$/,
]

function normalize(file: string) {
  return file.split("\\").join("/")
}

export function isCommittedRegistryOutput(file: string) {
  const path = normalize(file)
  return COMMITTED_OUTPUTS.some((pattern) => pattern.test(path))
}

export function isGeneratedRegistryPath(file: string) {
  const path = normalize(file)
  return (
    isCommittedRegistryOutput(path) ||
    OTHER_OUTPUTS.some((pattern) => pattern.test(path))
  )
}

function isNativeSource(path: string) {
  return (
    path.startsWith("registry/native/") ||
    path.startsWith("registry/styles/native/") ||
    path.startsWith("examples/native/") ||
    // The token modules at the top, and the models native installs.
    /^registry\/fabricator\/[^/]+\.ts$/.test(path) ||
    path.startsWith("registry/fabricator/shared/lib/") ||
    path.startsWith("registry/fabricator/shared/hooks/") ||
    // The web Code Editor is what native's page runs.
    /^registry\/(?:fabricator\/shared\/ui|styles\/fabricator)\/code-editor/.test(
      path
    ) ||
    // Docs pages title the native demo's components.
    /^content\/docs\/components\/[^/]+\.mdx$/.test(path)
  )
}

function isExampleSource(path: string) {
  return new RegExp(`^examples/(?:${BASE_NAMES})/`).test(path)
}

function isWebSource(path: string) {
  if (path.startsWith("registry/native/")) return false
  if (path.startsWith("registry/styles/native/")) return false
  if (isExampleSource(path)) return false
  return (
    path.startsWith("registry/bases/") ||
    path.startsWith("registry/fabricator/") ||
    path.startsWith("registry/styles/") ||
    /^registry\/[^/]+\.ts$/.test(path)
  )
}

function isBlockSource(path: string) {
  return path.includes("/blocks/") || path === "registry/fabricator/blocks.ts"
}

/** What to rebuild for these changed files, within what the watcher builds. */
export function getRegistryBuildPlan(
  files: readonly string[],
  targets: RegistryWatchTargets
): RegistryBuildPlan {
  const sources = files
    .map(normalize)
    .filter((path) => !path.endsWith(".test.ts"))
    .filter((path) => !isGeneratedRegistryPath(path))
  const hasStyles = targets.styles.length > 0
  const webSources = hasStyles ? sources.filter(isWebSource) : []
  const isWeb = webSources.length > 0
  return {
    indexes: isWeb,
    examples: hasStyles && sources.some(isExampleSource),
    styles: isWeb ? [...targets.styles] : [],
    registries: webSources.some(isBlockSource) ? [...targets.registries] : [],
    native: targets.native && sources.some(isNativeSource),
  }
}

/** The first build: everything the watcher keeps fresh. */
export function getFullRegistryBuildPlan(
  targets: RegistryWatchTargets
): RegistryBuildPlan {
  const hasStyles = targets.styles.length > 0
  return {
    indexes: hasStyles,
    examples: hasStyles,
    styles: [...targets.styles],
    registries: [...targets.registries],
    native: targets.native,
  }
}
