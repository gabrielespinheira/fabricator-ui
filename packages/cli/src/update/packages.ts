import { PACKAGE_SCOPES, type PackageManager } from "@fabricator-ui/setup"

import type { ProjectPackageJson } from "../utils/native"
import { buildAddArgs } from "../utils/package-manager"

const DEPENDENCY_FIELDS = ["dependencies", "devDependencies"] as const
// A plain version, optionally behind ^ or ~. Anything else (workspace:,
// catalog:, file:, tags, compound ranges) is owned by someone else.
const PLAIN_RANGE = /^([~^]?)(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/

type DependencyField = (typeof DEPENDENCY_FIELDS)[number]

export type DeclaredPackage = {
  name: string
  range: string
  field: DependencyField
}

export type PackageCheck = DeclaredPackage & {
  directory: string
  installed: string | undefined
}

export type PackageStatus =
  | (PackageCheck & { latest: string; state: "current" | "unmanaged" })
  | (PackageCheck & {
      latest: string
      state: "outdated"
      spec: string
      isExact: boolean
    })

export function findDeclaredPackages(
  packageJson: ProjectPackageJson
): DeclaredPackage[] {
  return DEPENDENCY_FIELDS.flatMap((field) =>
    Object.entries(packageJson[field] ?? {})
      .filter(([name]) =>
        PACKAGE_SCOPES.some((scope) => name.startsWith(`${scope}/`))
      )
      .map(([name, range]) => ({ name, range, field }))
  )
}

function parseVersion(version: string) {
  const [core = "", prerelease] = version.split("-", 2)
  return { numbers: core.split(".").map(Number), prerelease }
}

export function compareVersions(left: string, right: string): -1 | 0 | 1 {
  const a = parseVersion(left)
  const b = parseVersion(right)
  for (let index = 0; index < 3; index++) {
    const difference = (a.numbers[index] ?? 0) - (b.numbers[index] ?? 0)
    if (difference !== 0) return difference < 0 ? -1 : 1
  }
  if (a.prerelease === b.prerelease) return 0
  if (a.prerelease === undefined) return 1
  if (b.prerelease === undefined) return -1
  return a.prerelease < b.prerelease ? -1 : 1
}

export function isOlderVersion(version: string, latest: string) {
  return compareVersions(version, latest) < 0
}

export function checkPackage(
  check: PackageCheck,
  latest: string
): PackageStatus {
  const match = PLAIN_RANGE.exec(check.range)
  if (!match) return { ...check, latest, state: "unmanaged" }
  const [, prefix = "", declared = ""] = match
  if (!isOlderVersion(check.installed ?? declared, latest))
    return { ...check, latest, state: "current" }
  return {
    ...check,
    latest,
    state: "outdated",
    spec: `${check.name}@${prefix}${latest}`,
    isExact: prefix === "",
  }
}

/** One add per folder, dependency kind and range style, in the order found. */
export function buildPackageInstalls(
  packageManager: PackageManager,
  statuses: PackageStatus[]
) {
  const groups = new Map<
    string,
    { directory: string; isDev: boolean; isExact: boolean; specs: string[] }
  >()
  for (const status of statuses) {
    if (status.state !== "outdated") continue
    const isDev = status.field === "devDependencies"
    const key = JSON.stringify([status.directory, isDev, status.isExact])
    const group = groups.get(key) ?? {
      directory: status.directory,
      isDev,
      isExact: status.isExact,
      specs: [],
    }
    group.specs.push(status.spec)
    groups.set(key, group)
  }
  return [...groups.values()].map(({ directory, specs, ...flags }) => ({
    directory,
    args: buildAddArgs(packageManager, specs, flags),
  }))
}
