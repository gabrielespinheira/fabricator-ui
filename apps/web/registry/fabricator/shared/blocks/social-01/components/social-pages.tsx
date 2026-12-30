"use client"

import * as React from "react"

import { SocialComposer } from "@/registry/bases/__base__/blocks/social-01/components/social-composer"
import {
  SocialAvatar,
  SocialFollowButton,
  SocialPersonLink,
  SocialStats,
} from "@/registry/bases/__base__/blocks/social-01/components/social-controls"
import { SocialSuggestions } from "@/registry/bases/__base__/blocks/social-01/components/social-explore"
import { SocialFeed } from "@/registry/bases/__base__/blocks/social-01/components/social-feed"
import { socialIcons } from "@/registry/bases/__base__/blocks/social-01/components/social-icons"
import {
  SocialPostActions,
  SocialPostBody,
  SocialPostMenu,
  SocialPostRow,
  SocialPostText,
} from "@/registry/bases/__base__/blocks/social-01/components/social-post"
import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  getProfilePosts,
  getThread,
  type SocialPerson,
  type SocialProfileTab,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import { Tabs, TabsList, TabsTrigger } from "@/registry/bases/__base__/ui/tabs"

/** What's new. It never moves on its own. */
export function SocialHome({ isPhone }: { isPhone: boolean }) {
  const { feed, tab } = useSocialContext()
  return (
    <SocialFeed
      key={tab}
      placeKey={`home:${tab}`}
      label={tab === "following" ? "Following" : "For you"}
      posts={feed}
      hasMore={feed.length > 0}
      empty={
        <Empty className="py-(--density-gap-48)">
          <EmptyHeader>
            <EmptyTitle>Nobody here yet</EmptyTitle>
            <EmptyDescription>
              Follow a few people and their posts show up here, newest first.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <SocialSuggestions />
          </EmptyContent>
        </Empty>
      }
    >
      {!isPhone && (
        <div className="border-b px-(--density-16) pt-(--density-4) pb-(--density-16)">
          <SocialComposer target={{}} placeholder="What’s happening?" />
        </div>
      )}
    </SocialFeed>
  )
}

const FULL_DATE = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
})

/** One post, with what it answers above it and what answers it below. */
export function SocialThread({ id, viewKey }: { id: string; viewKey: string }) {
  const { getPerson, places, posts, show } = useSocialContext()
  const { post, above, replies } = getThread(posts, id)
  const mainRef = React.useRef<HTMLElement>(null)
  const author = getPerson(post?.authorId)

  // An answer opens on itself, with what it answers a scroll away.
  const [isReturning] = React.useState(() => places.has(viewKey))
  React.useLayoutEffect(() => {
    const main = mainRef.current
    const scroller = main?.closest("[data-slot=app-shell-content]")
    if (!main || !scroller || isReturning) return
    scroller.scrollTop +=
      main.getBoundingClientRect().top - scroller.getBoundingClientRect().top
  }, [isReturning])

  if (!post)
    return (
      <Empty className="py-(--density-gap-64)">
        <EmptyHeader>
          <EmptyTitle>This post isn’t here any more</EmptyTitle>
          <EmptyDescription>Its author deleted it.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onClick={() => show({ kind: "home" })}>
            Go home
          </Button>
        </EmptyContent>
      </Empty>
    )
  return (
    <SocialFeed
      placeKey={viewKey}
      label="Replies"
      posts={replies}
      empty={
        <p className="px-(--density-16) py-(--density-gap-32) text-center type-base text-muted-foreground">
          No replies yet. Yours would be the first.
        </p>
      }
    >
      {above.map((entry) => (
        <SocialPostRow key={entry.id} post={entry} hasLine />
      ))}
      <article
        ref={mainRef}
        tabIndex={0}
        data-post={post.id}
        aria-label={`Post by ${author?.name}`}
        className="flex flex-col gap-(--density-14) px-(--density-16) pt-(--density-16) pb-(--density-8) outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <div className="flex items-center gap-(--density-12)">
          <SocialPersonLink
            person={author}
            className="flex min-w-0 items-center gap-(--density-12) rounded-(--radius-control) text-start outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <SocialAvatar person={author} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate type-base font-medium">
                {author?.name}
              </span>
              <span className="truncate type-sm text-muted-foreground">
                @{author?.handle}
              </span>
            </span>
          </SocialPersonLink>
          <SocialPostMenu post={post} className="ms-auto" />
        </div>
        <p className="type-lg leading-normal wrap-break-word whitespace-pre-line">
          <SocialPostText text={post.text} />
        </p>
        <SocialPostBody post={post} />
        <time
          dateTime={new Date(post.at).toISOString()}
          className="type-sm text-muted-foreground"
        >
          {FULL_DATE.format(post.at)}
        </time>
        <SocialPostActions post={post} className="border-t pt-(--density-8)" />
      </article>
      <div className="border-y px-(--density-16) py-(--density-12)">
        <SocialComposer
          target={{ replyTo: post.id }}
          placeholder="Post your reply"
        />
      </div>
    </SocialFeed>
  )
}

