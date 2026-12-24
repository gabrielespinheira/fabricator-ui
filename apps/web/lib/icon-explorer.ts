// The icon browser's pure parts, shared by the website's Icons page and the
// React Native example's: the sets, the preview controls, categories and the
// changelog's New badge keys.

import type * as Catalog from "@fabricator-ui/icons/catalog"
import type {
  CatalogEntry,
  EmojiCatalogEntry,
  IconCategory,
} from "@fabricator-ui/icons/catalog"

export type IconPlatform = "web" | "native"

/** Emoji have a catalog and a search of their own; the gallery shows them as one more set. */
export type GalleryEntry = CatalogEntry | EmojiCatalogEntry
export type GallerySet = GalleryEntry["set"]

export const ICON_SETS = [
  "outline",
  "fill",
  "duotone",
  "animated",
  "emoji",
  "brands",
  "files",
] as const satisfies readonly GallerySet[]

export const ICON_TABS = ["all", ...ICON_SETS] as const
export type IconTab = (typeof ICON_TABS)[number]

export const ICON_TAB_LABELS: Record<IconTab, string> = {
  all: "All",
  outline: "Outline",
  fill: "Fill",
  duotone: "Duotone",
  animated: "Animated",
  emoji: "Emoji",
  brands: "Brands",
  files: "Files",
}

export const PREVIEW_SIZES = [14, 16, 18, 20, 24, 32, 48] as const
export const PREVIEW_STROKE = { min: 0.5, max: 3, step: 0.05 }

export const ICONS_HREF = "/icons"

/** Finds icons in one set, or icons and emoji in all of them. */
export function searchGallery(
  {
    searchIcons,
    searchEmojis,
  }: Pick<typeof Catalog, "searchIcons" | "searchEmojis">,
  query: string,
  set?: GallerySet
): GalleryEntry[] {
  if (set === "emoji") return searchEmojis(query)
  if (set) return searchIcons(query, { set })
  const emojis = searchEmojis(query)
  // `searchIcons` ignores punctuation, so to it an emoji is an empty query.
  const isCharacter = query.trim() !== "" && !/[a-z0-9]/i.test(query)
  return isCharacter && emojis.length > 0
    ? emojis
    : [...searchIcons(query), ...emojis]
}

/** `arrow-up-0-1` → `ArrowUp01Icon` and `rocket` → `RocketEmoji`, as the packages export them. */
export function toComponentName({
  name,
  set,
}: Pick<GalleryEntry, "name" | "set">) {
  const pascal = name
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("")
  return pascal + (set === "emoji" ? "Emoji" : "Icon")
}

/** The line an app imports the icon with. React Native has no animated icons, so those import for web. */
export function getIconImport(
  entry: Pick<GalleryEntry, "name" | "set">,
  platform: IconPlatform
) {
  const component = entry.set === "emoji" ? "Emoji" : toComponentName(entry)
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
}: Pick<GalleryEntry, "set" | "name">) {
  const group =
    set === "brands" || set === "files" || set === "emoji" ? set : "ui"
  return `${group}:${name}`
}

export function hasStrokeWidth(set: GallerySet) {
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
  entries: readonly GalleryEntry[],
  titles: IconCategory[],
  set?: GallerySet
): CategoryOption[] {
  const labels = new Map(
    set === "brands" || set === "files" || set === "emoji"
      ? []
      : titles.map(({ name, title }) => [name, title])
  )
  const counts = new Map<string, number>()
  for (const entry of entries) {
    if (set && entry.set !== set) continue
    const keys = "group" in entry ? [entry.group] : entry.categories
    for (const key of keys) {
      if (!labels.has(key)) {
        if ("group" in entry) labels.set(key, key)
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

export function filterByCategory<Entry extends GalleryEntry>(
  entries: Entry[],
  category: string | null
) {
  if (!category) return entries
  return entries.filter((entry) =>
    "group" in entry
      ? entry.group === category
      : entry.categories.includes(category)
  )
}
