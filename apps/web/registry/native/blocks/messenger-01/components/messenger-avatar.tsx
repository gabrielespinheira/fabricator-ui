import * as React from "react"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  type Conversation,
  type Person,
} from "@/registry/bases/__base__/blocks/messenger-01/lib/messenger-model"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Avatar, AvatarBadge } from "@/registry/native/ui/avatar"

// The website cuts the dot's ring and the group's overlap out of the picture
// with a mask. React Native has none, so a ring in the surface's colour
// draws the same gap: the panel's, which a list row and the details share.

/** How much of a group avatar each of its two faces takes, as on the website. */
const FACE_SCALE = 0.68

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("")
}

/** A group without a picture of its own: two of the people in it. */
export function MessengerGroupAvatar({
  members,
  size = "default",
}: {
  members: Person[]
  size?: "default" | "lg"
}) {
  const [front, back] = members
  const [box, gap] = useCSSVariable([
    size === "lg" ? "--density-40" : "--density-32",
    "--density-2",
  ])
  const side = parseNumber(box, size === "lg" ? 40 : 32)
  const ring = parseNumber(gap, 2)
  const face = Math.round(side * FACE_SCALE)
  const faceStyle = { width: face, height: face }
  return (
    <View
      aria-hidden
      className="relative shrink-0"
      style={{ width: side, height: side }}
    >
      {back ? (
        <Avatar
          size="sm"
          src={back.avatar}
          alt=""
          fallback={getInitials(back.name)}
          className="absolute start-0 top-0"
          style={faceStyle}
        />
      ) : null}
      {front ? (
        <>
          <View
            className="bg-app-shell-panel absolute rounded-full"
            style={{
              end: -ring,
              bottom: -ring,
              width: face + ring * 2,
              height: face + ring * 2,
            }}
          />
          <Avatar
            size="sm"
            src={front.avatar}
            alt=""
            fallback={getInitials(front.name)}
            className="absolute end-0 bottom-0"
            style={faceStyle}
          />
        </>
      ) : null}
    </View>
  )
}

/**
 * A person or a group: their picture, or initials, and a dot while online.
 * Pictures here sit beside the name they show, so they read as decoration.
 */
export function MessengerAvatar({
  name,
  src,
  isOnline = false,
  size = "default",
}: {
  name: string
  src?: string
  isOnline?: boolean
  size?: "sm" | "default" | "lg"
}) {
  return (
    // Keyed by the picture: the native Avatar keeps a loaded picture's state
    // when its src goes away, which would hide the initials of the next one.
    <Avatar
      key={src ?? "initials"}
      size={size}
      src={src}
      alt=""
      fallback={getInitials(name)}
    >
      {isOnline ? (
        <AvatarBadge
          role="img"
          aria-label="Online"
          className="border-app-shell-panel bg-success-mark"
        />
      ) : null}
    </Avatar>
  )
}

/** Who a conversation is with. */
export function MessengerConversationAvatar({
  conversation,
  members,
  size,
  showsPresence = false,
}: {
  conversation: Conversation
  members: Person[]
  size?: "default" | "lg"
  showsPresence?: boolean
}) {
  const contact = conversation.kind === "direct" ? members[0] : undefined
  const src = conversation.avatar ?? contact?.avatar
  if (!contact && !src)
    return <MessengerGroupAvatar members={members} size={size} />
  return (
    <MessengerAvatar
      name={conversation.title}
      src={src}
      isOnline={showsPresence && contact?.presence.kind === "online"}
      size={size}
    />
  )
}
