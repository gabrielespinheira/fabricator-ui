import {
  compileEmojiNode,
  emojiExportName,
  loadEmojis,
  renderEmojiSvg,
  type Emoji,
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

/** One module per emoji, and the barrel that names them. */
export function buildEmojiComponentSources() {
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
  return files
}
