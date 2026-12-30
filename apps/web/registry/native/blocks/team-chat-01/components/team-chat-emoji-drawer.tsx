import * as React from "react"
import { SmilePlusIcon } from "@fabricator-ui/icons-react-native"
import { Keyboard } from "react-native"

import { LAST_USED_EMOJI } from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { Button } from "@/registry/native/ui/button"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import { EmojiPicker } from "@/registry/native/ui/emoji-picker"

/** Every emoji, from the bottom of the screen. */
export function TeamChatEmojiDrawer({
  label,
  isOpen,
  onOpenChange,
  onPick,
}: {
  label: string
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onPick: (emoji: string) => void
}) {
  // A transcript has one of these per message, so each mounts on first use.
  const [hasOpened, setHasOpened] = React.useState(isOpen)
  if (isOpen && !hasOpened) setHasOpened(true)
  if (!hasOpened) return null
  return (
    <Drawer open={isOpen} onOpenChange={onOpenChange} showSwipeHandle>
      <DrawerContent accessibilityLabel={label} className="h-[70%]">
        <DrawerTitle className="sr-only">{label}</DrawerTitle>
        <EmojiPicker
          className="flex-1"
          recent={LAST_USED_EMOJI}
          onEmojiSelect={(emoji) => {
            onPick(emoji)
            onOpenChange(false)
          }}
        />
      </DrawerContent>
    </Drawer>
  )
}

/** A button that opens it. */
export function TeamChatEmojiButton({
  label,
  size = "icon-sm",
  onPick,
}: {
  label: string
  size?: "icon-sm" | "icon-xs"
  onPick: (emoji: string) => void
}) {
  const [isOpen, setIsOpen] = React.useState(false)
  return (
    <>
      <Button
        variant="ghost"
        size={size}
        accessibilityLabel={label}
        className="rounded-full"
        onPress={() => {
          // The drawer covers the field: the keyboard goes with it.
          Keyboard.dismiss()
          setIsOpen(true)
        }}
      >
        <SmilePlusIcon />
      </Button>
      <TeamChatEmojiDrawer
        label={label}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        onPick={onPick}
      />
    </>
  )
}
