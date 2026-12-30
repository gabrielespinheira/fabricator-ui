import * as React from "react"
import {
  BookmarkIcon,
  CopyIcon,
  MailIcon,
  MessagesSquareIcon,
  SmilePlusIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"
import { Emoji } from "@fabricator-ui/icons-react-native/emoji"
import * as Clipboard from "expo-clipboard"
import { View } from "react-native"

import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import { PEOPLE } from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  ME,
  QUICK_REACTIONS,
  type TeamMessage,
  toPlainText,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { TeamChatEmojiDrawer } from "@/registry/native/blocks/team-chat-01/components/team-chat-emoji-drawer"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/registry/native/ui/context-menu"
import { toast } from "@/registry/native/ui/sonner"

/**
 * A message's actions, from a long press: the quick reactions over the rest.
 * The message keeps its own parts (a photo, a file, its thread) as separate
 * stops for a screen reader.
 */
export function TeamChatMessageMenu({
  message,
  roomId,
  onReact,
  onReply,
  children,
}: {
  message: TeamMessage
  roomId: string
  onReact: (emoji: string) => void
  /** Left out inside a thread. */
  onReply: (() => void) | undefined
  children: React.ReactNode
}) {
  const { state, dispatch } = useTeamChatContext()
  const [isPicking, setPicking] = React.useState(false)
  const { id: messageId } = message
  const isMine = message.authorId === ME
  const isSaved = state.savedIds.includes(messageId)

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(toPlainText(message, PEOPLE))
      toast("Text copied")
    } catch {
      toast("The text couldn't be copied")
    }
  }

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger accessible={false}>{children}</ContextMenuTrigger>
        <ContextMenuContent className="min-w-64">
          <View
            role="toolbar"
            aria-label="Reactions"
            className="flex-row justify-between"
          >
            {QUICK_REACTIONS.map(({ emoji, name }) => (
              <ContextMenuItem
                key={emoji}
                accessibilityLabel={name}
                onPress={() => onReact(emoji)}
                className="size-(--density-40) justify-center px-0"
              >
                <Emoji emoji={emoji} size={24} aria-hidden />
              </ContextMenuItem>
            ))}
            <ContextMenuItem
              accessibilityLabel="Find another reaction"
              onPress={() => setPicking(true)}
              className="size-(--density-40) justify-center px-0"
            >
              <SmilePlusIcon />
            </ContextMenuItem>
          </View>
          <ContextMenuSeparator />
          <ContextMenuGroup>
            {onReply ? (
              <ContextMenuItem onPress={onReply}>
                <MessagesSquareIcon />
                Reply in thread
              </ContextMenuItem>
            ) : null}
            <ContextMenuItem
              onPress={() => dispatch({ type: "save", messageId })}
            >
              <BookmarkIcon />
              {isSaved ? "Remove from saved" : "Save for later"}
            </ContextMenuItem>
            <ContextMenuItem onPress={() => void copy()}>
              <CopyIcon />
              Copy text
            </ContextMenuItem>
            {/* A thread is read as a whole, not from one of its answers on. */}
            {onReply && !isMine ? (
              <ContextMenuItem
                onPress={() => dispatch({ type: "unread", roomId, messageId })}
              >
                <MailIcon />
                Mark unread from here
              </ContextMenuItem>
            ) : null}
            {isMine ? (
              <ContextMenuItem
                variant="destructive"
                onPress={() => dispatch({ type: "delete", roomId, messageId })}
              >
                <Trash2Icon />
                Delete message
              </ContextMenuItem>
            ) : null}
          </ContextMenuGroup>
        </ContextMenuContent>
      </ContextMenu>
      <TeamChatEmojiDrawer
        label="Find another reaction"
        isOpen={isPicking}
        onOpenChange={setPicking}
        onPick={onReact}
      />
    </>
  )
}