export function SocialSaved() {
  const { getPost, library } = useSocialContext()
  return (
    <SocialFeed
      placeKey="saved"
      label="Saved"
      // The last one saved first.
      posts={library.saved.flatMap((id) => getPost(id) ?? [])}
      empty={
        <Empty className="py-(--density-gap-64)">
          <EmptyHeader>
            <EmptyTitle>Nothing saved</EmptyTitle>
            <EmptyDescription>
              Save a post from its bookmark and it waits here. Only you can see
              what you save.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      }
    />
  )
}

const PROFILE_TABS: { id: SocialProfileTab; label: string }[] = [
  { id: "posts", label: "Posts" },
  { id: "replies", label: "Replies" },
  { id: "media", label: "Media" },
]

export function SocialProfile({
  person,
  viewKey,
}: {
  person: SocialPerson
  viewKey: string
}) {
  const { library, meId, open, posts, toggle } = useSocialContext()
  const [tab, setTab] = React.useState<SocialProfileTab>("posts")
  const isMuted = library.muted.includes(person.id)
  return (
    <SocialFeed
      key={tab}
      placeKey={`${viewKey}:${tab}`}
      label={`${person.name}, ${tab}`}
      posts={getProfilePosts(posts, person.id, tab)}
      empty={
        <p className="px-(--density-16) py-(--density-gap-48) text-center type-base text-muted-foreground">
          {tab === "media"
            ? "No pictures or videos yet."
            : tab === "replies"
              ? "No replies yet."
              : "No posts yet."}
        </p>
      }
    >
      <header className="flex flex-col gap-(--density-16) px-(--density-16) pt-(--density-16) pb-(--density-12)">
        <div className="flex items-end justify-between gap-(--density-12)">
          <SocialAvatar
            person={person}
            className="[--avatar-size:5rem] **:data-[slot=avatar-fallback]:text-2xl"
          />
          {person.id !== meId && (
            <div className="flex gap-(--density-8)">
              <Button
                variant="outline"
                size="sm"
                onClick={() => open({ kind: "chat", id: person.id })}
              >
                {socialIcons.messages}
                Message
              </Button>
              <SocialFollowButton person={person} />
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-(--density-2)">
          <h2 className="type-h4 text-balance wrap-break-word">
            {person.name}
          </h2>
          <p className="truncate type-base text-muted-foreground">
            @{person.handle}
          </p>
        </div>
        <p className="type-base leading-normal">{person.about}</p>
        <SocialStats person={person} />
        {isMuted && (
          <p className="flex items-center gap-(--density-8) type-sm text-muted-foreground">
            You muted them, so their posts stay out of your feed.
            <Button
              variant="outline"
              size="xs"
              onClick={() => toggle("muted", person.id)}
            >
              Unmute
            </Button>
          </p>
        )}
      </header>
      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next as SocialProfileTab)}
        className="border-b px-(--density-16) pb-(--density-12)"
      >
        <TabsList aria-label="What to show">
          {PROFILE_TABS.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </SocialFeed>
  )
}
