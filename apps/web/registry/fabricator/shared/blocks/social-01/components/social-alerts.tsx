"use client"

import * as React from "react"
import { cn } from "cn"

import { SocialAvatar } from "@/registry/bases/__base__/blocks/social-01/components/social-controls"
import { socialIcons } from "@/registry/bases/__base__/blocks/social-01/components/social-icons"
import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  ALERT_WORDS,
  formatAgo,
  formatPeople,
  type SocialAlert,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { AvatarGroup } from "@/registry/bases/__base__/ui/avatar"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"

const MARKS: Record<
  SocialAlert["kind"],
  { icon: React.ReactNode; className: string }
> = {
  like: {
    icon: socialIcons.like,
    className: "text-destructive-text [&_svg]:fill-current",
  },
  repost: { icon: socialIcons.repost, className: "text-success-text" },
  follow: { icon: socialIcons.profile, className: "text-primary-text" },
  reply: { icon: socialIcons.reply, className: "text-primary-text" },
}

/** What happened to your posts while you were away. */
export function SocialAlerts() {
  const { alerts, getPerson, getPost, newAlertsFrom, now, open } =
    useSocialContext()
  if (alerts.length === 0)
    return (
      <Empty className="py-(--density-gap-64)">
        <EmptyHeader>
          <EmptyTitle>Nothing yet</EmptyTitle>
          <EmptyDescription>
            Replies, likes and new followers show up here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  return (
    <ul>
      {alerts.map(({ id, kind, at, personIds, others, postId }) => {
        const people = personIds.flatMap((person) => getPerson(person) ?? [])
        const post = getPost(postId)
        const isNew = at > newAlertsFrom
        const [first] = people
        return (
          <li key={id} className="border-b">
            <button
              type="button"
              className="flex w-full gap-(--density-12) px-(--density-16) py-(--density-14) text-start transition-colors duration-feedback outline-none hover:bg-hover/50 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset"
              onClick={() => {
                if (post) open({ kind: "post", id: post.id })
                else if (first) open({ kind: "profile", id: first.id })
              }}
            >
              <span
                className={cn(
                  "flex h-(--density-32) w-(--density-32) shrink-0 items-center justify-center [&_svg]:size-(--density-icon-20)",
                  MARKS[kind].className
                )}
              >
                {MARKS[kind].icon}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-(--density-6)">
                <span className="flex items-center justify-between gap-(--density-12)">
                  <AvatarGroup aria-hidden className="pointer-events-none">
                    {people.map((person) => (
                      <SocialAvatar key={person.id} person={person} />
                    ))}
                  </AvatarGroup>
                  <span className="flex shrink-0 items-center gap-(--density-8) type-sm text-muted-foreground">
                    {formatAgo(at, now)}
                    {isNew && (
                      <span
                        role="img"
                        aria-label="New"
                        className="size-2 rounded-full bg-primary-mark"
                      />
                    )}
                  </span>
                </span>
                <span className="type-base">
                  <span className="font-medium wrap-break-word">
                    {formatPeople(
                      people.map(({ name }) => name),
                      others
                    )}
                  </span>{" "}
                  {ALERT_WORDS[kind]}
                </span>
                {post && (
                  <span className="line-clamp-2 type-base wrap-break-word text-muted-foreground">
                    {post.text}
                  </span>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
