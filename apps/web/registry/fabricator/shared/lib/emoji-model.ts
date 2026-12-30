import { type EMOJI_DATA } from "@/registry/bases/__base__/lib/emoji-data"

// What the Emoji Picker knows about emoji, free of React and of the platform:
// the groups a keyboard shows, search by name or meaning, skin tones, and the
// rows a grid of any width lays them out in. The names and keywords are in
// lib/emoji-data, on their own so a page can load them when a picker opens.

type EmojiGroupId = keyof typeof EMOJI_DATA

type EmojiEntry = {
  emoji: string
  /** The Unicode name: "grinning face". */
  name: string
  keywords: readonly string[]
  hasSkinTones: boolean
}

type EmojiSection = {
  id: EmojiGroupId | "recent" | "results"
  label: string
  emojis: readonly EmojiEntry[]
}

/** The keyboard's groups, in its order. */
const EMOJI_GROUPS: readonly { id: EmojiGroupId; label: string }[] = [
  { id: "smileys", label: "Smileys" },
  { id: "people", label: "People" },
  { id: "nature", label: "Animals and nature" },
  { id: "food", label: "Food and drink" },
  { id: "travel", label: "Travel and places" },
  { id: "activities", label: "Activities" },
  { id: "objects", label: "Objects" },
  { id: "symbols", label: "Symbols" },
  { id: "flags", label: "Flags" },
]

// ── Data ────────────────────────────────────────────────────────────────────

function parseEmoji(line: string): EmojiEntry {
  const hasSkinTones = line.startsWith("*")
  const [title = "", words] = line.slice(hasSkinTones ? 1 : 0).split("|")
  const space = title.indexOf(" ")
  return {
    emoji: title.slice(0, space),
    name: title.slice(space + 1),
    keywords: words ? words.split(",") : [],
    hasSkinTones,
  }
}

/** Every emoji in keyboard order, from lib/emoji-data. */
function parseEmojiData(data: Record<EmojiGroupId, string>): EmojiSection[] {
  return EMOJI_GROUPS.map(({ id, label }) => ({
    id,
    label,
    emojis: data[id].split("\n").map(parseEmoji),
  }))
}

/** The same sequence in any skin tone, or without a selector, is one emoji. */
const toKey = (emoji: string) =>
  emoji.replaceAll("\uFE0F", "").replace(SKIN_TONES, "")

/** The emoji's name and keywords, in any skin tone. */
function findEmoji(groups: readonly EmojiSection[], emoji: string) {
  const key = toKey(emoji)
  if (!key) return undefined
  for (const { emojis } of groups) {
    const entry = emojis.find((item) => toKey(item.emoji) === key)
    if (entry) return entry
  }
  return undefined
}

// ── Skin tones ──────────────────────────────────────────────────────────────

const SKIN_TONES = /[\u{1F3FB}-\u{1F3FF}]/gu

const EMOJI_SKIN_TONES = [
  { value: "default", label: "Default skin tone", modifier: "" },
  { value: "light", label: "Light skin tone", modifier: "\u{1F3FB}" },
  {
    value: "medium-light",
    label: "Medium-light skin tone",
    modifier: "\u{1F3FC}",
  },
  { value: "medium", label: "Medium skin tone", modifier: "\u{1F3FD}" },
  {
    value: "medium-dark",
    label: "Medium-dark skin tone",
    modifier: "\u{1F3FE}",
  },
  { value: "dark", label: "Dark skin tone", modifier: "\u{1F3FF}" },
] as const

type EmojiSkinTone = (typeof EMOJI_SKIN_TONES)[number]["value"]

const JOINER = "\u200D"
/** The people who can stand second in a joined emoji: man, woman, person. */
const PEOPLE = /^[\u{1F468}\u{1F469}\u{1F9D1}]/u

/** The emoji in a skin tone, or as it is when it has none. */
function applySkinTone(
  entry: Pick<EmojiEntry, "emoji" | "hasSkinTones">,
  tone: EmojiSkinTone
) {
  const modifier = EMOJI_SKIN_TONES.find(
    ({ value }) => value === tone
  )?.modifier
  if (!entry.hasSkinTones || !modifier) return entry.emoji
  return entry.emoji
    .split(JOINER)
    .map((part, index) => {
      if (index > 0 && !PEOPLE.test(part)) return part
      const [person = "", ...rest] = part
      // The tone takes the place of the variation selector.
      return `${person}${modifier}${rest.filter((char) => char !== "\uFE0F").join("")}`
    })
    .join(JOINER)
}

// ── Search ──────────────────────────────────────────────────────────────────

/** Splits accents from their letters, so "piñata" finds "pinata". */
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")

/** Whether some word of the term starts the query: "cat" isn't in "located". */
function startsWords(term: string, query: string) {
  const words = term.split(/[\s-]+/)
  return words.some((_, index) =>
    normalize(words.slice(index).join("")).startsWith(query)
  )
}

/**
 * Emoji by name first, then by keyword, or the one typed itself. A colon
 * before or after is ignored, for people who type `:smile:`.
 */
