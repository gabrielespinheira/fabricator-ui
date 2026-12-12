import { getComponentGroup } from "@/lib/component-groups"
import { nativeGuidePaths } from "@/registry/native/items/shared"

type RegistryEntry = { name: string; title?: string; type: string }
type ExplorerItem = {
  name: string
  title: string
  group: string
  type: "registry:ui" | "registry:component" | "registry:block"
}

export function collectExplorerItems(entries: readonly RegistryEntry[]) {
  const items = new Map<string, ExplorerItem>()
  for (const entry of entries) {
    if (
      entry.type !== "registry:ui" &&
      entry.type !== "registry:component" &&
      entry.type !== "registry:block"
    )
      continue
    if (
      nativeGuidePaths.has(entry.name) ||
      ["form", "sounds", "example"].includes(entry.name)
    )
      continue
    items.set(entry.name, {
      name: entry.name,
      title:
        entry.title ??
        entry.name
          .split("-")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" "),
      group:
        entry.type === "registry:block"
          ? "Blocks"
          : getComponentGroup(entry.name),
      type: entry.type,
    })
  }
  return [...items.values()].sort((left, right) =>
    left.name.localeCompare(right.name)
  )
}
