import * as React from "react"
import { Emoji } from "@fabricator-ui/icons-react-native/emoji"
import { cn } from "cn"
import { View } from "react-native"

import { useTeamChatContext } from "@/registry/bases/__base__/blocks/team-chat-01/hooks/use-team-chat-screen"
import {
  PEOPLE,
  SAMPLE_NOW,
  SAMPLE_TIME_FORMAT,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-data"
import {
  formatLocalTime,
  getFirstName,
  type Person,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"
import { Avatar, AvatarBadge } from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Text } from "@/registry/native/ui/text"

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("")

/** A person's picture or initials, with a dot while they're active. */
export function TeamChatAvatar({
  person,
  size = "default",
  showsPresence = false,
  className,
}: {
  person: Person
  size?: "sm" | "default" | "lg"
  showsPresence?: boolean
  className?: string
}) {
  return (
    // Keyed by the picture: the native Avatar keeps a loaded picture's state
    // when its src goes away, which would hide the next one's initials.
    <Avatar
      key={person.avatar ?? person.id}
      size={size}
      src={person.avatar}
      alt=""
      fallback={getInitials(person.name)}
      className={className}
    >
      {showsPresence && person.isActive ? (
        <AvatarBadge
          role="img"
          aria-label="Active"
          className="border-app-shell-panel bg-success-mark"
        />
      ) : null}
    </Avatar>
  )
}

/** Who someone is, from a tap on their picture, and a way to write to them. */
export function TeamChatProfile({ person }: { person: Person }) {
  const { state, openRoom } = useTeamChatContext()
  const [isOpen, setIsOpen] = React.useState(false)
  const room = state.rooms.find(
    ({ kind, memberIds }) => kind === "direct" && memberIds[0] === person.id
  )
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        accessibilityLabel={`About ${person.name}`}
        hitSlop={8}
        className="mt-0.5 shrink-0"
      >
        <TeamChatAvatar person={person} />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 gap-(--density-12)">
        <View className="flex-row items-center gap-(--density-12)">
          <TeamChatAvatar person={person} size="lg" />
          <View className="min-w-0 flex-1">
            <Text weight="semibold" numberOfLines={1}>
              {person.name}
            </Text>
            <Text variant="sm" tone="muted" numberOfLines={1}>
              {person.title}
            </Text>
          </View>
        </View>
        <View className="gap-(--density-4)">
          {person.status ? (
            <View className="flex-row items-center gap-(--density-6)">
              <Emoji emoji={person.status.emoji} size={16} aria-hidden />
              <Text variant="sm" tone="muted">
                {person.status.text}
              </Text>
            </View>
          ) : null}
          <Text variant="sm" tone="muted">
            {formatLocalTime(person, SAMPLE_NOW, SAMPLE_TIME_FORMAT)}
          </Text>
        </View>
        {room ? (
          <Button
            size="sm"
            variant="outline"
            onPress={() => {
              setIsOpen(false)
              openRoom(room.id)
            }}
          >
            {`Message ${getFirstName(person)}`}
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}

/** Up to four faces. */
export function TeamChatFaces({ personIds }: { personIds: readonly string[] }) {
  const people = personIds.flatMap(
    (id) => PEOPLE.find((person) => person.id === id) ?? []
  )
  return (
    <View aria-hidden className="shrink-0 flex-row">
      {people.slice(0, 4).map((person, index) => (
        <TeamChatAvatar
          key={person.id}
          person={person}
          size="sm"
          className={cn(index > 0 && "-ms-(--density-4)")}
        />
      ))}
    </View>
  )
}
