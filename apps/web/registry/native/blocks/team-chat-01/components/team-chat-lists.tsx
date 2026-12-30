import * as React from "react"
import {
  BellIcon,
  BookmarkIcon,
  MessagesSquareIcon,
} from "@fabricator-ui/icons-react-native"
import { Emoji } from "@fabricator-ui/icons-react-native/emoji"
import { cn } from "cn"
import { Pressable, View } from "react-native"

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
  toPlainText,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { TeamChatAvatar } from "@/registry/native/blocks/team-chat-01/components/team-chat-people"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Text } from "@/registry/native/ui/text"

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
  title: string
  text: string
  at: number
  badge?: number
  isNew?: boolean
  isSelected?: boolean
  onOpen: () => void
}) {
  const time = formatListTime(at, SAMPLE_NOW, SAMPLE_TIME_FORMAT)
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${isNew ? "New: " : ""}${title}, ${text}, ${time}`}
      accessibilityState={{ selected: isSelected }}
      onPress={onOpen}
      className={cn(
        "flex-row items-start gap-(--density-12) rounded-(--radius-control) p-(--density-12) active:bg-hover",
        isSelected && "bg-active"
      )}
    >
      {face}
      <View className="min-w-0 flex-1">
        <View className="flex-row items-baseline gap-(--density-8)">
          <Text
            weight={isNew ? "semibold" : "medium"}
            numberOfLines={1}
            className="min-w-0 flex-1"
          >
            {title}
          </Text>
          <Text variant="xs" tone="muted" className="shrink-0">
            {time}
          </Text>
        </View>
        <View className="flex-row items-start gap-(--density-8)">
          <Text
            variant="sm"
            tone={isNew ? "default" : "muted"}
            numberOfLines={2}
            className="min-w-0 flex-1"
          >
            {text}
          </Text>
          {badge > 0 ? (
            <View className="mt-0.5 min-w-(--density-20) shrink-0 items-center rounded-full bg-primary px-(--density-6)">
              <Text
                variant="xs"
                weight="medium"
                className="text-primary-foreground"
              >
                {String(badge)}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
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
    <View
      role="list"
      aria-label={label}
      className="gap-(--density-2) p-(--density-4)"
    >
      {children}
    </View>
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
      <EmptyList icon={<MessagesSquareIcon />} title="No threads yet">
        Threads you start, answer in or are named in come here.
      </EmptyList>
    )
  return (
    <List label="Threads">
      {threads.map(({ room, message }) => {
        const summary = getThreadSummary(message)
        const last = message.replies?.at(-1)
        if (!summary || !last) return null
        const author = getPerson(PEOPLE, last.authorId)
        return (
          <ListRow
            key={message.id}
            face={<TeamChatAvatar person={author} />}
            title={toPlainText(message, PEOPLE)}
            text={`${getRoomName(room)} · ${author.name}: ${toPlainText(last, PEOPLE)}`}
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
      <EmptyList icon={<BellIcon />} title="Nothing new">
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
              <View className="shrink-0">
                <TeamChatAvatar person={getPerson(PEOPLE, first ?? ME)} />
                {item.emoji ? (
                  <View className="absolute -end-1 -bottom-1">
                    <Emoji emoji={item.emoji} size={16} aria-hidden />
                  </View>
                ) : null}
              </View>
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
      <EmptyList icon={<BookmarkIcon />} title="Nothing saved">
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

/** A phone's Messages tab: people, with the last thing said. */
export function TeamChatDirects() {
  const { state, openRoom } = useTeamChatContext()
  const rooms = state.rooms
    .filter(({ kind }) => kind === "direct")
    .sort(
      (a, b) =>
        (b.messages.at(-1)?.sentAt ?? 0) - (a.messages.at(-1)?.sentAt ?? 0)
    )
  return (
    <List label="Direct messages">
      {rooms.map((room) => {
        const contact = getContact(room, PEOPLE)
        const last = room.messages.at(-1)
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
