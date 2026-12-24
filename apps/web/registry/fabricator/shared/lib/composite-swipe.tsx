"use client"

import * as React from "react"
import { cn } from "cn"
import { flushSync } from "react-dom"

import { swiped } from "@/registry/bases/__base__/lib/composite-context"
import { isRtl, toTranslate } from "@/registry/bases/__base__/lib/composite-dom"
import {
  type ElementProps,
  getSetProps,
} from "@/registry/bases/__base__/lib/composite-frame"
import {
  type Axis,
  getSwipeDirection,
  type Point,
  rubberBand,
} from "@/registry/bases/__base__/lib/composite-model"
import {
  FIELDS,
  Live,
  ownTouch,
  usePointer,
} from "@/registry/bases/__base__/lib/composite-pointer"
import {
  createSpeedometer,
  getSpring,
  glide,
  readGlide,
  stopGlide,
} from "@/registry/bases/__base__/lib/composite-spring"
import { startFrames } from "@/registry/bases/__base__/lib/frame-scheduler"
import { getCriticalSpring } from "@/registry/bases/__base__/lib/spring-model"
import { createTrackedStore } from "@/registry/bases/__base__/lib/tracked-store"
import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"

type SwipeDirection = "left" | "right" | "up" | "down"
type SwipeState = { offset: number; swiping: boolean }

export type SwipeProps = ElementProps & {
  children: React.ReactNode | ((state: SwipeState) => React.ReactNode)
  axis?: Axis
  className?: string
  /** Travel in pixels that counts as a swipe. A fast flick counts sooner. */
  threshold?: number
  cursor?: React.CSSProperties["cursor"]
  disabled?: boolean
  onSwipe: (direction: SwipeDirection) => void
  /** Return false at an end. Travel that way resists and fires nothing. */
  canSwipe?: (direction: SwipeDirection) => boolean
  /** Moves the content with the pointer. False leaves it where it is. */
  follow?: boolean
  /** Arrow keys swipe while the region has focus. Name it with label. */
  keyboard?: boolean
  label?: string
  onSwipeStart?: () => void
  onSwipeMove?: (offset: number) => void
  onSwipeCancel?: () => void
  render?: React.ReactElement
}

const still: SwipeState = { offset: 0, swiping: false }

function getDirection(axis: Axis, distance: number): SwipeDirection {
  if (axis === "x") return distance < 0 ? "left" : "right"
  return distance < 0 ? "up" : "down"
}

// An arrow names where the content goes next, so it swipes the opposite way.
const keyDirections: Record<
  Axis,
  Record<string, SwipeDirection | undefined>
> = {
  x: { ArrowLeft: "right", ArrowRight: "left" },
  y: { ArrowUp: "down", ArrowDown: "up" },
}

/** A glide that never goes past its end: content belongs in its frame. */
function coast(
  element: HTMLElement,
  options: Omit<Parameters<typeof glide>[1], "spring">
) {
  const spring = getSpring(element, "fade")
  glide(element, { ...options, spring: spring && getCriticalSpring(spring) })
}

// Seconds: how far the speed of a swipe takes what it sends away.
const CARRY = 0.05

/**
 * Has the app answer a swipe, and lets go of the content. What the answer sends
 * away goes on from there, what takes its place comes in from the other side,
 * and what stays springs back.
 */
function letGo(
  region: HTMLElement,
  from: Point,
  velocity: Point,
  answer: () => void
) {
  const content = region.firstElementChild
  let isTaken = false
  let isNew = false
  function carry(part: HTMLElement) {
    const { translate } = part.style
    const to = {
      x: from.x + velocity.x * CARRY,
      y: from.y + velocity.y * CARRY,
    }
    isTaken = true
    part.style.translate = toTranslate(to)
    coast(part, { from, to, velocity })
    return () => {
      const last = stopGlide(part)
      part.style.translate = translate
      coast(part, { from: last?.point ?? to, velocity: last?.velocity })
    }
  }
  function isAll(part: Element | null) {
    return part?.parentElement === region && region.childElementCount === 1
  }
  swiped.leave = (part, whole) => {
    if (isTaken) return
    // The Motion is around the region, or it is what the region shows.
    if (part.contains(region)) return carry(region)
    if (isAll(whole)) return carry(part)
  }
  swiped.replace = (whole) => {
    isNew ||= isAll(whole)
  }
  try {
    // It renders now, so nothing is seen in between.
    flushSync(answer)
  } finally {
    swiped.leave = undefined
    swiped.replace = undefined
  }
  if (isTaken) return
  isNew ||= content !== region.firstElementChild
  coast(region, { from: isNew ? { x: -from.x, y: -from.y } : from, velocity })
}

