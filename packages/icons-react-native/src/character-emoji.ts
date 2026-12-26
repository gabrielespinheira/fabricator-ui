import { createElement } from "react"
import { Text } from "react-native"

import { useIconDefaults } from "./context.js"
import type { EmojiProps } from "./create-emoji.js"
import { emojiCharacters, emojiDrawings } from "./generated/emoji-lookup.js"
import { ICON_SIZE } from "./generated/runtime/attributes.js"
import { emojiKey } from "./generated/runtime/emoji.js"

const indexes = new Map(
  emojiCharacters.split(" ").map((character, index) => [character, index])
)

type CharacterEmojiProps = EmojiProps & { emoji: string }

/** The system's glyph, in the box the drawing would take. */
function SystemEmoji({
  emoji,
  size,
  style,
  testID,
  "aria-hidden": isHidden,
  "aria-label": label,
}: CharacterEmojiProps) {
  const defaults = useIconDefaults()
  const box = size ?? defaults.size ?? ICON_SIZE
  return createElement(
    Text,
    {
      allowFontScaling: false,
      testID,
      ...(isHidden
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": label ?? emoji }),
      style: [
        {
          width: box,
          height: box,
          fontSize: box * 0.8,
          lineHeight: box,
          textAlign: "center",
          includeFontPadding: false,
        },
        style,
      ],
    },
    emoji
  )
}

/**
 * Draws any emoji from its character: `<Emoji emoji="🚀" />`. Shows the
 * character itself when there isn't a drawing, as for skin tones.
 */
export function Emoji({ emoji, ...props }: CharacterEmojiProps) {
  const index = indexes.get(emojiKey(emoji))
  return index === undefined
    ? createElement(SystemEmoji, { emoji, ...props })
    : createElement(emojiDrawings[index]!, props)
}
