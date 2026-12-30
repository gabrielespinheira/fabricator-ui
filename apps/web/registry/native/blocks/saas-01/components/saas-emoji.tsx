import * as React from "react"
import { Keyboard } from "react-native"

import { QUICK_REACTIONS } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-chat-data"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import { EmojiPicker } from "@/registry/native/ui/emoji-picker"

/** Every emoji, from the bottom of the screen. */
export function SaasEmojiDrawer({
  label,
  isOpen,
  onOpenChange,
  onPick,
}: {
  label: string
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onPick: (emoji: string) => void
}) {
  // A chat has one of these per message, so each mounts on first use.
  const [hasOpened, setHasOpened] = React.useState(isOpen)
  if (isOpen && !hasOpened) setHasOpened(true)
  // The drawer covers the field: the keyboard goes with it.
  React.useEffect(() => {
    if (isOpen) Keyboard.dismiss()
  }, [isOpen])

  if (!hasOpened) return null
  return (
    <Drawer open={isOpen} onOpenChange={onOpenChange} showSwipeHandle>
      <DrawerContent accessibilityLabel={label} className="h-[70%]">
        <DrawerTitle className="sr-only">{label}</DrawerTitle>
        <EmojiPicker
          className="flex-1"
          recent={QUICK_REACTIONS}
          onEmojiSelect={(emoji) => {
            onPick(emoji)
            onOpenChange(false)
          }}
        />
      </DrawerContent>
    </Drawer>
  )
}