/** Turns one directional gesture into one action. */
export function Swipe({
  children,
  className,
  axis = "x",
  threshold = 40,
  cursor,
  disabled = false,
  onSwipe,
  canSwipe,
  follow = true,
  keyboard = false,
  label,
  onSwipeStart,
  onSwipeMove,
  onSwipeCancel,
  render,
  ref,
  style,
  ...props
}: SwipeProps) {
  const node = React.useRef<HTMLElement>(null)
  const [store] = React.useState(() => createTrackedStore(still))
  const held = React.useRef<{
    /** Where the content was as it was caught. */
    base: number
    getSpeed: ReturnType<typeof createSpeedometer>
  }>(undefined)
  const stopTrail = React.useRef<() => void>(undefined)
  React.useEffect(() => () => stopTrail.current?.(), [])

  function toPoint(offset: number): Point {
    return axis === "x" ? { x: offset, y: 0 } : { x: 0, y: offset }
  }
  function isBlocked(direction: SwipeDirection) {
    return canSwipe?.(direction) === false
  }
  function resist(distance: number) {
    const element = node.current
    if (!element || !distance || !isBlocked(getDirection(axis, distance)))
      return distance
    const length = axis === "x" ? element.clientWidth : element.clientHeight
    return rubberBand(distance, length / 2)
  }
  // The offset and the mark go straight to the element, so a swipe renders
  // nothing but content that reads them.
  function draw(offset: number, swiping: boolean) {
    const element = node.current
    if (!element) return
    element.toggleAttribute("data-swiping", swiping)
    if (follow)
      element.style.translate =
        toTranslate(toPoint(offset)) ||
        // At rest, the app's own is back.
        String(style?.translate ?? "")
    store.set({ offset, swiping })
  }
  React.useLayoutEffect(() => {
    const { offset, swiping } = store.get()
    if (swiping) draw(offset, swiping)
  })
  /** Content that reads the offset comes back with the region. */
  function trail() {
    const element = node.current
    if (!element || typeof children !== "function") return
    function step() {
      const offset = (element && readGlide(element)?.point[axis]) ?? 0
      store.set({ offset, swiping: false })
      return offset !== 0
    }
    if (step()) stopTrail.current = startFrames({ write: step })
  }

  const onPointerDown = usePointer({
    axis,
    disabled,
    ignore: FIELDS,
    threshold: 4,
    onStart() {
      stopTrail.current?.()
      const last = node.current && stopGlide(node.current)
      const base = last?.point[axis] ?? 0
      held.current = { base, getSpeed: createSpeedometer(toPoint(base)) }
      onSwipeStart?.()
    },
    onMove({ delta }) {
      if (!held.current) return
      const { base, getSpeed } = held.current
      const offset = resist(base + delta[axis])
      getSpeed(toPoint(offset))
      draw(offset, true)
      onSwipeMove?.(offset)
    },
    onEnd({ delta }) {
      const element = node.current
      if (!held.current || !element) return
      const { base, getSpeed } = held.current
      const from = toPoint(resist(base + delta[axis]))
      const velocity = getSpeed(from)
      const direction = getSwipeDirection(
        delta,
        axis,
        threshold,
        velocity[axis]
      )
      draw(0, false)
      if (!direction || isBlocked(direction)) {
        if (follow) coast(element, { from, velocity })
        onSwipeCancel?.()
      } else if (follow) {
        letGo(element, from, velocity, () => onSwipe(direction))
      } else {
        onSwipe(direction)
      }
      trail()
    },
    onCancel() {
      const from = toPoint(store.get().offset)
      draw(0, false)
      if (follow && node.current) coast(node.current, { from })
      onSwipeCancel?.()
      trail()
    },
  })

  const own = {
    "data-slot": "composite-swipe",
    ...(!disabled && ownTouch(axis)),
    onPointerDown,
    "aria-label": label,
    role: keyboard || label ? "group" : undefined,
    tabIndex: keyboard && !disabled ? 0 : undefined,
    onKeyDown:
      keyboard && !disabled
        ? (event: React.KeyboardEvent<HTMLElement>) => {
            if (
              event.defaultPrevented ||
              event.target !== event.currentTarget ||
              event.altKey ||
              event.ctrlKey ||
              event.metaKey
            )
              return
            const pressed = keyDirections[axis][event.key]
            if (!pressed) return
            const direction =
              axis === "x" && isRtl(event.currentTarget)
                ? pressed === "left"
                  ? "right"
                  : "left"
                : pressed
            if (isBlocked(direction)) return
            event.preventDefault()
            onSwipe(direction)
          }
        : undefined,
    style: {
      cursor: disabled || cursor === "grab" ? undefined : cursor,
      ...style,
    },
    className: cn(
      !disabled && (axis === "x" ? "touch-pan-y" : "touch-pan-x"),
      !disabled && cursor === "grab" && "cursor-grab active:cursor-grabbing",
      // Drawn over the content, which usually fills the region to its edge.
      keyboard &&
        "relative rounded-[inherit] outline-none focus-visible:after:pointer-events-none focus-visible:after:absolute focus-visible:after:inset-0 focus-visible:after:z-10 focus-visible:after:rounded-[inherit] focus-visible:after:ring-1 focus-visible:after:ring-ring focus-visible:after:ring-inset",
      className
    ),
    children:
      typeof children === "function" ? (
        <Live store={store}>
          {(state) =>
            children({
              get offset() {
                return state.offset
              },
              get swiping() {
                return state.swiping
              },
            })
          }
        </Live>
      ) : (
        children
      ),
  }
  return useRender({
    render,
    defaultTagName: "div",
    ref: [node, ref ?? null],
    props: mergeProps<"div">(own, getSetProps(props)),
  })
}
