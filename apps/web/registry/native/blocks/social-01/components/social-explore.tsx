import * as React from "react"
import { Pressable, View } from "react-native"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  formatCount,
  searchSocial,
  type SocialPerson,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import {
  SocialAvatar,
  SocialFollowButton,
  SocialPersonLink,
} from "@/registry/native/blocks/social-01/components/social-controls"
import { SocialFeed } from "@/registry/native/blocks/social-01/components/social-feed"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import { Text } from "@/registry/native/ui/text"

/** What many people are posting about. Each one searches for itself. */
export function SocialTrends() {
  const { open, trends } = useSocialContext()
  return (
    <View className="gap-(--density-8)">
      <Text variant="h4" className="px-(--density-10)">
        Trending
      </Text>
      <ItemGroup className="gap-0">
        {trends.map(({ tag, about, posts }) => (
          <Item
            key={tag}
            size="xs"
            render={
              <Pressable
                accessibilityRole="button"
                className="active:bg-hover"
                onPress={() => open({ kind: "explore", query: tag })}
              />
            }
          >
            <ItemContent className="gap-0">
              <ItemTitle>{tag}</ItemTitle>
              <ItemDescription className="tabular-nums">
                {`${formatCount(posts)} posts · ${about}`}
              </ItemDescription>
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    </View>
  )
}

function PersonItem({ person }: { person: SocialPerson }) {
  return (
    <Item size="xs" className="flex-nowrap">
      <ItemMedia>
        <SocialPersonLink person={person} hitSlop={6}>
          <SocialAvatar person={person} />
        </SocialPersonLink>
      </ItemMedia>
      <ItemContent className="min-w-0">
        <SocialPersonLink person={person}>
          <Text weight="medium" lines={1}>
            {person.name}
          </Text>
          <Text variant="sm" tone="muted" lines={1}>
            @{person.handle}
          </Text>
        </SocialPersonLink>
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
    <View className="w-full gap-(--density-8)">
      <Text variant="h4" className="px-(--density-10)">
        Who to follow
      </Text>
      <ItemGroup className="gap-0">
        {shown.map((person) => (
          <PersonItem key={person.id} person={person} />
        ))}
      </ItemGroup>
    </View>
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
  if (!query.trim())
    return (
      <SocialFeed
        placeKey={viewKey}
        label="Popular posts"
        posts={posts
          .filter(({ replyTo }) => !replyTo)
          .sort((left, right) => right.likes - left.likes)
          .slice(0, 20)}
        before={[
          ...(hasAside
            ? []
            : [
                {
                  id: "discover",
                  element: (
                    <View className="gap-(--density-gap-24) border-b border-border px-(--density-6) pt-(--density-8) pb-(--density-16)">
                      <SocialTrends />
                      <SocialSuggestions />
                    </View>
                  ),
                },
              ]),
          {
            id: "popular",
            element: (
              <Text
                variant="h4"
                className="px-(--density-16) pt-(--density-16)"
              >
                Popular
              </Text>
            ),
          },
        ]}
      />
    )
  const found = searchSocial({ posts, people }, query)
  return (
    <SocialFeed
      // Other words are another list, from its top.
      key={query}
      placeKey={`${viewKey}:${query}`}
      label={`Posts for ${query}`}
      posts={found.posts}
      before={
        found.people.length > 0
          ? [
              {
                id: "people",
                element: (
                  <ItemGroup className="gap-0 border-b border-border px-(--density-6) py-(--density-8)">
                    {found.people.slice(0, 3).map((person) => (
                      <PersonItem key={person.id} person={person} />
                    ))}
                  </ItemGroup>
                ),
              },
            ]
          : undefined
      }
      empty={
        found.people.length === 0 ? (
          <Empty className="py-(--density-gap-64)">
            <EmptyHeader>
              <EmptyTitle>Nothing for “{query}”</EmptyTitle>
              <EmptyDescription>
                Try fewer words, a name or a tag like #launch.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : null
      }
    />
  )
}
