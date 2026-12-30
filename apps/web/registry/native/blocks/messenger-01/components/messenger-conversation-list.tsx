import * as React from "react"
import { BellOffIcon, SearchIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import Animated from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  type Conversation,
  formatListTime,
  getMessagePreview,
  getVisibleUnread,
  type Person,
  type TimeFormat,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import { MessengerConversationAvatar } from "@/registry/native/blocks/messenger-01/components/messenger-avatar"
import { MessengerNotDelivered } from "@/registry/native/blocks/messenger-01/components/messenger-controls"
import { FluidHoverList, useFluidRow } from "@/registry/native/lib/fluid-hover"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Badge } from "@/registry/native/ui/badge"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import { usePulse } from "@/registry/native/ui/skeleton"
import { Text, TextStyle } from "@/registry/native/ui/text"

type ListProps = {
  conversations: Conversation[]
  people: Person[]
  openId: string
  /** The open conversation isn't on screen: a phone is showing the list. */
  isAway: boolean
  /** Who is typing in each conversation. */
  typing: Record<string, string | undefined>
  query: string
  now: number
  timeFormat: TimeFormat
  /** A press opens it, which on a phone leaves the list. */
  onOpen: (id: string) => void
  onClearQuery: () => void
}

function findPerson(people: Person[], id: string) {
  return people.find((person) => person.id === id)
}

/** Who is typing, pulsing as the website's shimmer does. */
function Typing({ name }: { name: string }) {
  const pulse = usePulse()
  return (
    <Animated.View style={pulse} className="min-w-0 flex-1">
      <Text variant="sm" tone="muted" numberOfLines={1}>
        {name} is typing…
      </Text>
    </Animated.View>
  )
}

function ConversationRow({
  conversation,
  people,
  unreadCount,
  isSelected,
  typingName,
  now,
  timeFormat,
  onOpen,
}: {
  conversation: Conversation
  people: Person[]
  unreadCount: number
  isSelected: boolean
  typingName: string | undefined
  now: number
  timeFormat: TimeFormat
  onOpen: (id: string) => void
}) {
  const mutedIcon = parseNumber(useCSSVariable("--density-icon-14"), 14)
  const open = () => onOpen(conversation.id)
  const { rowProps } = useFluidRow({
    itemKey: conversation.id,
    onActivate: open,
  })
  const last = conversation.messages.at(-1)
  const members = conversation.memberIds.flatMap(
    (id) => findPerson(people, id) ?? []
  )
  const contact = conversation.kind === "direct" ? members[0] : undefined
  const hasUnread = unreadCount > 0
  const isFailed = last?.status === "failed"
  const isOnline = contact?.presence.kind === "online"
  const preview = last
    ? getMessagePreview(last, {
        isGroup: conversation.kind === "group",
        people,
      })
    : "No messages yet"
  const time = last ? formatListTime(last.sentAt, now, timeFormat) : undefined
  const status = typingName
    ? `${typingName} is typing`
    : isFailed
      ? "Not delivered"
      : preview
  // One stop for a screen reader, as the website's option reads.
  const label = [
    conversation.title,
    isOnline ? "online" : undefined,
    conversation.isMuted ? "muted" : undefined,
    time,
    status,
    hasUnread ? `${unreadCount} unread` : undefined,
  ]
    .filter(Boolean)
    .join(", ")

  return (
    <Item
      size="sm"
      render={
        <Pressable
          role="button"
          accessibilityLabel={label}
          accessibilityState={{ selected: isSelected }}
          {...rowProps}
          onPress={open}
        />
      }
      className="flex-nowrap gap-(--density-10) px-(--density-8)"
    >
      <ItemMedia>
        <MessengerConversationAvatar
          conversation={conversation}
          members={members}
          size="lg"
          showsPresence
        />
      </ItemMedia>
      <ItemContent className="min-w-0 gap-0">
        <View className="min-w-0 flex-row items-center gap-(--density-6)">
          <ItemTitle
            className={cn(
              "min-w-0 shrink",
              hasUnread ? "font-medium" : "font-normal"
            )}
          >
            {conversation.title}
          </ItemTitle>
          {conversation.isMuted ? (
            <TextStyle className="text-muted-foreground">
              <BellOffIcon size={mutedIcon} />
            </TextStyle>
          ) : null}
          {time ? (
            <Text
              variant="sm"
              tone={hasUnread && !conversation.isMuted ? "default" : "muted"}
              tabular
              className="ms-auto shrink-0"
            >
              {time}
            </Text>
          ) : null}
        </View>
        <View className="min-w-0 flex-row items-center gap-(--density-8)">
          {typingName ? (
            <Typing name={typingName} />
          ) : isFailed ? (
            <View className="min-w-0 flex-1">
              <MessengerNotDelivered />
            </View>
          ) : (
            <ItemDescription
              numberOfLines={1}
              className={cn("min-w-0 flex-1", hasUnread && "text-foreground")}
            >
              {preview}
            </ItemDescription>
          )}
          {hasUnread ? (
            <Badge
              variant="secondary"
              className={cn(
                "h-(--density-20) min-h-(--density-20) min-w-(--density-20) shrink-0 rounded-full px-(--density-6)",
                !conversation.isMuted && "bg-primary"
              )}
            >
              <Text
                tabular
                className={cn(
                  !conversation.isMuted && "text-primary-foreground"
                )}
              >
                {unreadCount}
              </Text>
            </Badge>
          ) : null}
        </View>
      </ItemContent>
    </Item>
  )
}

