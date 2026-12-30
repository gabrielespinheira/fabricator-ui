import * as React from "react"
import { HashIcon } from "@fabricator-ui/icons-react-native"
import { AppState } from "react-native"

import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import {
  PEOPLE,
  SAMPLE_NOW,
  SAMPLE_TIME_FORMAT,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  getContact,
  getFirstName,
  getTranscriptRows,
  getUnread,
  ME,
  type Room,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { TeamChatMessage } from "@/registry/native/blocks/team-chat-01/components/team-chat-message"
import { TeamChatAvatar } from "@/registry/native/blocks/team-chat-01/components/team-chat-people"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Marker, MarkerContent } from "@/registry/native/ui/marker"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
  useMessageScrollerVisibility,
} from "@/registry/native/ui/message-scroller"

/** Marks what's on screen as read, while the app has the person's eyes. */
function useReading(room: Room, visibleMessageIds: readonly string[]) {
  const { dispatch } = useTeamChatContext()
  const seenAt = room.messages.reduce(
    (latest, { id, sentAt }) =>
      visibleMessageIds.includes(id) ? Math.max(latest, sentAt) : latest,
    0
  )
  React.useEffect(() => {
    if (seenAt <= room.lastReadAt) return
    const read = () => {
      if (AppState.currentState === "active")
        dispatch({ type: "read", roomId: room.id, at: seenAt })
    }
    // Long enough to have been seen, not only scrolled past.
    const timer = setTimeout(read, 400)
    const subscription = AppState.addEventListener("change", read)
    return () => {
      clearTimeout(timer)
      subscription.remove()
    }
  }, [dispatch, room.id, room.lastReadAt, seenAt])
}

function TranscriptRows({ room }: { room: Room }) {
  const { state, target } = useTeamChatContext()
  const { scrollToEnd, scrollToMessage } = useMessageScroller()
  const { visibleMessageIds } = useMessageScrollerVisibility()
  const newFrom = state.newFrom[room.id]
  const rows = React.useMemo(
    () =>
      getTranscriptRows(room.messages, {
        now: SAMPLE_NOW,
        timeFormat: SAMPLE_TIME_FORMAT,
        newFrom,
      }),
    [room.messages, newFrom]
  )
  useReading(room, visibleMessageIds)

  // What I send is shown, wherever I had scrolled to.
  const last = room.messages.at(-1)
  const sentId = last?.authorId === ME ? last.id : undefined
  const shownId = React.useRef(sentId)
  React.useEffect(() => {
    if (!sentId || shownId.current === sentId) return
    shownId.current = sentId
    scrollToEnd()
  }, [sentId, scrollToEnd])

  // The room opens at its end, or at the New line when what's new is taller
  // than the screen. Opened from a list, it's at the message that was picked.
  const newRowId = rows.find(({ type }) => type === "new")?.id
  const [opensAt] = React.useState(newRowId)
  const hasRows = visibleMessageIds.length > 0
  const hasOpened = React.useRef(false)
  React.useEffect(() => {
    if (!hasRows || hasOpened.current) return
    hasOpened.current = true
    if (target) scrollToMessage(target.messageId, { align: "center" })
    // At the very top it's visible, and cut.
    else if (opensAt && visibleMessageIds.indexOf(opensAt) < 1)
      scrollToMessage(opensAt, {
        align: "start",
        behavior: "auto",
        // Clear of the fade under the header.
        scrollMargin: 24,
      })
  }, [hasRows, visibleMessageIds, target, opensAt, scrollToMessage])

  return (
    // The list is inverted, so its top padding is the space under the last
    // message and its bottom padding the space over the first.
    <MessageScrollerContent className="gap-0 pt-(--density-8) pb-(--density-gap-24)">
      {rows.map((row) => {
        if (row.type === "message")
          return (
            <MessageScrollerItem key={row.id} messageId={row.id}>
              <TeamChatMessage
                message={row.message}
                roomId={room.id}
                isFirst={row.isFirst}
                isHighlighted={
                  state.thread?.messageId === row.id ||
                  target?.messageId === row.id
                }
              />
            </MessageScrollerItem>
          )
        return (
          <MessageScrollerItem
            key={row.id}
            messageId={row.type === "new" ? row.id : undefined}
            className="px-(--density-16) pt-(--density-12)"
          >
            <Marker variant="separator">
              {row.type === "day" ? (
                <MarkerContent>{row.label}</MarkerContent>
              ) : (
                // What's below is what you missed.
                <MarkerContent className="font-medium text-primary-text">
                  New
                </MarkerContent>
              )}
            </Marker>
          </MessageScrollerItem>
        )
      })}
    </MessageScrollerContent>
  )
}

function EmptyRoom({ room }: { room: Room }) {
  const contact = getContact(room, PEOPLE)
  return (
    <Empty className="flex-1">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          {contact ? <TeamChatAvatar person={contact} /> : <HashIcon />}
        </EmptyMedia>
        <EmptyTitle>
          {contact
            ? `Write to ${getFirstName(contact)}`
            : `Nothing in #${room.name} yet`}
        </EmptyTitle>
        <EmptyDescription>
          {room.topic
            ? `${room.topic}. The first post is yours.`
            : "Messages here are between the two of you."}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

/**
 * A room, opened where you left off: at the New line when there's news, and at
 * its end otherwise. Reading takes the count down as the messages pass.
 */
export function TeamChatTranscript({ room }: { room: Room }) {
  if (room.messages.length === 0) return <EmptyRoom room={room} />
  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="end">
      <MessageScroller className="min-h-0 flex-1">
        <MessageScrollerViewport aria-label={`Messages in ${room.name}`}>
          <TranscriptRows room={room} />
        </MessageScrollerViewport>
        <MessageScrollerButton unreadCount={getUnread(room).length} />
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
