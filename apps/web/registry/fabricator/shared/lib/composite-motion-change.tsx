"use client"

// Takes a box and what is in it along with a change, from how they were right
// before it.
import * as React from "react"

import {
  type Point,
  toHundredths,
  ZERO,
} from "@/registry/bases/__base__/lib/composite-model"
import {
  getCalmSpring,
  glide,
  readGlide,
  stopGlide,
} from "@/registry/bases/__base__/lib/composite-spring"
import type { SpringConfig } from "@/registry/bases/__base__/lib/spring-model"

/** What follows a change. */
export type Follow = {
  /** Puts everything where it ends. */
  prepare: () => void
  /** Reads the layout there. */
  read: () => void
  /** Sends the box off to its new size. */
  resize: () => void
  /** Reads where that has its items. Returns what sends those off. */
  locate?: () => () => void
}

const follows: Follow[] = []

/** How far everything around the change was scrolled. */
const scrolled = new Map<Element, { left: number; top: number }>()
const isKnown = new Set<Element>()

function noteScroll({ parentElement: parent }: Element) {
  for (; parent && !isKnown.has(parent); parent = parent.parentElement) {
    isKnown.add(parent)
    const { scrollLeft: left, scrollTop: top } = parent
    if (left || top) scrolled.set(parent, { left, top })
  }
}

/** Whether a scroller lost the end it was at, as what is in it shrank. */
function isCutOff(last: number, now: number, end: number) {
  // Below zero in a page that reads from right to left.
  return Math.abs(now) < Math.abs(last) && Math.abs(now) > end - 2
}

/**
 * Everything that changed together takes each step together, or a list with a
 * change in every row would be laid out again for each.
 */
export function finishChanges() {
  const changed = follows.splice(0)
  if (changed.length === 0) return
  for (const { prepare } of changed) prepare()
  for (const { read } of changed) read()
  const cutOff = [...scrolled].filter(
    ([scroller, { left, top }]) =>
      isCutOff(
        left,
        scroller.scrollLeft,
        scroller.scrollWidth - scroller.clientWidth
      ) ||
      isCutOff(
        top,
        scroller.scrollTop,
        scroller.scrollHeight - scroller.clientHeight
      )
  )
  scrolled.clear()
  isKnown.clear()
  for (const { resize } of changed) resize()
  // Its end comes closer as the box shrinks, and takes the page along.
  for (const [scroller, place] of cutOff)
    scroller.scrollTo({ ...place, behavior: "instant" })
  const moves = changed.map(({ locate }) => locate?.())
  for (const move of moves) move?.()
}

type ChangesProps = {
  /** Anything new here is a change. */
  of: unknown
  /** Reads how things are right before it. Returns what follows. */
  follow: () => Follow | undefined
  children: React.ReactNode
}

/** Only a class hears right before React changes the page, with the old layout still there. */
export class Changes extends React.Component<ChangesProps> {
  getSnapshotBeforeUpdate(last: ChangesProps) {
    if (last.of === this.props.of) return null
    // Those of a change made just before this one.
    finishChanges()
    return this.props.follow() ?? null
  }
  componentDidUpdate(_: ChangesProps, __: unknown, follow: Follow | null) {
    // Once the whole change is made, and before it is drawn.
    if (follow && follows.push(follow) === 1) queueMicrotask(finishChanges)
  }
  render() {
    return this.props.children
  }
}

export type Size = { width: number; height: number }

/** The size a part is laid out at, whatever scales it. */
export function getSize(part: Element): Size | null {
  const styles = getComputedStyle(part)
  const width = parseFloat(styles.width)
  const height = parseFloat(styles.height)
  return Number.isNaN(width + height) ? null : { width, height }
}

