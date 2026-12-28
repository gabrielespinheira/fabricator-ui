import { emojiKey } from "./emoji.js"
import type { CatalogEntry, EmojiCatalogEntry, IconSet } from "./types.js"

function normalize(value: string) {
  // Splits accents from their letters, so "côte" finds "cote".
  return value
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
}

function terms(entry: CatalogEntry) {
  return [
    entry.name,
    ...entry.aliases,
    ...entry.tags,
    ...(entry.set === "brands" ? [entry.title] : entry.categories),
  ]
}

/**
 * Matches names, aliases, tags, brand titles and outline categories, ignoring
 * case and punctuation. An empty query returns every entry of the set.
 */
export function searchCatalog<Entry extends CatalogEntry>(
  entries: Entry[],
  query: string,
  { set }: { set?: IconSet } = {}
): Entry[] {
  const inSet = set ? entries.filter((entry) => entry.set === set) : entries
  const normalized = normalize(query)
  if (!normalized) return inSet
  return inSet.filter((entry) =>
    terms(entry).some((term) => normalize(term).includes(normalized))
  )
}

/** Whether some word of the term starts the query: "cat" isn't in "intoxicated". */
function startsWords(term: string, normalizedQuery: string) {
  const words = term.split(/[\s-]+/)
  return words.some((_, index) =>
    normalize(words.slice(index).join("")).startsWith(normalizedQuery)
  )
}

const SKIN_TONES = /[\u{1F3FB}-\u{1F3FF}]/gu

/**
 * Matches emoji by name and keyword, by a whole word of their group, or by the
 * character itself in any skin tone. Names come first, each part in keyboard
 * order. An empty query returns every entry.
 */
export function searchEmojiCatalog(
  entries: EmojiCatalogEntry[],
  query: string
): EmojiCatalogEntry[] {
  const text = query.trim()
  if (!text) return entries
  const character = emojiKey(text).replace(SKIN_TONES, "")
  const found = entries.filter(({ emoji }) => emojiKey(emoji) === character)
  if (found.length > 0) return found
  const normalized = normalize(text)
  if (!normalized) return []
  // Whole words only: "smile" would find all of "Smileys & Emotion".
  const isGroup = (group: string) =>
    [group, ...group.split(" ")].some((word) => normalize(word) === normalized)
  const named: EmojiCatalogEntry[] = []
  const related: EmojiCatalogEntry[] = []
  for (const entry of entries) {
    if (startsWords(entry.name, normalized)) named.push(entry)
    else if (
      isGroup(entry.group) ||
      entry.tags.some((tag) => startsWords(tag, normalized))
    )
      related.push(entry)
  }
  return [...named, ...related]
}
