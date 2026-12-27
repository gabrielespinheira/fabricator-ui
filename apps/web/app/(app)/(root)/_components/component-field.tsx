"use client"

import * as React from "react"

import { useSiteSettings } from "@/lib/site-settings"
import { useMediaQuery } from "@/hooks/use-media-query"

import { GALLERY_ITEMS, GalleryCard, type GalleryItem } from "./gallery"

// Cards that read poorly at a glance stay on their docs pages, and Toast,
// whose toaster renders outside the field, on the page itself.
const LEFT_OUT = new Set(["message", "markdown", "toast"])

// Five columns: room for each card, and wide enough together that the
// tilted plane still covers the widest screens.
const COLUMN_COUNT = 5

// Deal the cards across the columns in turn, so neighbours differ.
function dealColumns(items: GalleryItem[], count: number) {
  const columns: GalleryItem[][] = Array.from({ length: count }, () => [])
  items.forEach((item, index) => columns[index % count].push(item))
  return columns
}

const FIELD_ITEMS = GALLERY_ITEMS.filter((item) => !LEFT_OUT.has(item.slug))
const CARD_COUNT = FIELD_ITEMS.length
const COLUMNS = dealColumns(FIELD_ITEMS, COLUMN_COUNT)

// Far enough to be ready before the field scrolls in, and no further: its
// hundreds of cards would weigh on the whole page above it.
const NEAR_MARGIN = "600px 0px"

// One column scrolls for ever: it holds its cards twice and slides by one
// set, so the loop has no seam and no end. Neighbours run in opposite
// directions. Cards have fixed heights, so the loop keeps its place as their
// live demos mount near the view.
function FieldColumn({
  items,
  index,
  isRunning,
}: {
  items: GalleryItem[]
  index: number
  isRunning: boolean
}) {
  const columnRef = React.useRef<HTMLDivElement>(null)
  const animationRef = React.useRef<Animation | null>(null)

  React.useEffect(() => {
    const column = columnRef.current
    if (!column) return

    function start() {
      if (!column) return
      animationRef.current?.cancel()
      const setHeight = column.scrollHeight / 2
      const frames = [
        { transform: "translateY(0)" },
        { transform: "translateY(-50%)" },
      ]
      const animation = column.animate(
        index % 2 === 0 ? frames : [...frames].reverse(),
        {
          // About 12 to 16px a second, a little different per column.
          duration: (setHeight / (12 + (index % 3) * 2)) * 1000,
          iterations: Infinity,
          easing: "linear",
        }
      )
      animation.pause()
      animationRef.current = animation
    }

    start()
    const observer = new ResizeObserver(start)
    observer.observe(column)
    return () => {
      observer.disconnect()
      animationRef.current?.cancel()
    }
  }, [index])

  React.useEffect(() => {
    const animation = animationRef.current
    if (!animation) return
    if (isRunning) animation.play()
    else animation.pause()
  })

  return (
    <div
      ref={columnRef}
      className="flex w-[28rem] shrink-0 flex-col text-base will-change-transform [&_article]:mb-0"
    >
      {/* The same set twice; each keeps a gap's room below it, so sliding
          by exactly half lines the second set up where the first began. */}
      {["first", "second"].map((set) => (
        <div key={set} className="flex flex-col gap-3 pb-3">
          {items.map((item) => (
            <GalleryCard key={`${set}-${item.slug}`} item={item} />
          ))}
        </div>
      ))}
    </div>
  )
}

// Every component on a tilted plane, its columns drifting past: the field
// is a picture of the library, so it stays out of the tab order and the
// accessibility tree, and "All components" is the way in. It rests off
// screen, under the pointer, and when motion is off. The cards mount as the
// field comes near, and the browser skips them all while it is off screen.
export function ComponentField() {
  const fieldRef = React.useRef<HTMLDivElement>(null)
  const { motion } = useSiteSettings()
  const prefersMotion = useMediaQuery("(prefers-reduced-motion: no-preference)")
  const canMove = prefersMotion && motion !== "off"
  const [isInView, setIsInView] = React.useState(false)
  const [isHovered, setIsHovered] = React.useState(false)
  const [isMounted, setIsMounted] = React.useState(false)

  React.useEffect(() => {
    const field = fieldRef.current
    if (!field) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        observer.disconnect()
        // A transition renders the cards in slices, so scrolling stays smooth.
        React.startTransition(() => setIsMounted(true))
      },
      { rootMargin: NEAR_MARGIN }
    )
    observer.observe(field)
    return () => observer.disconnect()
  }, [])

  React.useEffect(() => {
    const field = fieldRef.current
    if (!field) return
    const observer = new IntersectionObserver(([entry]) =>
      setIsInView(Boolean(entry?.isIntersecting))
    )
    observer.observe(field)
    return () => observer.disconnect()
  }, [])

  const isRunning = canMove && isInView && !isHovered

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="sr-only">
        A moving field of live previews of {CARD_COUNT} components.
      </p>
      <div
        ref={fieldRef}
        aria-hidden="true"
        inert
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
        className="relative h-[34rem] w-full overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_14%,black_82%,transparent),linear-gradient(to_right,transparent,black_6%,black_94%,transparent)] [mask-composite:intersect] [content-visibility:auto] [perspective:2200px] sm:h-[42rem]"
      >
        <div className="absolute top-1/2 left-1/2 flex h-[260%] origin-center -translate-1/2 [transform:rotateX(44deg)_rotateZ(-14deg)_scale(0.95)] items-start gap-3 overflow-visible">
          {isMounted &&
            COLUMNS.map((items, index) => (
              <FieldColumn
                key={index}
                items={items}
                index={index}
                isRunning={isRunning}
              />
            ))}
        </div>
      </div>
    </div>
  )
}
