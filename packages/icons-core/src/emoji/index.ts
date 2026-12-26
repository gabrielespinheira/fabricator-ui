import fs from "node:fs"
import path from "node:path"
import { z } from "zod"

import { toPascalCase } from "../names"
import { EMOJI_SOURCES } from "../paths"
import { emojiKey } from "../runtime/emoji"
import activities from "./activities"
import animals from "./animals"
import { renderEmojiSvg } from "./draw"
import faces from "./faces"
import figures from "./figures"
import flags from "./flags"
import food from "./food"
import hands from "./hands"
import media from "./media"
import type { Drawings } from "./parts"
import people from "./people"
import symbols from "./symbols"
import tools from "./tools"
import travel from "./travel"
import wearables from "./wearables"

const MODULES: Record<string, Drawings> = {
  activities,
  animals,
  faces,
  figures,
  flags,
  food,
  hands,
  media,
  people,
  symbols,
  tools,
  travel,
  wearables,
}

export const EMOJI_CATALOG = path.join(EMOJI_SOURCES, "unicode-17.json")
const catalogSchema = z.array(
  z.tuple([z.string(), z.string(), z.string(), z.string()])
)
/** Unicode's English search keywords by emoji, less the words in its name. */
export const EMOJI_KEYWORDS = path.join(EMOJI_SOURCES, "keywords.json")
const keywordsSchema = z.record(z.string(), z.array(z.string()))

export type Emoji = {
  /** The fully qualified Unicode sequence. */
  emoji: string
  /** Kebab-case, unique, and the file name of the SVG. */
  name: string
  /** The Unicode name. */
  title: string
  group: string
  subgroup: string
  /** Words people search it by, besides its name. */
  keywords: string[]
  /** The drawing, in the notation `draw.ts` compiles. */
  source: string
}

export class EmojiSourceError extends Error {}

export function emojiName(title: string) {
  return (
    title
      .replace("keycap: #", "keycap hash")
      .replace("keycap: *", "keycap asterisk")
      // Components take these names, and an identifier can't start with a digit.
      .replace(/^1st/, "first")
      .replace(/^2nd/, "second")
      .replace(/^3rd/, "third")
      .replaceAll("&", " and ")
      .replaceAll("’", "")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
  )
}

/** `thumbs-up` → `ThumbsUpEmoji`. Always suffixed: many icons share a name. */
export function emojiExportName(name: string) {
  return `${toPascalCase(name)}Emoji`
}

/**
 * Every emoji in Unicode 17 without skin tones, in keyboard order. Throws when
 * a drawing is missing, drawn twice, or matches no emoji.
 */
export function loadEmojis(): Emoji[] {
  const catalog = catalogSchema.parse(
    JSON.parse(fs.readFileSync(EMOJI_CATALOG, "utf8"))
  )
  const keywords = keywordsSchema.parse(
    JSON.parse(fs.readFileSync(EMOJI_KEYWORDS, "utf8"))
  )
  const problems: string[] = []
  const drawings = new Map<string, string>()
  for (const [module, entries] of Object.entries(MODULES))
    for (const [emoji, source] of Object.entries(entries)) {
      const key = emojiKey(emoji)
      if (drawings.has(key)) problems.push(`${emoji} drawn twice (${module})`)
      drawings.set(key, source)
    }

  const names = new Set<string>()
  const emojis = catalog.flatMap(([emoji, title, group, subgroup]) => {
    const key = emojiKey(emoji)
    const source = drawings.get(key)
    drawings.delete(key)
    const name = emojiName(title)
    if (names.has(name)) problems.push(`${emoji} repeats the name ${name}`)
    names.add(name)
    if (source === undefined) {
      problems.push(`${emoji} ${title} has no drawing`)
      return []
    }
    return [
      {
        emoji,
        name,
        title,
        group,
        subgroup,
        keywords: keywords[emoji] ?? [],
        source,
      },
    ]
  })
  for (const key of drawings.keys())
    problems.push(`${key} is not in the Unicode list`)
  if (problems.length) throw new EmojiSourceError(problems.join("\n"))
  return emojis
}

export { emojiKey, renderEmojiSvg }
export { compileEmoji, compileEmojiNode } from "./draw"
export { EMOJI_PALETTE, type EmojiColor } from "./palette"
