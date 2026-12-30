"use client"

import * as React from "react"
import { Emoji } from "@fabricator-ui/icons/emoji"
import { cn } from "cn"

import {
  NotifyIcon,
  SaveIcon,
  ThreadIcon,
} from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-icons"
import { TeamChatAvatar } from "@/registry/bases/__base__/blocks/team-chat-01/components/team-chat-people"
import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import {
  PEOPLE,
  SAMPLE_NOW,
  SAMPLE_TIME_FORMAT,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  ACTIVITY_VERBS,
  describePeople,
  formatListTime,
  getActivity,
  getBadge,
  getContact,
  getPerson,
  getRoomName,
  getSaved,
  getThreads,
  getThreadSummary,
  getUnread,
  ME,
  type Room,
  type TeamMessage,
  toPlainText,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"

/** Two lines, a face and a time: every list's row. */
function ListRow({
  face,
  title,
  text,
  at,
  badge = 0,
  isNew = false,
  isSelected = false,
  onOpen,
}: {
  face: React.ReactNode
  title: React.ReactNode
  text: string
  at: number
  badge?: number
  isNew?: boolean
  isSelected?: boolean
  onOpen: () => void
}) {
  return (
    <li>
      <button
        type="button"
        aria-current={isSelected || undefined}
        onClick={onOpen}
        className="flex w-full items-start gap-(--density-12) rounded-(--radius-control) p-(--density-12) text-start transition-colors duration-feedback outline-none hover:bg-hover focus-visible:ring-1 focus-visible:ring-ring aria-current:bg-active"
      >
        {face}
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-(--density-8)">
            <span
              className={cn(
                "min-w-0 flex-1 truncate type-base",
                isNew ? "font-semibold" : "font-medium"
              )}
            >
              {isNew && <span className="sr-only">New: </span>}
              {title}
            </span>
            <span className="shrink-0 type-xs text-muted-foreground tabular-nums">
              {formatListTime(at, SAMPLE_NOW, SAMPLE_TIME_FORMAT)}
            </span>
          </span>
          <span className="flex items-start gap-(--density-8)">
            <span
              className={cn(
                "line-clamp-2 min-w-0 flex-1 type-sm",
                !isNew && "text-muted-foreground"
              )}
            >
              {text}
            </span>
            {badge > 0 && (
              <span className="mt-0.5 min-w-(--density-20) shrink-0 rounded-full bg-primary px-(--density-6) text-center type-xs font-medium text-primary-foreground tabular-nums">
                {badge}
                <span className="sr-only"> new</span>
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  )
}

function List({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <ul
      aria-label={label}
      className="flex w-full flex-col gap-(--density-2) p-(--density-4)"
    >
      {children}
    </ul>
  )
}

function EmptyList({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode
  title: string
  children: string
}) {
  return (
    <Empty className="flex-1">
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

/** The threads you're in, the last answered first. */
export function TeamChatThreads() {
  const { state, openThread } = useTeamChatContext()
  const threads = getThreads(state.rooms)
  if (threads.length === 0)
    return (
      <EmptyList icon={<ThreadIcon />} title="No threads yet">
        Threads you start, answer in or are named in come here.
      </EmptyList>
    )
  return (
    <List label="Threads">
      {threads.map(({ room, message }) => {
        const summary = getThreadSummary(message)
        const last = message.replies?.at(-1)
        if (!summary || !last) return null
        return (
          <ListRow
            key={message.id}
            face={<TeamChatAvatar person={getPerson(PEOPLE, last.authorId)} />}
            title={toPlainText(message, PEOPLE)}
            text={`${getRoomName(room)} · ${getPerson(PEOPLE, last.authorId).name}: ${toPlainText(last, PEOPLE)}`}
            at={summary.lastAt}
            badge={summary.newCount}
            isNew={summary.newCount > 0}
            isSelected={state.thread?.messageId === message.id}
            onOpen={() =>
              openThread({ roomId: room.id, messageId: message.id })
            }
          />
        )
      })}
    </List>
  )
}

/** Mentions, answers and reactions: what happened to you, in one place. */
export function TeamChatActivity() {
  const { state, openMessage } = useTeamChatContext()
  // Opening the list reads it. What was new until then stays marked.
  const readAt = state.activityNewFrom
  const activity = getActivity(state.rooms)
  if (activity.length === 0)
    return (
      <EmptyList icon={<NotifyIcon />} title="Nothing new">
        Mentions, answers to you and reactions come here.
      </EmptyList>
    )
  return (
    <List label="Activity">
      {activity.map((item) => {
        const [first] = item.personIds
        return (
          <ListRow
            key={item.id}
            face={
              <span className="relative shrink-0">
                <TeamChatAvatar person={getPerson(PEOPLE, first ?? ME)} />
                {item.emoji && (
                  <Emoji
                    aria-hidden
                    emoji={item.emoji}
                    size={16}
                    className="absolute -end-1 -bottom-1"
                  />
                )}
              </span>
            }
            title={`${describePeople(item.personIds, PEOPLE)} ${ACTIVITY_VERBS[item.kind]}`}
            text={`${getRoomName(item.room)} · ${toPlainText(item.message, PEOPLE)}`}
            at={item.at}
            isNew={item.at > readAt}
            isSelected={
              item.message !== item.root &&
              state.thread?.messageId === item.root.id
            }
            onOpen={() => openMessage(item)}
          />
        )
      })}
    </List>
  )
}

/** What you put aside, until you take it off. */
export function TeamChatSaved() {
  const { state, openMessage } = useTeamChatContext()
  const saved = getSaved(state.rooms, state.savedIds)
  if (saved.length === 0)
    return (
      <EmptyList icon={<SaveIcon />} title="Nothing saved">
        Save a message from its menu to come back to it here.
      </EmptyList>
    )
  return (
    <List label="Saved">
      {saved.map((entry) => {
        const { room, message } = entry
        const author = getPerson(PEOPLE, message.authorId)
        return (
          <ListRow
            key={message.id}
            face={<TeamChatAvatar person={author} />}
            title={author.name}
            text={`${getRoomName(room)} · ${toPlainText(message, PEOPLE)}`}
            at={message.sentAt}
            onOpen={() => openMessage(entry)}
          />
        )
      })}
    </List>
  )
}

const getLast = (room: Room): TeamMessage | undefined => room.messages.at(-1)

/** A phone's Messages tab: people, with the last thing said. */
export function TeamChatDirects() {
  const { state, openRoom } = useTeamChatContext()
  const rooms = state.rooms
    .filter(({ kind }) => kind === "direct")
    .sort((a, b) => (getLast(b)?.sentAt ?? 0) - (getLast(a)?.sentAt ?? 0))
  return (
    <List label="Direct messages">
      {rooms.map((room) => {
        const contact = getContact(room, PEOPLE)
        const last = getLast(room)
        if (!contact) return null
        return (
          <ListRow
            key={room.id}
            face={<TeamChatAvatar person={contact} showsPresence />}
            title={contact.name}
            text={
              last
                ? `${last.authorId === ME ? "You: " : ""}${toPlainText(last, PEOPLE)}`
                : "No messages yet"
            }
            at={last?.sentAt ?? SAMPLE_NOW}
            badge={getBadge(room)}
            isNew={getUnread(room).length > 0}
            onOpen={() => openRoom(room.id)}
          />
        )
      })}
    </List>
  )
}