/** Holds the size of a box, to take it from there to the one it gets. */
export function holdSize(box: HTMLElement) {
  noteScroll(box)
  const from = getSize(box)
  let to: Size | null = null
  let velocity: Point | undefined
  let spring: SpringConfig | null = null
  return {
    stop() {
      velocity = stopGlide(box)?.velocity
    },
    read() {
      to = getSize(box)
      spring = getCalmSpring(box)
      return from && to && { from, to }
    },
    /** Its content is laid out in a column this wide all along. */
    glide(column?: string) {
      if (!from || !to) return
      const isWidth = Math.abs(from.width - to.width) > 0.5
      const isHeight = Math.abs(from.height - to.height) > 0.5
      if (!isWidth && !isHeight) return
      // Content that has no space yet would cover what is below it. A focus
      // ring may, and so may anything on its way to a side.
      const side = isWidth ? "-4px" : "-100vmax"
      const clip = `inset(-100vmax ${side} -4px ${side})`
      glide(box, {
        from: { x: from.width, y: from.height },
        to: { x: to.width, y: to.height },
        velocity,
        spring,
        draw: (sizes) => ({
          clipPath: [clip, clip],
          ...(isHeight && {
            height: sizes.map(({ y }) => toHundredths(y) + "px"),
          }),
          ...(isWidth && {
            width: sizes.map(({ x }) => toHundredths(x) + "px"),
            // Its lines break where they will in the end.
            ...(column && { gridTemplateColumns: [column, column] }),
          }),
        }),
      })
    },
  }
}

// Pixels a shadow or a focus ring reaches past the end of a list.
const REACH = 8

/**
 * Holds the space a list takes, to take it from there to what it needs next.
 * Only the difference moves, so an item may still grow meanwhile.
 */
export function holdSpace(list: HTMLElement) {
  noteScroll(list)
  const size = getSize(list)
  const last = readGlide(list)?.point
  let offset = ZERO
  let padding = ZERO
  let margin = ZERO
  let velocity: Point | undefined
  let spring: SpringConfig | null = null
  return {
    stop() {
      velocity = stopGlide(list)?.velocity
    },
    read() {
      const to = getSize(list)
      if (!size || !to) return
      const styles = getComputedStyle(list)
      padding = {
        x: parseFloat(styles.paddingInlineEnd),
        y: parseFloat(styles.paddingBlockEnd),
      }
      margin = {
        x: parseFloat(styles.marginInlineEnd),
        y: parseFloat(styles.marginBlockEnd),
      }
      spring = getCalmSpring(list)
      offset = {
        x: size.width + Math.min(0, last?.x ?? 0) - to.width,
        y: size.height + Math.min(0, last?.y ?? 0) - to.height,
      }
    },
    glide() {
      const isWidth = Math.abs(offset.x) > 0.5
      const isHeight = Math.abs(offset.y) > 0.5
      if (!isWidth && !isHeight) return
      // More than a window of it takes its space at once: it goes on out of
      // sight, and a scroll position may need it.
      const { innerWidth, innerHeight } = window
      if (offset.x < -innerWidth || offset.y < -innerHeight) return
      const isLtr = getComputedStyle(list).direction === "ltr"
      const toPixels = (value: number) => toHundredths(value) + "px"
      const toInset = (value: number) =>
        value < 0 ? toPixels(-value - REACH) : "-100vmax"
      glide(list, {
        from: offset,
        velocity,
        spring,
        // Room to spare is inside, on the list's own fill. What is missing
        // brings the rest of the page closer, and hides what has no room yet.
        draw: (points) => ({
          ...(isWidth && {
            paddingInlineEnd: points.map(({ x }) =>
              toPixels(padding.x + Math.max(0, x))
            ),
            marginInlineEnd: points.map(({ x }) =>
              toPixels(margin.x + Math.min(0, x))
            ),
          }),
          ...(isHeight && {
            paddingBlockEnd: points.map(({ y }) =>
              toPixels(padding.y + Math.max(0, y))
            ),
            marginBlockEnd: points.map(({ y }) =>
              toPixels(margin.y + Math.min(0, y))
            ),
          }),
          ...(points.some(({ x, y }) => x < 0 || y < 0) && {
            clipPath: points.map(({ x, y }) =>
              isLtr
                ? `inset(-100vmax ${toInset(x)} ${toInset(y)} -100vmax)`
                : `inset(-100vmax -100vmax ${toInset(y)} ${toInset(x)})`
            ),
          }),
        }),
      })
    },
  }
}
