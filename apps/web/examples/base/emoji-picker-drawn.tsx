"use client"

import { Emoji } from "@fabricator-ui/icons/emoji"

import { EmojiPicker } from "@/styles/base-fabricator/ui/emoji-picker"

const drawEmoji = (emoji: string) => <Emoji emoji={emoji} size={22} />

export function EmojiPickerDrawn() {
  return <EmojiPicker renderEmoji={drawEmoji} />
}
