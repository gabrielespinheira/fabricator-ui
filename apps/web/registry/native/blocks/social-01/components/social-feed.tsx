import * as React from "react"
import { LegendList, type LegendListRef } from "@legendapp/list/react-native"
import { type ScrollViewProps, View } from "react-native"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  getPlace,
  type SocialPost,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { SocialPostRow } from "@/registry/native/blocks/social-01/components/social-post"
import { useMotion } from "@/registry/native/lib/motion"
import { AppShellContent } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

/** Something of the page's own among the posts, that scrolls with them. */
export type SocialSection = { id: string; element: React.ReactNode }

type Row = SocialSection | { id: string; post: SocialPost }

// At the very top the list holds on to this, so a post you just wrote shows
// up instead of landing out of sight above the first one.
const TOP: Row = { id: "top", element: <View className="h-px" /> }

// The shell's own scroller, so its header and its bar follow the page.
const renderScroller = (props: ScrollViewProps) => (
  <AppShellContent {...props} />
)

/** The feed's end: more on its way, or a word about why there isn't. */
function FeedEnd() {
  const { loadOlder, older } = useSocialContext()
  return (
    <View className="h-24 flex-row items-center justify-center gap-(--density-12)">
      {older === "loading" ? (
        <Spinner aria-label="Loading older posts" />
      ) : null}
      {older === "error" ? (
        <>
          <Text variant="sm" tone="muted">
            Older posts didn’t load.
          </Text>
          <Button variant="outline" size="sm" onPress={loadOlder}>
            Try again
          </Button>
        </>
      ) : null}
      {older === "done" ? (
        <Text variant="sm" tone="muted">
          That’s everything. You’re all caught up.
        </Text>
      ) : null}
    </View>
  )
}

/**
 * A page of posts under whatever comes before them. Only the ones on screen
 * are drawn, what you're reading stays put when posts come or go above it,
 * and a page you come back to is where you left it.
 */
export function SocialFeed({
  posts,
  placeKey,
  label,
  before = [],
  startAt,
  empty,
  hasMore = false,
}: {
  posts: readonly SocialPost[]
  /** Names this list, for coming back to where it was left. */
  placeKey: string
  label: string
  before?: readonly SocialSection[]
  /** The section it opens at. It's at the top otherwise. */
  startAt?: string
  /** Said in place of the posts when there are none. */
  empty?: React.ReactNode
  /** Asks for older posts as the end comes near. */
  hasMore?: boolean
}) {
  const { loadOlder, places, topRequest } = useSocialContext()
  const { isReduced } = useMotion("move")
  const listRef = React.useRef<LegendListRef>(null)
  const rows: Row[] = [
    TOP,
    ...before,
    ...posts.map((post) => ({ id: post.id, post })),
    ...(posts.length === 0 && empty ? [{ id: "empty", element: empty }] : []),
    ...(hasMore ? [{ id: "end", element: <FeedEnd /> }] : []),
  ]

  const [start] = React.useState(() => {
    const place = places.get(placeKey)
    const id = place ? place.postId : startAt
    const index = rows.findIndex((row) => row.id === id)
    return index < 0 ? undefined : { index, viewOffset: -(place?.offset ?? 0) }
  })
  React.useLayoutEffect(() => {
    const list = listRef.current
    return () => {
      if (!list) return
      const { data, end, positionAtIndex, scroll, sizeAtIndex, start } =
        list.getState()
      const drawn = data.slice(start, end + 1).map((row: Row, index) => ({
        key: row.id,
        start: positionAtIndex(start + index),
        size: sizeAtIndex(start + index),
      }))
      places.set(placeKey, getPlace(drawn, scroll, 0))
    }
  }, [placeKey, places])

  const answered = React.useRef(topRequest)
  React.useEffect(() => {
    if (answered.current === topRequest) return
    answered.current = topRequest
    void listRef.current?.scrollToOffset({ offset: 0, animated: !isReduced })
  }, [isReduced, topRequest])

  return (
    <LegendList
      ref={listRef}
      aria-label={label}
      data={rows}
      keyExtractor={({ id }) => id}
      renderItem={({ item }) => (
        <View className="w-full max-w-160 self-center">
          {"post" in item ? (
            <View className="border-b border-border">
              <SocialPostRow post={item.post} />
            </View>
          ) : (
            item.element
          )}
        </View>
      )}
      renderScrollComponent={renderScroller}
      estimatedItemSize={260}
      recycleItems={false}
      maintainVisibleContentPosition
      initialScrollIndex={start}
      onEndReached={hasMore ? loadOlder : undefined}
      onEndReachedThreshold={1}
    />
  )
}