/** What a search that matches nothing says, with a way back. */
export function MessengerNoResults({
  title,
  description,
  onClearQuery,
}: {
  title: string
  description: string
  onClearQuery: () => void
}) {
  return (
    <Empty className="p-(--density-gap-24)">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchIcon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" size="sm" onPress={onClearQuery}>
          Clear search
        </Button>
      </EmptyContent>
    </Empty>
  )
}

/**
 * The conversations, pinned ones first. The open one is selected, and one
 * highlight glides to the row under a finger.
 */
export function MessengerConversationList({
  conversations,
  people,
  openId,
  isAway,
  typing,
  query,
  now,
  timeFormat,
  onOpen,
  onClearQuery,
}: ListProps) {
  const groups = (
    query.trim()
      ? [{ id: "results", label: "Results", items: conversations }]
      : [
          {
            id: "pinned",
            label: "Pinned",
            items: conversations.filter(({ isPinned }) => isPinned),
          },
          {
            id: "all",
            label: "All messages",
            items: conversations.filter(({ isPinned }) => !isPinned),
          },
        ]
  ).filter((group) => group.items.length > 0)

  if (conversations.length === 0) {
    return (
      <MessengerNoResults
        title="No conversations found"
        description={`Nothing matches “${query.trim()}”. Try a name or a word from the last message.`}
        onClearQuery={onClearQuery}
      />
    )
  }

  return (
    <FluidHoverList
      track="hold"
      selected={isAway ? undefined : openId}
      aria-label="Conversations"
      className="gap-(--density-12) px-(--density-8) pb-(--density-12)"
    >
      {groups.map((group) => (
        <View key={group.id} role="list" className="gap-px">
          <Text
            variant="sm"
            tone="muted"
            role="heading"
            className="px-(--density-8) pb-(--density-4)"
          >
            {group.label}
          </Text>
          {group.items.map((conversation) => {
            const typingId = typing[conversation.id]
            return (
              <ConversationRow
                key={conversation.id}
                conversation={conversation}
                people={people}
                unreadCount={getVisibleUnread(
                  conversation,
                  isAway ? null : openId
                )}
                isSelected={conversation.id === openId && !isAway}
                typingName={
                  typingId
                    ? findPerson(people, typingId)?.name.split(" ")[0]
                    : undefined
                }
                now={now}
                timeFormat={timeFormat}
                onOpen={onOpen}
              />
            )
          })}
        </View>
      ))}
    </FluidHoverList>
  )
}
