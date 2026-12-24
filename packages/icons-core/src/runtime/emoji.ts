/** The same sequence with or without variation selectors is one emoji. */
export function emojiKey(emoji: string) {
  return emoji.replaceAll("\uFE0F", "")
}
