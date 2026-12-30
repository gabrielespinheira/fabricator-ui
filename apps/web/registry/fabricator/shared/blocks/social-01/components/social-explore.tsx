"use client"

import * as React from "react"

import {
  SocialAvatar,
  SocialFollowButton,
  SocialPersonLink,
} from "@/registry/bases/__base__/blocks/social-01/components/social-controls"
import { SocialFeed } from "@/registry/bases/__base__/blocks/social-01/components/social-feed"
import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  formatCount,
  searchSocial,
  type SocialPerson,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/bases/__base__/ui/empty"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/registry/bases/__base__/ui/item"

/** What many people are posting about. Each one searches for itself. */
export function SocialTrends() {
  const { open, trends } = useSocialContext()
  return (
    <section aria-labelledby="social-trends" className="flex flex-col">
      <h2 id="social-trends" className="px-(--density-10) type-h4">
        Trending
      </h2>
      <ItemGroup className="mt-(--density-8) gap-0">
        {trends.map(({ tag, about, posts }) => (
          <div key={tag} role="listitem">
            <Item
              size="xs"
              className="cursor-pointer hover:bg-hover"
              render={
                <button
                  type="button"
                  className="text-start"
                  onClick={() => open({ kind: "explore", query: tag })}
                />
              }
            >
              <ItemContent className="gap-0">
                <ItemTitle>{tag}</ItemTitle>
                <ItemDescription className="tabular-nums">
                  {formatCount(posts)} posts · {about}
                </ItemDescription>
              </ItemContent>
            </Item>
          </div>
        ))}
      </ItemGroup>
    </section>
  )
}

function PersonItem({ person }: { person: SocialPerson }) {
  return (
    <Item size="xs" role="listitem" className="flex-nowrap">
      <ItemMedia>
        <SocialPersonLink
          person={person}
          tabIndex={-1}
          className="rounded-full outline-none"
        >
          <span className="sr-only">{person.name}</span>
          <SocialAvatar person={person} aria-hidden />
        </SocialPersonLink>
      </ItemMedia>
      <ItemContent className="min-w-0 gap-0">
        <SocialPersonLink
          person={person}
          className="max-w-full self-start truncate rounded-(--radius-mark) type-base font-medium outline-none hover:underline focus-visible:ring-1 focus-visible:ring-ring"
        >
          {person.name}
        </SocialPersonLink>
        <ItemDescription className="line-clamp-1 break-all">
          @{person.handle}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <SocialFollowButton person={person} variant="secondary" />
      </ItemActions>
    </Item>
  )
}

/** People you don't follow yet. Following one keeps the row until you leave. */
export function SocialSuggestions() {
  const { library, meId, people } = useSocialContext()
  const [shown] = React.useState(() =>
    people
      .filter(({ id }) => id !== meId && !library.following.includes(id))
      .slice(0, 4)
  )
  if (shown.length === 0) return null
  return (
    <section
      aria-labelledby="social-suggestions"
      className="flex w-full flex-col text-start"
    >
      <h2 id="social-suggestions" className="px-(--density-10) type-h4">
        Who to follow
      </h2>
      <ItemGroup className="mt-(--density-8) gap-0">
        {shown.map((person) => (
          <PersonItem key={person.id} person={person} />
        ))}
      </ItemGroup>
    </section>
  )
}

/** Trends and people first, then whatever the words find. */
export function SocialExplore({
  query,
  viewKey,
  hasAside,
}: {
  query: string
  viewKey: string
  /** The trends are already beside the page. */
  hasAside: boolean
}) {
  const { people, posts } = useSocialContext()
  const found = searchSocial({ posts, people }, query)
  if (!query.trim())
    return (
      <SocialFeed
        placeKey={viewKey}
        label="Popular posts"
        posts={posts
          .filter(({ replyTo }) => !replyTo)
          .sort((left, right) => right.likes - left.likes)
          .slice(0, 20)}
      >
        {!hasAside && (
          <div className="flex flex-col gap-(--density-gap-24) border-b px-(--density-4) pt-(--density-8) pb-(--density-16)">
            <SocialTrends />
            <SocialSuggestions />
          </div>
        )}
        <h2 className="px-(--density-16) pt-(--density-16) type-h4">Popular</h2>
      </SocialFeed>
    )
  return (
    <SocialFeed
      // Other words are another list, from its top.
      key={query}
      placeKey={`${viewKey}:${query}`}
      label={`Posts for ${query}`}
      posts={found.posts}
      empty={
        found.people.length === 0 && (
          <Empty className="py-(--density-gap-64)">
            <EmptyHeader>
              <EmptyTitle className="wrap-anywhere">
                Nothing for “{query}”
              </EmptyTitle>
              <EmptyDescription>
                Try fewer words, a name or a tag like #launch.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )
      }
    >
      {found.people.length > 0 && (
        <section
          aria-label="People"
          className="border-b px-(--density-4) py-(--density-8)"
        >
          <ItemGroup className="gap-0">
            {found.people.slice(0, 3).map((person) => (
              <PersonItem key={person.id} person={person} />
            ))}
          </ItemGroup>
        </section>
      )}
    </SocialFeed>
  )
}
