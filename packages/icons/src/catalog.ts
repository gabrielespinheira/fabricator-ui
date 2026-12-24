import {
  animatedCatalog,
  brandCatalog,
  emojiCatalog,
  fileCatalog,
  outlineCatalog,
  outlineCategories,
} from "./generated/catalog-data.js"
import {
  searchCatalog,
  searchEmojiCatalog,
} from "./generated/runtime/search.js"
import type {
  CatalogEntry,
  IconSet,
  VariantCatalogEntry,
} from "./generated/runtime/types.js"

export const fillCatalog = outlineCatalog.map((entry): VariantCatalogEntry => ({
  ...entry,
  set: "fill",
}))
export const duotoneCatalog = outlineCatalog.map(
  (entry): VariantCatalogEntry => ({ ...entry, set: "duotone" })
)

/** Every icon and brand mark, with the metadata pickers and search need. */
export const catalog: CatalogEntry[] = [
  ...outlineCatalog,
  ...brandCatalog,
  ...animatedCatalog,
  ...fillCatalog,
  ...duotoneCatalog,
  ...fileCatalog,
]

/** Searches names, aliases, tags, brand titles and categories, ignoring case and punctuation. */
export function searchIcons(query: string, options: { set?: IconSet } = {}) {
  return searchCatalog(catalog, query, options)
}

/**
 * Searches emoji by name, keyword and group, or by the character itself. They
 * aren't in `catalog`: `Emoji` draws them from the character, not a name.
 */
export function searchEmojis(query: string) {
  return searchEmojiCatalog(emojiCatalog, query)
}

/** Looks an icon up by name or alias within a set. */
export function getIconEntry(name: string, set: IconSet = "outline") {
  return catalog.find(
    (entry) =>
      entry.set === set && (entry.name === name || entry.aliases.includes(name))
  )
}

export {
  animatedCatalog,
  brandCatalog,
  emojiCatalog,
  fileCatalog,
  outlineCatalog,
  outlineCategories,
}
export type {
  AnimatedCatalogEntry,
  BrandCatalogEntry,
  EmojiCatalogEntry,
  FileCatalogEntry,
  CatalogEntry,
  IconCategory,
  IconSet,
  OutlineCatalogEntry,
  VariantCatalogEntry,
} from "./generated/runtime/types.js"
