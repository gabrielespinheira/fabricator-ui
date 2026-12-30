import * as React from "react"
import { cn } from "cn"
import { Pressable, View } from "react-native"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  formatCount,
  type SocialMedia,
  type SocialPerson,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { getInitials } from "@/registry/bases/__base__/lib/avatar-model"
import { useAppShell } from "@/registry/native/ui/app-shell"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import { toast } from "@/registry/native/ui/sonner"
import { Text } from "@/registry/native/ui/text"
import { TextMotion } from "@/registry/native/ui/text-motion"

/** Where the sample's pictures are. Put your own site's address here. */
const MEDIA_ORIGIN = "https://fabricator.sharphaw.com"

/** A file's whole address: an app has no page for `/media/…` to start at. */
export function getMediaUrl(path: string) {
  return path.startsWith("/") ? `${MEDIA_ORIGIN}${path}` : path
}

/** A picture or video as the grid and its full-screen preview take it. */
export function toMediaFile({ alt, kind, poster, src }: SocialMedia) {
  return {
    name: alt,
    src: getMediaUrl(src),
    type: kind === "video" ? "video/mp4" : "image/jpeg",
    thumbnail: poster && getMediaUrl(poster),
  }
}

/** A short report of what just happened, with a way back or to it. */
export function notifySocial(
  message: string,
  action?: { label: string; onSelect: () => void }
) {
  toast(
    message,
    action && { action: { label: action.label, onPress: action.onSelect } }
  )
}

/** A phone's controls take a thumb's target. */
export function useIconSize() {
  const { size } = useAppShell()
  return size === "phone" ? "icon" : "icon-sm"
}

export function SocialAvatar({
  person,
  ...props
}: Omit<React.ComponentProps<typeof Avatar>, "children"> & {
  person: SocialPerson | undefined
}) {
  return (
    <Avatar {...props}>
      <AvatarImage
        source={person?.image ? { uri: getMediaUrl(person.image) } : undefined}
        alt=""
      />
      <AvatarFallback>{getInitials(person?.name ?? "")}</AvatarFallback>
    </Avatar>
  )
}

/** A count that plays its new number in when it changes, and not before. */
export function SocialCount({
  value,
  ...props
}: React.ComponentProps<typeof Text> & { value: number }) {
  const [first] = React.useState(value)
  const text = formatCount(value)
  if (value === first)
    return (
      <Text tabular {...props}>
        {text}
      </Text>
    )
  return (
    <TextMotion
      key={value}
      trigger="mount"
      by="text"
      className={cn("tabular-nums", props.className)}
    >
      {text}
    </TextMotion>
  )
}

export function SocialFollowButton({
  person,
  variant = "default",
}: {
  person: SocialPerson
  /** How it looks until it's pressed: quieter where there are several. */
  variant?: "default" | "secondary"
}) {
  const { library, meId, notify, toggle } = useSocialContext()
  if (person.id === meId) return null
  const isFollowing = library.following.includes(person.id)
  return (
    <Button
      size="sm"
      variant={isFollowing ? "outline" : variant}
      accessibilityState={{ selected: isFollowing }}
      accessibilityLabel={`${isFollowing ? "Following" : "Follow"} ${person.name}`}
      onPress={() => {
        toggle("following", person.id)
        if (isFollowing)
          notify(`You no longer follow ${person.name}`, {
            label: "Undo",
            onSelect: () => toggle("following", person.id),
          })
      }}
    >
      {isFollowing ? "Following" : "Follow"}
    </Button>
  )
}

export function SocialStats({ person }: { person: SocialPerson }) {
  const { library, meId } = useSocialContext()
  // The people you follow and theirs move with the button.
  const isMe = person.id === meId
  const following = isMe ? library.following.length : person.following
  const followers =
    person.followers + (library.following.includes(person.id) ? 1 : 0)
  return (
    <View className="flex-row gap-(--density-16)">
      {[
        { label: "Following", value: following },
        { label: "Followers", value: followers },
      ].map(({ label, value }) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${formatCount(value)} ${label}`}
          className="flex-row gap-(--density-4)"
        >
          <SocialCount value={value} variant="sm" weight="medium" />
          <Text variant="sm" tone="muted">
            {label}
          </Text>
        </View>
      ))}
    </View>
  )
}

/** Anything that stands for a person: pressing it opens their page. */
export function SocialPersonLink({
  person,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children" | "onPress"> & {
  person: SocialPerson | undefined
  children: React.ReactNode
}) {
  const { open } = useSocialContext()
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={person?.name}
      className={cn("active:opacity-70", className)}
      onPress={() => person && open({ kind: "profile", id: person.id })}
      {...props}
    />
  )
}