function searchEmojis(
  groups: readonly EmojiSection[],
  query: string
): EmojiEntry[] {
  const typed = findEmoji(groups, query.trim())
  if (typed) return [typed]
  const normalized = normalize(query)
  if (!normalized) return []
  const named: EmojiEntry[] = []
  const related: EmojiEntry[] = []
  for (const { emojis } of groups) {
    for (const entry of emojis) {
      if (startsWords(entry.name, normalized)) named.push(entry)
      else if (entry.keywords.some((word) => startsWords(word, normalized))) {
        related.push(entry)
      }
    }
  }
  return [...named, ...related]
}

/** What the picker lists: the matches, or what was used lately and every group. */
function getEmojiSections(
  groups: readonly EmojiSection[],
  { query = "", recent = [] }: { query?: string; recent?: readonly string[] }
): readonly EmojiSection[] {
  if (query.trim()) {
    const emojis = searchEmojis(groups, query)
    return emojis.length > 0
      ? [{ id: "results", label: "Results", emojis }]
      : []
  }
  const used = recent.flatMap((emoji) => findEmoji(groups, emoji) ?? [])
  return used.length > 0
    ? [{ id: "recent", label: "Recent", emojis: [...new Set(used)] }, ...groups]
    : groups
}

// ── Grid ────────────────────────────────────────────────────────────────────

type EmojiRow =
  | { type: "label"; id: EmojiSection["id"]; label: string }
  | { type: "emojis"; id: EmojiSection["id"]; emojis: readonly EmojiEntry[] }

/** One list of rows for a virtual list: a label, then its emoji in columns. */
function getEmojiRows(
  sections: readonly EmojiSection[],
  columns: number
): EmojiRow[] {
  return sections.flatMap(({ id, label, emojis }): EmojiRow[] => [
    { type: "label", id, label },
    ...Array.from({ length: Math.ceil(emojis.length / columns) }, (_, row) => ({
      type: "emojis" as const,
      id,
      emojis: emojis.slice(row * columns, (row + 1) * columns),
    })),
  ])
}

type EmojiPosition = { row: number; column: number }

const lengthOf = (row: EmojiRow | undefined) =>
  row?.type === "emojis" ? row.emojis.length : 0

/** The nearest row of emoji from `row`, stepping over labels. */
function findRow(rows: readonly EmojiRow[], row: number, step: 1 | -1) {
  let next = row
  while (rows[next]?.type === "label") next += step
  return rows[next] ? next : undefined
}

function getFirstEmoji(rows: readonly EmojiRow[]): EmojiPosition | undefined {
  const row = findRow(rows, 0, 1)
  return row === undefined ? undefined : { row, column: 0 }
}

/**
 * Where an arrow key goes. Left and Right read on through the rows; Up and
 * Down keep the column, or take the row's last emoji when it's shorter.
 */
function moveEmoji(
  rows: readonly EmojiRow[],
  from: EmojiPosition | undefined,
  key: string
): EmojiPosition | undefined {
  if (!from) return getFirstEmoji(rows)
  const { row, column } = from
  switch (key) {
    case "ArrowRight": {
      if (column + 1 < lengthOf(rows[row])) return { row, column: column + 1 }
      const next = findRow(rows, row + 1, 1)
      return next === undefined ? from : { row: next, column: 0 }
    }
    case "ArrowLeft": {
      if (column > 0) return { row, column: column - 1 }
      const next = findRow(rows, row - 1, -1)
      return next === undefined
        ? from
        : { row: next, column: lengthOf(rows[next]) - 1 }
    }
    case "ArrowDown":
    case "ArrowUp": {
      const step = key === "ArrowDown" ? 1 : -1
      const next = findRow(rows, row + step, step)
      return next === undefined
        ? from
        : { row: next, column: Math.min(column, lengthOf(rows[next]) - 1) }
    }
    default:
      return from
  }
}

function getEmojiAt(
  rows: readonly EmojiRow[],
  position: EmojiPosition | undefined
) {
  const row = position && rows[position.row]
  return row?.type === "emojis" ? row.emojis[position!.column] : undefined
}

/** The emoji just used first, each once, up to `limit`: for the app to keep. */
function addRecentEmoji(
  recent: readonly string[],
  emoji: string,
  limit = 18
): string[] {
  const key = toKey(emoji)
  return [emoji, ...recent.filter((item) => toKey(item) !== key)].slice(
    0,
    limit
  )
}

export {
  addRecentEmoji,
  applySkinTone,
  EMOJI_GROUPS,
  EMOJI_SKIN_TONES,
  findEmoji,
  getEmojiAt,
  getEmojiRows,
  getEmojiSections,
  getFirstEmoji,
  moveEmoji,
  parseEmojiData,
  searchEmojis,
  type EmojiEntry,
  type EmojiGroupId,
  type EmojiPosition,
  type EmojiRow,
  type EmojiSection,
  type EmojiSkinTone,
}
