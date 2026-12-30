"use client"

import * as React from "react"

import { addRecentEmoji } from "@/styles/base-fabricator/lib/emoji-model"
import { EmojiPicker } from "@/styles/base-fabricator/ui/emoji-picker"

export function EmojiPickerDemo() {
  const [recent, setRecent] = React.useState(["👍", "🎉", "👀", "❤️", "🙏"])

  return (
    <EmojiPicker
      recent={recent}
      onEmojiSelect={(emoji) =>
        setRecent((current) => addRecentEmoji(current, emoji))
      }
    />
  )
}
