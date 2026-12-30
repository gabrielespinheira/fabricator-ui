"use client"

import * as React from "react"
import { useVirtualizer } from "@tanstack/react-virtual"

import { useSocialContext } from "@/registry/bases/__base__/blocks/social-01/hooks/use-social"
import {
  getPlace,
  getPlaceOffset,
  type SocialPost,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"
import { getScrollBehavior } from "@/registry/bases/__base__/lib/motion-policy"

/** A first guess at a post's height, before it's drawn. */
const ESTIMATE = 180

const getScroller = (element: Element | null) =>
  element?.closest<HTMLElement>("[data-slot=app-shell-content]") ?? null

/**
 * A long list that draws only what's on screen and keeps its place: posts
 * added or taken away above never move the line you're on, and a page opened
 * from here comes back to it.
 */
export function useHeldPlace(posts: readonly SocialPost[], key: string) {
  const { places, topRequest } = useSocialContext()
  const leadRef = React.useRef<HTMLDivElement>(null)
  const listRef = React.useRef<HTMLDivElement>(null)
  // Where this page was left, read once as it opens again.
  const [left] = React.useState(() => places.get(key))
  const [lead, setLead] = React.useState(left?.lead ?? 0)
  const ids = posts.map(({ id }) => id)

  const virtualizer = useVirtualizer({
    count: ids.length,
    getScrollElement: () => getScroller(listRef.current),
    estimateSize: (index) => left?.sizes[ids[index] ?? ""] ?? ESTIMATE,
    getItemKey: (index) => ids[index] ?? index,
    initialOffset: left ? getPlaceOffset(left, ids, ESTIMATE) : 0,
    scrollMargin: lead,
    overscan: 4,
  })

  // A post that turns out taller than its guess never pushes the line you're
  // on, in either direction.
  React.useLayoutEffect(() => {
    virtualizer.shouldAdjustScrollPositionOnItemSizeChange = (item) =>
      item.end <= (virtualizer.scrollOffset ?? 0)
  }, [virtualizer])

  const goToTop = React.useEffectEvent(() => {
    const scroller = getScroller(listRef.current)
    virtualizer.scrollToOffset(0, {
      behavior: scroller ? getScrollBehavior(scroller) : "auto",
    })
  })
  const [firstRequest] = React.useState(topRequest)
  React.useEffect(() => {
    if (topRequest !== firstRequest) goToTop()
  }, [topRequest, firstRequest])

  // What's above the first post can change height: a longer draft, a poll.
  React.useLayoutEffect(() => {
    const element = leadRef.current
    if (!element) return
    const measure = () => setLead(element.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const last = React.useRef({ ids, rows: virtualizer.measurementsCache, lead })
  const note = React.useEffectEvent(() => {
    const scroller = getScroller(listRef.current)
    if (!scroller) return null
    const { rows, lead } = last.current
    return getPlace(
      rows.map((row) => ({
        key: String(row.key),
        start: row.start - lead,
        size: row.size,
      })),
      scroller.scrollTop,
      lead
    )
  })

  React.useLayoutEffect(() => {
    const before = last.current.ids
    const hasChanged =
      before.length !== ids.length || before.some((id, at) => id !== ids[at])
    const place = hasChanged ? note() : null
    const scroller = getScroller(listRef.current)
    if (place?.postId && scroller && ids.includes(place.postId)) {
      const top = getPlaceOffset(place, ids, ESTIMATE)
      if (Math.abs(top - scroller.scrollTop) >= 1) scroller.scrollTop = top
    }
    last.current = { ids, rows: virtualizer.measurementsCache, lead }
  })

  React.useLayoutEffect(
    () => () => {
      const place = note()
      if (place) places.set(key, place)
    },
    [key, places]
  )

  return { virtualizer, lead, leadRef, listRef }
}
