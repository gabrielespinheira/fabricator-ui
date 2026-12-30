// The words of an Emoji Picker. An app changes any of them for everything below
// its root, `translate(EMOJI_PICKER_LABELS, { search: "Buscar emoji" })`, or on
// one picker with `labels`. The names of the emoji are in lib/emoji-data.
import {
  type EmojiSection,
  type EmojiSkinTone,
} from "@/registry/bases/__base__/lib/emoji-model"

/** Each group is named by its id. `results` heads what a search finds. */
type EmojiPickerLabels = Record<EmojiSection["id"], string> & {
  /** In the search field, and its name. */
  search: string
  /** Names the row of group buttons. */
  groups: string
  /** Names the list. */
  emoji: string
  empty: string
  failed: string
  retry: string
  /** In the footer, until an emoji is highlighted. */
  hint: string
  skinTone: string
  /** One skin tone's name. */
  tone(tone: EmojiSkinTone): string
}

const TONES: Record<EmojiSkinTone, string> = {
  default: "Default skin tone",
  light: "Light skin tone",
  "medium-light": "Medium-light skin tone",
  medium: "Medium skin tone",
  "medium-dark": "Medium-dark skin tone",
  dark: "Dark skin tone",
}

const EMOJI_PICKER_LABELS: EmojiPickerLabels = {
  search: "Search emoji",
  groups: "Emoji groups",
  emoji: "Emoji",
  empty: "No emoji found",
  failed: "Emoji couldn’t load.",
  retry: "Try again",
  hint: "Pick an emoji",
  skinTone: "Skin tone",
  tone: (tone) => TONES[tone],

  recent: "Recent",
  results: "Results",
  smileys: "Smileys",
  people: "People",
  nature: "Animals and nature",
  food: "Food and drink",
  travel: "Travel and places",
  activities: "Activities",
  objects: "Objects",
  symbols: "Symbols",
  flags: "Flags",
}

export { EMOJI_PICKER_LABELS, type EmojiPickerLabels }
