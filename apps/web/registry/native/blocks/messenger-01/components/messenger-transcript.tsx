import * as React from "react"
import { MessageCircleIcon } from "@fabricator-ui/icons-react-native"
import { useCSSVariable } from "uniwind"

import {
  type Conversation,
  getReadReceipt,
  getRunPosition,
  groupTranscript,
  ME,
  type Person,
  type TimeFormat,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import {
  MessengerMessage,
  type MessengerMessageHandlers,
} from "@/registry/native/blocks/messenger-01/components/messenger-message"
import { getBubbleMaxWidth } from "@/registry/native/blocks/messenger-01/lib/bubble-width"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { AttachmentPreview } from "@/registry/native/ui/attachment"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Marker, MarkerContent } from "@/registry/native/ui/marker"
import {
  Message,
  MessageContent,
  MessageGroup,
} from "@/registry/native/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
} from "@/registry/native/ui/message-scroller"

type TranscriptProps = {
  conversation: Conversation
  people: Person[]
  /** Where the "New messages" marker goes. */
  unreadFromId: string | undefined
  typingId: string | undefined
  now: number
  timeFormat: TimeFormat
  handlers: MessengerMessageHandlers
}

function TranscriptRows({
  conversation,
  people,
  unreadFromId,
  typingId,
  now,
  timeFormat,
  handlers,
  bubbleMaxWidth,
}: TranscriptProps & { bubbleMaxWidth: number | undefined }) {
  const { messages } = conversation
  const { scrollToEnd, scrollToMessage } = useMessageScroller()
  const days = React.useMemo(
    () => groupTranscript(messages, { now, format: timeFormat, unreadFromId }),
    [messages, now, timeFormat, unreadFromId]
  )
  const receipt = getReadReceipt(messages, timeFormat, people)
  const isGroup = conversation.kind === "group"
  const typist = people.find((person) => person.id === typingId)

  // What I send is shown, wherever I had scrolled to.
  const last = messages.at(-1)
  const sentId = last?.senderId === ME ? last.id : undefined
  const shownId = React.useRef(sentId)
  React.useEffect(() => {
    if (!sentId || shownId.current === sentId) return
    shownId.current = sentId
    scrollToEnd()
  }, [sentId, scrollToEnd])

  const showMessage = (id: string) => {
    const run = days
      .flatMap((day) => day.runs)
      .find((entry) => entry.messages.some((message) => message.id === id))
    if (run) scrollToMessage(run.id, { align: "center" })
  }

  return (
    // The list is inverted, so its top padding is the space under the last
    // message and its bottom padding the space over the first.
    <MessageScrollerContent className="w-full max-w-3xl gap-(--density-16) self-center px-(--density-16) pt-(--density-16) pb-(--density-gap-24)">
      {days.map((day) => (
        <React.Fragment key={day.key}>
          <MessageScrollerItem key={`day-${day.key}`}>
            <Marker className="justify-center">
              <MarkerContent>{day.label}</MarkerContent>
            </Marker>
          </MessageScrollerItem>
          {day.runs.map((run) => (
            <React.Fragment key={run.id}>
              {run.isFirstUnread ? (
                <MessageScrollerItem key={`unread-${run.id}`}>
                  <Marker variant="separator">
                    <MarkerContent className="font-medium text-foreground">
                      New messages
                    </MarkerContent>
                  </Marker>
                </MessageScrollerItem>
              ) : null}
              <MessageScrollerItem key={`run-${run.id}`} messageId={run.id}>
                <MessageGroup className="gap-(--density-4)">
                  {run.messages.map((message, index) => (
                    <MessengerMessage
                      key={message.id}
                      message={message}
                      original={messages.find(
                        ({ id }) => id === message.replyToId
                      )}
                      sender={people.find(({ id }) => id === run.senderId)}
                      people={people}
                      position={getRunPosition(index, run.messages.length)}
                      showsSender={isGroup && run.senderId !== ME}
                      receipt={
                        receipt?.messageId === message.id
                          ? receipt.label
                          : undefined
                      }
                      timeFormat={timeFormat}
                      bubbleMaxWidth={bubbleMaxWidth}
                      handlers={handlers}
                      onShowOriginal={showMessage}
                    />
                  ))}
                </MessageGroup>
              </MessageScrollerItem>
            </React.Fragment>
          ))}
        </React.Fragment>
      ))}
      {typist ? (
        <MessageScrollerItem key="typing">
          <Message align="start">
            <MessageContent className="justify-center">
              <Marker role="status">
                <MarkerContent className="shimmer">
                  {typist.name.split(" ")[0]} is typing…
                </MarkerContent>
              </Marker>
            </MessageContent>
          </Message>
        </MessageScrollerItem>
      ) : null}
    </MessageScrollerContent>
  )
}

/**
 * The open conversation: day labels, runs of messages from one sender, where
 * unread ones start, and who is typing. It opens at the newest message and
 * follows new ones while the reader is at the end.
 */
export function MessengerTranscript(props: TranscriptProps) {
  const gutter = parseNumber(useCSSVariable("--density-16"), 16)
  const [width, setWidth] = React.useState(0)
  return (
    // A photo opens full screen, with the conversation's others.
    <AttachmentPreview>
      <MessageScrollerProvider autoScroll defaultScrollPosition="end">
        <MessageScroller
          className="min-h-0 flex-1"
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          <MessageScrollerViewport
            aria-label={`Messages with ${props.conversation.title}`}
          >
            <TranscriptRows
              {...props}
              bubbleMaxWidth={getBubbleMaxWidth(width, gutter)}
            />
          </MessageScrollerViewport>
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>
    </AttachmentPreview>
  )
}

/** A conversation nobody has written in yet. */
export function MessengerNewConversation({
  conversation,
  onWave,
}: {
  conversation: Conversation
  onWave: () => void
}) {
  return (
    <Empty className="flex-1">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <MessageCircleIcon />
        </EmptyMedia>
        <EmptyTitle>Write to {conversation.title.split(" ")[0]}</EmptyTitle>
        <EmptyDescription>
          Nothing here yet. The messages, photos and files you share show up in
          this chat.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" size="sm" onPress={onWave}>
          Send a wave 👋
        </Button>
      </EmptyContent>
    </Empty>
  )
}
