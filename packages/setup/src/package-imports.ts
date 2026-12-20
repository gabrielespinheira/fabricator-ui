// Registry source as a package app installs it: imports of other Fabricator
// parts point at @fabricator-ui/react or @fabricator-ui/react-native, so only
// the files written into the app are local. Used for the package App Shell and
// for `eject`.

import { REACT_NATIVE_PACKAGE, REACT_PACKAGE } from "./react-package"

const REGISTRY_IMPORT =
  /(["'])@\/registry\/(?:base-fabricator|native)\/(ui|components|hooks|lib)\/([a-z0-9/-]+)\1/g

/**
 * `@/registry/base-fabricator/ui/sidebar` → `@fabricator-ui/react/sidebar`, the
 * package's subpaths. `local` names modules written beside this file, which
 * stay relative (`./chart-kit`). Throws on any other `@/` import.
 */
export function toPackageImports(
  source: string,
  packageName: string,
  local: ReadonlySet<string> = new Set()
) {
  const content = source.replace(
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
  platform: "web" | "native"
) {
  const packageName =
    platform === "native" ? REACT_NATIVE_PACKAGE : REACT_PACKAGE
  const { registryDependencies: _, ...rest } = item
  return {
    ...rest,
    dependencies: [packageName, ...(item.dependencies ?? [])],
    files: item.files.map((file) => ({
      ...file,
      content: toPackageImports(file.content, packageName),
    })),
  }
}
