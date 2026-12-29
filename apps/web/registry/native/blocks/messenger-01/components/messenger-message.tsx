import * as React from "react"
import {
  CopyIcon,
  MailIcon,
  ReplyIcon,
  RotateCwIcon,
  Trash2Icon,
} from "@fabricator-ui/icons-react-native"

import {
  canReact,
  type ChatMessage,
  formatClock,
  getMessageActions,
  ME,
  type MessageActionId,
  type Person,
  type RunPosition,
  type TimeFormat,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import {
  type MessengerMenuEntry,
  MessengerMessageMenu,
  MessengerNotDelivered,
} from "@/registry/native/blocks/messenger-01/components/messenger-controls"
import {
  MessengerMessageBody,
  type Photo,
} from "@/registry/native/blocks/messenger-01/components/messenger-message-body"
import { Button } from "@/registry/native/ui/button"
import {
  Message,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "@/registry/native/ui/message"
import { Text } from "@/registry/native/ui/text"

/** What a person does to a message; the screen decides what happens. */
export type MessengerMessageHandlers = {
  onAction: (action: MessageActionId, message: ChatMessage) => void
  onReact: (message: ChatMessage, emoji: string) => void
  onOpenPhoto: (photo: Photo) => void
  onDownload: (name: string) => void
}

const ACTIONS: Record<
  MessageActionId,
  { label: string; icon: React.ReactNode }
> = {
  reply: { label: "Reply", icon: <ReplyIcon /> },
  retry: { label: "Retry", icon: <RotateCwIcon /> },
  copy: { label: "Copy text", icon: <CopyIcon /> },
  unread: { label: "Mark as unread", icon: <MailIcon /> },
  delete: { label: "Delete message", icon: <Trash2Icon /> },
}

/**
 * One message of a run. A long press opens its reactions and actions; a
 * failed one says so under it, with Retry.
 */
export function MessengerMessage({
  message,
  original,
  sender,
  people,
  position,
  showsSender,
  receipt,
  timeFormat,
  bubbleMaxWidth,
  handlers,
  onShowOriginal,
}: {
  message: ChatMessage
  original: ChatMessage | undefined
  sender: Person | undefined
  people: Person[]
  position: RunPosition
  /** In a group, people get their name over their run. */
  showsSender: boolean
  receipt: string | undefined
  timeFormat: TimeFormat
  bubbleMaxWidth: number | undefined
  handlers: MessengerMessageHandlers
  onShowOriginal: (id: string) => void
}) {
  const isMine = message.senderId === ME
  const isLast = position === "last" || position === "only"
  const isFirst = position === "first" || position === "only"
  const isFailed = message.status === "failed"
  const senderName = isMine ? "you" : (sender?.name ?? "Someone")
  const clock = formatClock(message.sentAt, timeFormat)
  const entries: MessengerMenuEntry[] = getMessageActions(message).map(
    (id) => ({
      id,
      label: ACTIONS[id].label,
      icon: ACTIONS[id].icon,
      isDestructive: id === "delete",
      onSelect: () => handlers.onAction(id, message),
    })
  )
  const react = (emoji: string) => handlers.onReact(message, emoji)

  return (
    <MessengerMessageMenu
      entries={entries}
      onReact={canReact(message) ? react : undefined}
    >
      <Message align={isMine ? "end" : "start"}>
        <MessageContent>
          {showsSender && isFirst ? (
            <MessageHeader>
              <Text>{senderName}</Text>
            </MessageHeader>
          ) : null}
          <MessengerMessageBody
            message={message}
            original={original}
            people={people}
            senderName={senderName}
            maxWidth={bubbleMaxWidth}
            onReact={react}
            onOpenPhoto={handlers.onOpenPhoto}
            onDownload={handlers.onDownload}
            onShowOriginal={onShowOriginal}
          />
          {isFailed ? (
            <MessageFooter className="px-0">
              <MessengerNotDelivered />
              <Button
                variant="outline"
                size="xs"
                onPress={() => handlers.onAction("retry", message)}
              >
                Retry
              </Button>
            </MessageFooter>
          ) : null}
          {isLast && !isFailed ? (
            <MessageFooter>
              <Text>
                {clock}
                {receipt ? ` · ${receipt}` : ""}
              </Text>
            </MessageFooter>
          ) : null}
        </MessageContent>
      </Message>
    </MessengerMessageMenu>
  )
}
