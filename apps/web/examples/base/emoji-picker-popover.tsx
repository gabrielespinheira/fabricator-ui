"use client"

import * as React from "react"
import { SmileIcon } from "@fabricator-ui/icons"

import { Button } from "@/styles/base-fabricator/ui/button"
import { EmojiPicker } from "@/styles/base-fabricator/ui/emoji-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/styles/base-fabricator/ui/popover"

export function EmojiPickerPopover() {
  const [isOpen, setIsOpen] = React.useState(false)
  const [emoji, setEmoji] = React.useState<string>()

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger render={<Button variant="outline" />}>
        {emoji ? <span aria-hidden>{emoji}</span> : <SmileIcon />}
        {emoji ? "Change status" : "Set a status"}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <EmojiPicker
          onEmojiSelect={(picked) => {
            setEmoji(picked)
            setIsOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
