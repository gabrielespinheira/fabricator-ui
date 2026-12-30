import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { SmileIcon } from "@fabricator-ui/icons-react-native"
import { Emoji } from "@fabricator-ui/icons-react-native/emoji"
import { View } from "react-native"

import { addRecentEmoji } from "@/registry/fabricator/shared/lib/emoji-model"
import { Button } from "@/registry/native/ui/button"
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from "@/registry/native/ui/drawer"
import { EmojiPicker } from "@/registry/native/ui/emoji-picker"
import { Text } from "@/registry/native/ui/text"

const drawEmoji = (emoji: string) => <Emoji emoji={emoji} size={28} />

function EmojiPickerExample() {
  const [recent, setRecent] = React.useState(["👍", "🎉", "👀", "❤️", "🙏"])
  const [isOpen, setIsOpen] = React.useState(false)
  const [status, setStatus] = React.useState<string>()
  const pick = (emoji: string) =>
    setRecent((current) => addRecentEmoji(current, emoji))

  return (
    <ExampleWrapper fit>
      <Example title="In a drawer">
        <Drawer open={isOpen} onOpenChange={setIsOpen} showSwipeHandle>
          <DrawerTrigger render={<Button variant="outline" />}>
            {status ? <Text>{status}</Text> : <SmileIcon />}
            {status ? "Change status" : "Set a status"}
          </DrawerTrigger>
          <DrawerContent
            accessibilityLabel="Choose an emoji"
            className="h-[70%]"
          >
            <DrawerTitle className="sr-only">Choose an emoji</DrawerTitle>
            <EmojiPicker
              className="flex-1"
              recent={recent}
              onEmojiSelect={(emoji) => {
                pick(emoji)
                setStatus(emoji)
                setIsOpen(false)
              }}
            />
          </DrawerContent>
        </Drawer>
      </Example>
      <Example title="On the page">
        <View className="h-[440px] self-stretch">
          <EmojiPicker
            className="flex-1"
            recent={recent}
            onEmojiSelect={pick}
          />
        </View>
      </Example>
      <Example title="Drawn by Fabricator">
        <View className="h-80 self-stretch">
          <EmojiPicker
            className="flex-1"
            defaultSkinTone="medium"
            renderEmoji={drawEmoji}
          />
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { EmojiPickerExample }
