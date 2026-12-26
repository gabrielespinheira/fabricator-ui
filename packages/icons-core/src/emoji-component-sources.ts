import {
  compileEmojiNode,
  type Emoji,
  emojiExportName,
  emojiKey,
  loadEmojis,
  renderEmojiSvg,
} from "./emoji"
import { toCamelCaseAttributes, withGeneratedHeader } from "./output"
import type { EmojiData, EmojiElement } from "./runtime/types"

function toComponentNode(node: EmojiElement[]): EmojiElement[] {
  return node.map((element) => {
    if (element[0] === "g")
      return ["g", element[1], toComponentNode(element[2])]
    const [shape] = toCamelCaseAttributes([[element[0], element[1]]])
    return shape!
  })
}

function emojiModule({ emoji, name, title, source }: Emoji) {
  const component = emojiExportName(name)
  const data: EmojiData = {
    name,
    emoji,
    title,
    node: toComponentNode(compileEmojiNode(source)),
  }
  const preview = Buffer.from(renderEmojiSvg(source)).toString("base64")
  return withGeneratedHeader(`import { createEmoji } from "../../create-emoji.js"
import type { EmojiData } from "../runtime/types.js"

export const emojiData: EmojiData = ${JSON.stringify(data)}

/**
 * ${emoji} ${title}
 *
 * @preview ![${name}](data:image/svg+xml;base64,${preview})
 */
const ${component} = createEmoji(emojiData)

export default ${component}
`)
}

/** What `Emoji` looks characters up in: a drawing sits at its character's index. */
function characters(emojis: Emoji[]) {
  return `/** In keyboard order, without variation selectors. */
export const emojiCharacters = ${JSON.stringify(emojis.map(({ emoji }) => emojiKey(emoji)).join(" "))}
`
}

/** About 5 KB each, gzipped. Neighbours on the keyboard are often used together. */
const CHUNK_SIZE = 32

function addChunks(files: Map<string, string>, emojis: Emoji[]) {
  const loaders: string[] = []
  for (let start = 0; start < emojis.length; start += CHUNK_SIZE) {
    const chunk = emojis.slice(start, start + CHUNK_SIZE)
    const file = `emoji-chunks/${loaders.length}`
    files.set(
      `${file}.ts`,
      withGeneratedHeader(`${chunk
        .map(
          ({ name }) =>
            `import ${emojiExportName(name)} from "../emoji/${name}.js"`
        )
        .join("\n")}

export default [${chunk.map(({ name }) => emojiExportName(name)).join(", ")}]
`)
    )
    loaders.push(`  () => import("./${file}.js"),`)
  }
  files.set(
    "emoji-lookup.ts",
    withGeneratedHeader(`import type { EmojiComponent } from "../create-emoji.js"

${characters(emojis)}
export const EMOJI_CHUNK_SIZE = ${CHUNK_SIZE}

export const emojiChunks: (() => Promise<{ default: EmojiComponent[] }>)[] = [
${loaders.join("\n")}
]
`)
  )
}

function lookup(emojis: Emoji[]) {
  const names = emojis.map(({ name }) => emojiExportName(name)).join(", ")
  return withGeneratedHeader(`import type { EmojiComponent } from "../create-emoji.js"
import { ${names} } from "./emoji.js"

${characters(emojis)}
export const emojiDrawings: EmojiComponent[] = [${names}]
`)
}

/**
 * One module per emoji, the barrel that names them, and what `Emoji` looks
 * characters up in: chunks to load on demand when `lazy`, else every drawing.
 */
export function buildEmojiComponentSources({ lazy }: { lazy: boolean }) {
  const emojis = loadEmojis()
  const files = new Map(
    emojis.map((emoji) => [`emoji/${emoji.name}.ts`, emojiModule(emoji)])
  )
  files.set(
    "emoji.ts",
    withGeneratedHeader(
      `${emojis
        .map(
          ({ name }) =>
            `export { default as ${emojiExportName(name)} } from "./emoji/${name}.js"`
        )
        .join("\n")}\n`
    )
  )
  if (lazy) addChunks(files, emojis)
  else files.set("emoji-lookup.ts", lookup(emojis))
  return files
}
