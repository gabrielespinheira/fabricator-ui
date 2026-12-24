// Registry source as a package app installs it: imports of other Fabricator
// parts point at the app's react or react-native package (`@fab-js/react`), so
// only the files written into the app are local. Used for the package App
// Shell and for `eject`.

import {
  getPackageNames,
  PACKAGE_SCOPE,
  type PackageScope,
  toPackageScope,
  toScopedName,
} from "./react-package"

const REGISTRY_IMPORT =
  /(["'])@\/registry\/(?:base-fabricator|native)\/(ui|components|hooks|lib)\/([a-z0-9/-]+)\1/g

/**
 * `@/registry/base-fabricator/ui/sidebar` → `@fab-js/react/sidebar`, the
 * package's subpaths, and `@fabricator-ui/icons` → the package's scope. `local` names modules written beside this file, which
 * stay relative (`./chart-kit`). Throws on any other `@/` import.
 */
export function toPackageImports(
  source: string,
  packageName: string,
  local: ReadonlySet<string> = new Set()
) {
  const scope = packageName.slice(0, packageName.indexOf("/")) as PackageScope
  const content = toPackageScope(source, scope).replace(
    REGISTRY_IMPORT,
    (_, quote: string, folder: string, name: string) => {
      const base = name.split("/").pop() ?? name
      if (local.has(base)) return `${quote}./${base}${quote}`
      return `${quote}${packageName}/${folder === "ui" || folder === "components" ? name : `${folder}/${name}`}${quote}`
    }
  )
  const leftover = /from\s+["'](@\/[^"']+)["']/.exec(content)
  if (leftover) throw new Error(`A package app can't import ${leftover[1]}`)
  return content
}

type StarterItem = {
  files: { path: string; type: string; content: string }[]
  dependencies?: string[]
  registryDependencies?: string[]
}

/** A registry item for a package app: package imports, no registry dependencies. */
export function toPackageItem<Item extends StarterItem>(
  item: Item,
  platform: "web" | "native",
  scope: PackageScope = PACKAGE_SCOPE
) {
  const names = getPackageNames(scope)
  const packageName = platform === "native" ? names.reactNative : names.react
  const { registryDependencies: _, ...rest } = item
  return {
    ...rest,
    dependencies: [
      packageName,
      ...(item.dependencies ?? []).map((name) => toScopedName(name, scope)),
    ],
    files: item.files.map((file) => ({
      ...file,
      content: toPackageImports(file.content, packageName),
    })),
  }
}
