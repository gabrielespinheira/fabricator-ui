import * as React from "react"
import { MailIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  getProfilePosts,
  getThread,
  type SocialPerson,
  type SocialPost,
  type SocialProfileTab,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { SocialComposer } from "@/registry/native/blocks/social-01/components/social-composer"
import {
  SocialAvatar,
  SocialFollowButton,
  SocialPersonLink,
  SocialStats,
} from "@/registry/native/blocks/social-01/components/social-controls"
import { SocialSuggestions } from "@/registry/native/blocks/social-01/components/social-explore"
import { SocialFeed } from "@/registry/native/blocks/social-01/components/social-feed"
import {
  SocialPostActions,
  SocialPostBody,
  SocialPostMenu,
  SocialPostRow,
  SocialPostText,
} from "@/registry/native/blocks/social-01/components/social-post"
import { AppShellContent } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Tabs, TabsList, TabsTrigger } from "@/registry/native/ui/tabs"
import { Text } from "@/registry/native/ui/text"

/** A page's one line in place of posts it doesn't have. */
function Nothing({ children }: { children: string }) {
  return (
    <Text
      tone="muted"
      className="px-(--density-16) py-(--density-gap-32) text-center"
    >
      {children}
    </Text>
  )
}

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
      before={
        isPhone
          ? undefined
          : [
              {
                id: "composer",
                element: (
                  <View className="border-b border-border px-(--density-16) pt-(--density-4) pb-(--density-16)">
                    <SocialComposer
                      target={{}}
                      placeholder="What’s happening?"
                    />
                  </View>
                ),
              },
            ]
      }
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
    />
  )
}

const FULL_DATE = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
})

/** The post a page is about, with more room than in a feed. */
function SocialThreadPost({ post }: { post: SocialPost }) {
  const { getPerson } = useSocialContext()
  const author = getPerson(post.authorId)
  return (
    <View className="gap-(--density-14) px-(--density-16) pt-(--density-16) pb-(--density-8)">
      <View className="flex-row items-center gap-(--density-12)">
        <SocialPersonLink
          person={author}
          className="min-w-0 flex-1 flex-row items-center gap-(--density-12)"
        >
          <SocialAvatar person={author} />
          <View className="min-w-0 shrink">
            <Text weight="medium" lines={1}>
              {author?.name}
            </Text>
            <Text variant="sm" tone="muted" lines={1}>
              @{author?.handle}
            </Text>
          </View>
        </SocialPersonLink>
        <SocialPostMenu post={post} />
      </View>
      <SocialPostText text={post.text} variant="lg" />
      <SocialPostBody post={post} />
      <Text variant="sm" tone="muted">
        {FULL_DATE.format(post.at)}
      </Text>
      <View className="border-t border-border pt-(--density-8)">
        <SocialPostActions post={post} />
      </View>
    </View>
  )
}

/** One post, with what it answers above it and what answers it below. */
export function SocialThread({
  id,
  viewKey,
  isPhone,
}: {
  id: string
  viewKey: string
  isPhone: boolean
}) {
  const { compose, posts, show } = useSocialContext()
  const { post, above, replies } = getThread(posts, id)

  if (!post)
    return (
      <AppShellContent>
        <Empty className="py-(--density-gap-64)">
          <EmptyHeader>
            <EmptyTitle>This post isn’t here any more</EmptyTitle>
            <EmptyDescription>Its author deleted it.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onPress={() => show({ kind: "home" })}>
              Go home
            </Button>
          </EmptyContent>
        </Empty>
      </AppShellContent>
    )
  return (
    <SocialFeed
      placeKey={viewKey}
      label="Replies"
      posts={replies}
      // An answer opens on itself, with what it answers a scroll away.
      startAt={above.length > 0 ? post.id : undefined}
      before={[
        ...above.map((entry) => ({
          id: entry.id,
          element: <SocialPostRow post={entry} hasLine />,
        })),
        { id: post.id, element: <SocialThreadPost post={post} /> },
        {
          id: "reply",
          element: (
            <View className="border-y border-border px-(--density-16) py-(--density-12)">
              {isPhone ? (
                // Written in a drawer, which the keyboard can't cover.
                <Button
                  variant="outline"
                  className="justify-start"
                  onPress={() => compose({ replyTo: post.id })}
                >
                  <Text tone="muted">Post your reply</Text>
                </Button>
              ) : (
                <SocialComposer
                  target={{ replyTo: post.id }}
                  placeholder="Post your reply"
                />
              )}
            </View>
          ),
        },
      ]}
      empty={<Nothing>No replies yet. Yours would be the first.</Nothing>}
    />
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

const PROFILE_TABS = {
  posts: { label: "Posts", empty: "No posts yet." },
  replies: { label: "Replies", empty: "No replies yet." },
  media: { label: "Media", empty: "No pictures or videos yet." },
}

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
      placeKey={viewKey}
      label={`${person.name}, ${PROFILE_TABS[tab].label}`}
      posts={getProfilePosts(posts, person.id, tab)}
      empty={<Nothing>{PROFILE_TABS[tab].empty}</Nothing>}
      before={[
        {
          id: "person",
          element: (
            <View className="gap-(--density-16) px-(--density-16) pt-(--density-16) pb-(--density-12)">
              <View className="flex-row items-end justify-between gap-(--density-12)">
                <SocialAvatar person={person} className="size-20" />
                {person.id === meId ? null : (
                  <View className="flex-row gap-(--density-8)">
                    <Button
                      variant="outline"
                      size="sm"
                      onPress={() => open({ kind: "chat", id: person.id })}
                    >
                      <MailIcon />
                      Message
                    </Button>
                    <SocialFollowButton person={person} />
                  </View>
                )}
              </View>
              <View className="gap-(--density-2)">
                <Text variant="h4">{person.name}</Text>
                <Text tone="muted" lines={1}>
                  @{person.handle}
                </Text>
              </View>
              <Text>{person.about}</Text>
              <SocialStats person={person} />
              {isMuted ? (
                <View className="flex-row items-center gap-(--density-8)">
                  <Text variant="sm" tone="muted" className="shrink">
                    You muted them, so their posts stay out of your feed.
                  </Text>
                  <Button
                    variant="outline"
                    size="xs"
                    onPress={() => toggle("muted", person.id)}
                  >
                    Unmute
                  </Button>
                </View>
              ) : null}
            </View>
          ),
        },
        {
          id: "tabs",
          element: (
            <Tabs
              value={tab}
              onValueChange={(next) => setTab(next as SocialProfileTab)}
              className="border-b border-border px-(--density-16) pb-(--density-12)"
            >
              <TabsList accessibilityLabel="What to show">
                {Object.entries(PROFILE_TABS).map(([id, { label }]) => (
                  <TabsTrigger key={id} value={id}>
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          ),
        },
      ]}
    />
  )
}
