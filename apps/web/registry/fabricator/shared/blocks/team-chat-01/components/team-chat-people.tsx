"use client"

import * as React from "react"
import { Emoji } from "@fabricator-ui/icons/emoji"
import { cn } from "cn"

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
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarImage,
} from "@/registry/bases/__base__/ui/avatar"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/registry/bases/__base__/ui/hover-card"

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
    <Avatar size={size} className={className}>
      {person.avatar && <AvatarImage src={person.avatar} alt="" />}
      <AvatarFallback>{getInitials(person.name)}</AvatarFallback>
      {showsPresence && person.isActive && (
        <AvatarBadge
          role="img"
          aria-label="Active"
          className="bg-success-mark"
        />
      )}
    </Avatar>
  )
}

/** Who someone is, over their name or picture: a glance, and a way to write. */
export function TeamChatProfile({
  person,
  children,
  className,
}: {
  person: Person
  children: React.ReactNode
  className?: string
}) {
  const { state, openRoom } = useTeamChatContext()
  const room = state.rooms.find(
    ({ kind, memberIds }) => kind === "direct" && memberIds[0] === person.id
  )
  const details = [
    person.title,
    formatLocalTime(person, SAMPLE_NOW, SAMPLE_TIME_FORMAT),
  ]
  return (
    <HoverCard>
      <HoverCardTrigger
        render={
          <button
            type="button"
            className={cn(
              "rounded-(--radius-mark) outline-none focus-visible:ring-1 focus-visible:ring-ring",
              className
            )}
          />
        }
      >
        {children}
      </HoverCardTrigger>
      <HoverCardContent
        align="start"
        className="flex w-72 flex-col gap-(--density-12) p-(--density-16)"
      >
        <div className="flex items-center gap-(--density-12)">
          <TeamChatAvatar person={person} size="lg" showsPresence />
          <div className="min-w-0">
            <div className="truncate font-semibold">{person.name}</div>
            <div className="truncate type-sm text-muted-foreground">
              {details[0]}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-(--density-4) type-sm text-muted-foreground">
          {person.status && (
            <div className="flex items-center gap-(--density-6)">
              <Emoji aria-hidden emoji={person.status.emoji} size={16} />
              {person.status.text}
            </div>
          )}
          <div>{details[1]}</div>
        </div>
        {room && (
          <Button size="sm" variant="outline" onClick={() => openRoom(room.id)}>
            Message {getFirstName(person)}
          </Button>
        )}
      </HoverCardContent>
    </HoverCard>
  )
}

/** Up to four faces, then how many more. */
export function TeamChatFaces({
  personIds,
  size = "sm",
}: {
  personIds: readonly string[]
  size?: "sm" | "default"
}) {
  const people = personIds.flatMap(
    (id) => PEOPLE.find((person) => person.id === id) ?? []
  )
  return (
    <span className="flex shrink-0 -space-x-(--density-4)">
      {people.slice(0, 4).map((person) => (
        <TeamChatAvatar
          key={person.id}
          person={person}
          size={size}
          className="ring-2 ring-background"
        />
      ))}
    </span>
  )
}
