// What the npm packages ship: every component, hook and library item in the
// registry, so a new item is packaged without a list to update. Examples,
// blocks, styles, fonts and site-only items stay out.

import { readdir, readFile } from "node:fs/promises"
import path from "node:path"

const PACKAGED_TYPES = new Set([
  "registry:ui",
  "registry:component",
  "registry:hook",
  "registry:lib",
])

/**
 * Registry items that exist only for the site or the copy-in setup. The agent
 * runtime's server items import Node and the AI SDK's harness, so they install
 * with the CLI into the app that runs agents.
 */
export const SITE_ONLY_ITEMS = new Set([
  "example",
  "agent-runtime",
  "agent-stream",
])

/**
 * Packages a few exports import that an app using them has already installed:
 * the AI SDK, for `agent-client`. Both packages list them as optional peers at
 * the tested major, so an app without AI installs nothing new.
 */
export const OPTIONAL_PEERS: ReadonlySet<string> = new Set([
  "ai",
  "@ai-sdk/react",
])

export async function readPackageCatalog(registry: string) {
  const names: string[] = []
  for (const filename of await readdir(registry)) {
    if (!filename.endsWith(".json")) continue
    const item = JSON.parse(
      await readFile(path.join(registry, filename), "utf8")
    )
    if (
      typeof item?.name === "string" &&
      PACKAGED_TYPES.has(item.type) &&
      !SITE_ONLY_ITEMS.has(item.name)
    )
      names.push(item.name)
  }
  return names.sort()
}

// Composite is one import, `./composite`, named after its item like a
// component. The files behind it stay private: a part can then move or split
// without breaking an app.
const COMPOSITE_FILE = /^lib\/composite(-[a-z-]+)?\.tsx?$/

/**
 * A source file's public subpath, or undefined for a private file. Components
 * keep the copy-in import's last segment (`@/components/ui/button` →
 * `./button`); hooks and libraries keep their folder (`@/lib/utils` →
 * `./lib/utils`).
 */
export function toPackageSubpath(filename: string) {
  const composite = COMPOSITE_FILE.exec(filename)
  if (composite) return composite[1] ? undefined : "./composite"
  const match =
    /^(ui|components|hooks|lib)\/((?:[a-z0-9-]+\/)*[a-z0-9-]+)\.tsx?$/.exec(
      filename
    )
  if (!match) throw new Error(`Unsupported package file ${filename}`)
  const [, folder, name] = match
  return folder === "ui" || folder === "components"
    ? `./${name}`
    : `./${folder}/${name}`
}

/** Subpaths for every public file, failing when two files would share one. */
export function toPackageSubpaths(filenames: Iterable<string>) {
  const subpaths = new Map<string, string>()
  for (const filename of [...filenames].sort()) {
    const subpath = toPackageSubpath(filename)
    if (!subpath) continue
    const previous = subpaths.get(subpath)
    if (previous)
      throw new Error(`${previous} and ${filename} both export ${subpath}`)
    subpaths.set(subpath, filename)
  }
  return subpaths
}

/** The package name of a bare import: `@scope/name/sub` → `@scope/name`. */
export function toPackageName(specifier: string) {
  return specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/")
}
