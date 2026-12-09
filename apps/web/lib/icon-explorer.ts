// The icon browser's pure parts, shared by the website's Icons page and the
// React Native example's: the sets, the preview controls, categories and the
// changelog's New badge keys.

import type {
  CatalogEntry,
  IconCategory,
  IconSet,
} from "@fabricator-ui/icons/catalog"

export type IconPlatform = "web" | "native"

export const ICON_SETS = [
  "outline",
  "fill",
  "duotone",
  "animated",
  "brands",
  "files",
] as const satisfies readonly IconSet[]

export const ICON_TABS = ["all", ...ICON_SETS] as const
export type IconTab = (typeof ICON_TABS)[number]

export const ICON_TAB_LABELS: Record<IconTab, string> = {
  all: "All",
  outline: "Outline",
  fill: "Fill",
  duotone: "Duotone",
  animated: "Animated",
  brands: "Brands",
  files: "Files",
}

export const PREVIEW_SIZES = [14, 16, 18, 20, 24, 32, 48] as const
export const PREVIEW_STROKE = { min: 0.5, max: 3, step: 0.05 }

export const ICONS_HREF = "/icons"

/** The line an app imports the icon with. React Native has no animated icons, so those import for web. */
export function getIconImport(
  entry: { name: string; set: IconSet },
  platform: IconPlatform
) {
  const component =
    entry.name
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join("") + "Icon"
  const root =
    platform === "native" && entry.set !== "animated"
      ? "@fabricator-ui/icons-react-native"
      : "@fabricator-ui/icons"
  return `import { ${component} } from "${root}${entry.set === "outline" ? "" : `/${entry.set}`}"`
}

/** Every UI variant of a drawing shares one key, as the changelog's `newIcons` lists it. */
export function getIconReleaseKey({
  set,
  name,
}: Pick<CatalogEntry, "set" | "name">) {
  const group = set === "brands" || set === "files" ? set : "ui"
  return `${group}:${name}`
}

export function hasStrokeWidth(set: IconSet) {
  return (
    set === "outline" ||
    set === "fill" ||
    set === "duotone" ||
    set === "animated"
  )
}

export type CategoryOption = { value: string; label: string; count: number }

/** Categories for a set or the whole catalog, with a count for each. */
export function getCategoryOptions(
  entries: CatalogEntry[],
  titles: IconCategory[],
  set?: IconSet
): CategoryOption[] {
  const labels = new Map(
    set === "brands" || set === "files"
      ? []
      : titles.map(({ name, title }) => [name, title])
  )
  const counts = new Map<string, number>()
  for (const entry of entries) {
    if (set && entry.set !== set) continue
    const keys = entry.set === "brands" ? [entry.group] : entry.categories
    for (const key of keys) {
      if (!labels.has(key)) {
        if (entry.set === "brands") labels.set(key, key)
        if (entry.set === "files")
          labels.set(key, key === "folders" ? "Folders" : "Files")
      }
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }
  return [...labels].flatMap(([value, label]) => {
    const count = counts.get(value)
    return count ? [{ value, label, count }] : []
  })
}

export function filterByCategory<Entry extends CatalogEntry>(
  entries: Entry[],
  category: string | null
) {
  if (!category) return entries
  return entries.filter((entry) =>
    entry.set === "brands"
      ? entry.group === category
      : entry.categories.includes(category)
  )
}
