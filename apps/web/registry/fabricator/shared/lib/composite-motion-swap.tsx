"use client"

import * as React from "react"
import { cn } from "cn"

import {
  Changes,
  type Follow,
  getSize,
  holdSize,
  type Size,
} from "@/registry/bases/__base__/lib/composite-motion-change"
import {
  afterTransitions,
  useLooks,
  useReleased,
  type Ways,
} from "@/registry/bases/__base__/lib/composite-motion-presence"

/** Has content keep a size without taking any space, or puts it back. */
function setAside(item: HTMLElement, size?: Size | null) {
  const { style } = item
  style.width = size ? size.width + "px" : ""
  style.height = size ? size.height + "px" : ""
  style.marginInlineEnd = size ? -size.width + "px" : ""
  style.marginBlockEnd = size ? -size.height + "px" : ""
}

function getContent(space: Element) {
  return [...space.children].find(
    (item): item is HTMLElement => !item.hasAttribute("inert")
  )
}

/** Takes the space of a swap from its old content's size to that of the new. */
function followSwap(space: HTMLElement): Follow | undefined {
  const old = getContent(space)
  if (!old) return
  const oldSize = getSize(old)
  const size = holdSize(space)
  let content: HTMLElement | undefined
  let column: string | undefined
  let isPage = false
  return {
    prepare() {
      content = getContent(space)
      if (content) setAside(content)
      setAside(old, oldSize)
      size.stop()
    },
    read() {
      const { from, to } = size.read() ?? {}
      column = content && getSize(content)?.width + "px"
      isPage = Math.max(from?.height ?? 0, to?.height ?? 0) > window.innerHeight
    },
    resize() {
      // The ends of a page are out of sight, and its scroll position needs
      // the space at once.
      if (isPage) setAside(old)
      else size.glide(column)
    },
  }
}

type Slide = { id: number; key: React.Key; node: React.ReactNode }
type LeavingSlide = Slide & { look: string }

/** Keeps what was swapped out in the same grid cell until its exit ends. */
export function Swap({
  space,
  swapKey,
  isAnimated,
  children,
  ...ways
}: Ways & {
  space: React.RefObject<HTMLElement | null>
  swapKey: React.Key
  isAnimated: boolean
  children: React.ReactNode
}) {
  const looks = useLooks(ways)
  const [{ id, key, newest, leaving }, setCurrent] = React.useState<{
    id: number
    key: React.Key
    newest: number
    leaving: readonly LeavingSlide[]
  }>({ id: 0, key: swapKey, newest: 0, leaving: [] })
  const shown = React.useRef(children)
  if (swapKey !== key) {
    // One that is still on its way out turns back, as it was.
    const back = leaving.find((slide) => slide.key === swapKey)
    setCurrent({
      id: back?.id ?? newest + 1,
      key: swapKey,
      newest: back ? newest : newest + 1,
      leaving:
        ways.exit && isAnimated
          ? [
              ...leaving.filter((slide) => slide !== back),
              { id, key, node: shown.current, look: looks.leaving },
            ]
          : [],
    })
  }
  React.useLayoutEffect(() => {
    shown.current = children
  })
  const remove = React.useCallback(
    (done: number) =>
      setCurrent((current) => ({
        ...current,
        leaving: current.leaving.filter((slide) => slide.id !== done),
      })),
    []
  )
  // The first content is there from the start: nothing changed yet.
  const own = id > 0 ? looks.entering : looks.resting
  // In one list the same element plays both parts, so a video or a scroll
  // position that is on its way out carries on from where it was. The order
  // never changes, because an element that moves starts over.
  const slides = [
    ...leaving,
    { id, node: children, look: isAnimated ? own : undefined },
  ]
    .sort((a, b) => a.id - b.id)
    .map((slide) => (
      <SwapItem
        key={slide.id}
        id={slide.id}
        look={slide.look}
        onGone={slide.id === id ? undefined : remove}
      >
        {slide.node}
      </SwapItem>
    ))
  return (
    <Changes
      of={id}
      follow={() =>
        isAnimated && space.current ? followSwap(space.current) : undefined
      }
    >
      {slides}
    </Changes>
  )
}

function SwapItem({
  id,
  look,
  onGone,
  children,
}: {
  id: number
  look?: string
  /** Set once another took its place. */
  onGone?: (id: number) => void
  children: React.ReactNode
}) {
  const node = React.useRef<HTMLDivElement>(null)
  const isLeaving = onGone !== undefined
  React.useLayoutEffect(() => {
    if (node.current && onGone)
      return afterTransitions(node.current, () => onGone(id))
  }, [id, onGone])
  useReleased(node, isLeaving, true)
  return (
    <div
      ref={node}
      inert={isLeaving}
      aria-hidden={isLeaving || undefined}
      className={cn("min-w-0", isLeaving && "pointer-events-none", look)}
    >
      {children}
    </div>
  )
}
