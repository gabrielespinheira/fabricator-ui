// The App Shell starter for a package install: the same files, importing the
// components from @fabricator-ui/react or @fabricator-ui/react-native instead
// of local copies. The CLI writes them itself; nothing is copied from the registry.

import { REACT_NATIVE_PACKAGE, REACT_PACKAGE } from "@fabricator-ui/setup"

const REGISTRY_IMPORT =
  /(["'])@\/registry\/(?:base-fabricator|native)\/(ui|components|hooks|lib)\/([a-z0-9/-]+)\1/g

/** `@/registry/base-fabricator/ui/sidebar` → `@fabricator-ui/react/sidebar`, the package's subpaths. */
export function toPackageImports(source: string, packageName: string) {
  const content = source.replace(
    REGISTRY_IMPORT,
    (_, quote: string, folder: string, name: string) =>
      `${quote}${packageName}/${folder === "ui" || folder === "components" ? name : `${folder}/${name}`}${quote}`
  )
  const local = /from\s+["'](@\/[^"']+)["']/.exec(content)
  if (local) throw new Error(`The package App Shell can't import ${local[1]}`)
  return content
}

type StarterItem = {
  files: { path: string; type: string; content: string }[]
  dependencies?: string[]
  registryDependencies?: string[]
}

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
