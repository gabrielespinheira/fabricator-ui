"use client"

import * as React from "react"

import { ChannelIcon } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-icons"
import { TeamChatMessage } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-message"
import { SHOWS_ACTIONS } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-message-actions"
import { TeamChatAvatar } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-people"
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
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import { Marker, MarkerContent } from "@/registry/bases/__base__/ui/marker"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
  useMessageScrollerVisibility,
} from "@/registry/bases/__base__/ui/message-scroller"

/** Marks what's on screen as read, while the window has the person's eyes. */
function useReading(room: Room) {
  const { dispatch } = useTeamChatContext()
  const { visibleMessageIds } = useMessageScrollerVisibility()
  const seenAt = room.messages.reduce(
    (latest, { id, sentAt }) =>
      visibleMessageIds.includes(id) ? Math.max(latest, sentAt) : latest,
    0
  )
  React.useEffect(() => {
    if (seenAt <= room.lastReadAt) return
    const read = () => {
      if (document.visibilityState === "visible")
        dispatch({ type: "read", roomId: room.id, at: seenAt })
    }
    // Long enough to have been seen, not only scrolled past.
    const timer = window.setTimeout(read, 400)
    document.addEventListener("visibilitychange", read)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener("visibilitychange", read)
    }
  }, [dispatch, room.id, room.lastReadAt, seenAt])
}

function TranscriptRows({ room }: { room: Room }) {
  const { state, target } = useTeamChatContext()
  const { scrollToEnd, scrollToMessage } = useMessageScroller()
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
  useReading(room)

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
  const newRef = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    const viewport = newRef.current?.closest(
      '[data-slot="message-scroller-viewport"]'
    )
    const go = () => {
      if (target) return scrollToMessage(target.messageId, { align: "center" })
      if (!opensAt || !newRef.current || !viewport) return
      const top = newRef.current.getBoundingClientRect().top
      if (top < viewport.getBoundingClientRect().top)
        scrollToMessage(opensAt, { align: "start", behavior: "auto" })
    }
    // After the scroller has placed the rows, still before they paint.
    queueMicrotask(go)
  }, [target, opensAt, scrollToMessage])

  return (
    <MessageScrollerContent className="gap-0 pt-(--density-gap-24) pb-(--density-8)">
      {rows.map((row) => {
        if (row.type === "message")
          return (
            <MessageScrollerItem
              key={row.id}
              messageId={row.id}
              className={SHOWS_ACTIONS}
            >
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
        return row.type === "day" ? (
          <MessageScrollerItem
            key={row.id}
            className="px-(--density-16) pt-(--density-12)"
          >
            <Marker variant="separator">
              <MarkerContent>{row.label}</MarkerContent>
            </Marker>
          </MessageScrollerItem>
        ) : (
          // What's below is what you missed.
          <MessageScrollerItem
            key={row.id}
            messageId={row.id}
            className="px-(--density-16) pt-(--density-8)"
          >
            <Marker
              ref={newRef}
              variant="separator"
              className="text-primary-text [--border:color-mix(in_oklab,var(--primary-mark),transparent_45%)]"
            >
              <MarkerContent className="font-medium">New</MarkerContent>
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
          {contact ? <TeamChatAvatar person={contact} /> : <ChannelIcon />}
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
