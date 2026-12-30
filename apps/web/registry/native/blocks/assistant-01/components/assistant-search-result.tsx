import { MessageCircleIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { type AssistantChat } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chat-model"
import { Text } from "@/registry/native/ui/text"

/** A chat in the search: its name, then the line the search found it by. */
export function AssistantSearchResult({
  chat,
  snippet,
}: {
  chat: AssistantChat
  snippet: string | null
}) {
  return (
    <>
      <MessageCircleIcon />
      <View className="min-w-0 flex-1 flex-row items-center gap-(--density-8)">
        <Text numberOfLines={1} className="max-w-full shrink-0 text-foreground">
          {chat.title}
        </Text>
        {snippet ? (
          <Text numberOfLines={1} tone="muted" className="min-w-0 flex-1">
            {snippet}
          </Text>
        ) : null}
      </View>
    </>
  )
}
