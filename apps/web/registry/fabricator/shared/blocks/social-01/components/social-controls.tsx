"use client"

import * as React from "react"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  formatCount,
  type SocialPerson,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { getInitials } from "@/registry/bases/__base__/lib/avatar-model"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/registry/bases/__base__/ui/avatar"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/registry/bases/__base__/ui/hover-card"
import { TextMotion } from "@/registry/bases/__base__/ui/text-motion"
import { toast } from "@/registry/bases/__base__/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

/** A short report of what just happened, with a way back or to it. */
export function notifySocial(
  message: string,
  action?: { label: string; onSelect: () => void }
) {
  const id = toast.add({
    title: message,
    actionProps: action && {
      children: action.label,
      onClick: () => {
        action.onSelect()
        toast.close(id)
      },
    },
  })
}

/** An icon button named by a tooltip. */
export function SocialIconButton({
  label,
  isPressed,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "aria-label"> & {
  label: string
  isPressed?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-pressed={isPressed}
            {...props}
          />
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export function SocialAvatar({
  person,
  ...props
}: Omit<React.ComponentProps<typeof Avatar>, "children"> & {
  person: SocialPerson | undefined
}) {
  return (
    // Always beside the name, or in a button that says it.
    <Avatar aria-hidden {...props}>
      <AvatarImage src={person?.image} alt="" />
      <AvatarFallback>{getInitials(person?.name ?? "")}</AvatarFallback>
    </Avatar>
  )
}

/** A count that plays its new number in when it changes, and not before. */
export function SocialCount({ value }: { value: number }) {
  const [first] = React.useState(value)
  const text = formatCount(value)
  return (
    <span className="tabular-nums">
      {value === first ? (
        text
      ) : (
        <TextMotion key={value} trigger="mount" by="text">
          {text}
        </TextMotion>
      )}
    </span>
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
      aria-pressed={isFollowing}
      aria-label={`Follow ${person.name}`}
      onClick={() => {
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
    <dl className="flex gap-(--density-16) type-sm text-muted-foreground">
      {[
        { label: "Following", value: following },
        { label: "Followers", value: followers },
      ].map(({ label, value }) => (
        <div key={label} className="flex flex-row-reverse gap-(--density-4)">
          <dt>{label}</dt>
          <dd className="font-medium text-foreground">
            <SocialCount value={value} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * Anything that stands for a person: pressing it opens their page, and
 * resting on it shows who they are.
 */
export function SocialPersonLink({
  person,
  children,
  className,
  ...props
}: React.ComponentProps<"button"> & { person: SocialPerson | undefined }) {
  const { open } = useSocialContext()
  if (!person) return children
  return (
    <HoverCard>
      <HoverCardTrigger
        delay={500}
        render={
          <button
            type="button"
            className={className}
            {...props}
            onClick={() => open({ kind: "profile", id: person.id })}
          />
        }
      >
        {children}
      </HoverCardTrigger>
      <HoverCardContent
        align="start"
        className="flex w-72 flex-col gap-(--density-12) p-(--density-16)"
      >
        <div className="flex items-start justify-between gap-(--density-12)">
          <SocialAvatar person={person} size="lg" />
          <SocialFollowButton person={person} />
        </div>
        <div className="flex min-w-0 flex-col">
          <span className="truncate type-base font-medium">{person.name}</span>
          <span className="truncate type-sm text-muted-foreground">
            @{person.handle}
          </span>
        </div>
        <p className="type-sm">{person.about}</p>
        <SocialStats person={person} />
      </HoverCardContent>
    </HoverCard>
  )
}
